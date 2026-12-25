"""Snow on the mountains near Argolida (November–April): snow depth, snowfall in the past week and the
next days and weather at each ski centre's altitude, from Open-Meteo (one batched call).

Model snow depth is often 0 on Greek mountains (the model's ground is lower than the real slopes), so we
also read the ski centres' reported snow from snowreport.gr: Gemini turns its page text into numbers.
Facts only (snow height, lifts running, last snowfall), with a link back to the source.
"""
import hashlib
import json
from datetime import datetime, timedelta, timezone

import requests

import summarize
from config import HTTP_TIMEOUT, MOUNTAIN_SEASON, MOUNTAINS, USER_AGENT
from feeds import html_to_text, http_get
from weather import beaufort

FORECAST = "https://api.open-meteo.com/v1/forecast"
SNOW_REPORT_URL = "https://snowreport.gr/snowreporten.html"
REPORT_MAX_AGE_HOURS = 3
# Names a centre goes by on the report page -> our mountain key.
REPORT_KEYS = {"kalavrita": "kalavryta", "kalavryta": "kalavryta", "helmos": "kalavryta", "chelmos": "kalavryta",
               "mainalo": "mainalo", "ostrakina": "mainalo", "ziria": "ziria", "zireia": "ziria"}
REPORT_SCHEMA = {
    "type": "OBJECT",
    "properties": {"centres": {"type": "ARRAY", "items": {"type": "OBJECT", "properties": {
        "centre": {"type": "STRING"},
        "snow_base_cm": {"type": "INTEGER", "nullable": True},
        "snow_top_cm": {"type": "INTEGER", "nullable": True},
        "lifts": {"type": "STRING"},
        "status": {"type": "STRING"},
        "last_snowfall": {"type": "STRING"},
        "updated": {"type": "STRING"},
    }, "required": ["centre", "snow_base_cm", "snow_top_cm", "lifts", "status", "last_snowfall", "updated"]}}},
    "required": ["centres"],
}


def summarise(api: dict, now_local: str) -> dict:
    """Open-Meteo answer for one point -> what the page shows. now_local: 'YYYY-MM-DDTHH:MM' (Athens)."""
    cur, hourly, daily = api.get("current", {}), api.get("hourly", {}), api.get("daily", {})
    hours = hourly.get("time", [])
    idx = max([i for i, t in enumerate(hours) if t <= now_local] or [0])
    depth = (hourly.get("snow_depth") or [None])[idx] if hours else None
    today = now_local[:10]
    all_days = [{"date": d, "min": daily["temperature_2m_min"][i], "max": daily["temperature_2m_max"][i],
                 "snow": daily["snowfall_sum"][i]} for i, d in enumerate(daily.get("time", []))]
    days = [d for d in all_days if d["date"] >= today]
    return {
        "snowfall_past_cm": round(sum(d["snow"] or 0 for d in all_days if d["date"] < today), 1),
        "temp": cur.get("temperature_2m"), "code": cur.get("weather_code"), "is_day": cur.get("is_day"),
        "wind_bft": beaufort(cur["wind_speed_10m"]) if cur.get("wind_speed_10m") is not None else None,
        "snow_cm": round(depth * 100) if depth is not None else None,
        "snowfall_3d_cm": round(sum(d["snow"] or 0 for d in days[:3]), 1),
        "days": days,
    }


def run(db) -> int:
    now = datetime.now(timezone.utc)
    if now.month not in MOUNTAIN_SEASON:
        return 0
    r = requests.get(FORECAST, headers={"User-Agent": USER_AGENT}, timeout=HTTP_TIMEOUT, params={
        "latitude": ",".join(str(m["lat"]) for m in MOUNTAINS),
        "longitude": ",".join(str(m["lon"]) for m in MOUNTAINS),
        "elevation": ",".join(str(m["elevation"]) for m in MOUNTAINS),
        "timezone": "Europe/Athens", "forecast_days": 4, "past_days": 7,
        "current": "temperature_2m,weather_code,is_day,wind_speed_10m",
        "hourly": "snow_depth",
        "daily": "snowfall_sum,temperature_2m_min,temperature_2m_max",
    })
    r.raise_for_status()
    answers = r.json() if isinstance(r.json(), list) else [r.json()]
    stamp = now.strftime("%Y-%m-%dT%H:%M:%SZ")
    for m, api in zip(MOUNTAINS, answers):
        local_now = (api.get("current", {}).get("time") or "")[:16]
        data = summarise(api, local_now)
        db.query("INSERT INTO mountains (key, data, updated) VALUES (?,?,?) "
                 "ON CONFLICT(key) DO UPDATE SET data=excluded.data, updated=excluded.updated",
                 [m["key"], json.dumps(data), stamp])
        print(f"[mountains] {m['name']}: {data['snow_cm']} cm snow, {data['snowfall_past_cm']} cm last week, "
              f"{data['snowfall_3d_cm']} cm coming, {data['temp']}°")
    try:
        read_snow_report(db, now)
    except summarize.RateLimited as e:
        print(f"[mountains] snow report: Gemini rate limit ({e}); next run")
    except Exception as e:
        print(f"[mountains] snow report: {e}")
    return len(answers)


def report_rows(ai: dict) -> dict:
    """Gemini's reading of the report page -> {our key: reported values}, only for our ski centres."""
    rows = {}
    for c in ai.get("centres", []):
        name = (c.get("centre") or "").lower()
        key = next((k for word, k in REPORT_KEYS.items() if word in name), None)
        if not key or key in rows:
            continue
        num = lambda v: v if isinstance(v, int) and 0 <= v <= 500 else None
        rows[key] = {"snow_base_cm": num(c.get("snow_base_cm")), "snow_top_cm": num(c.get("snow_top_cm")),
                     "lifts": (c.get("lifts") or "").strip()[:80], "status": (c.get("status") or "").strip()[:60],
                     "last_snowfall": (c.get("last_snowfall") or "").strip()[:20],
                     "updated": (c.get("updated") or "").strip()[:20], "source": SNOW_REPORT_URL}
    return rows


def read_snow_report(db, now):
    text = html_to_text(http_get(SNOW_REPORT_URL).text)[:16000]
    digest = hashlib.sha1(text.encode()).hexdigest()
    seen = json.loads(db.get_meta("snow_report") or "{}")
    fresh = seen.get("at") and now - datetime.fromisoformat(seen["at"]) < timedelta(hours=REPORT_MAX_AGE_HOURS)
    if seen.get("hash") == digest or fresh:
        return
    body = {"contents": [{"parts": [{"text": f"""Below is the text of the snow report page of Greek ski centres.
For each ski centre, give: centre (its name as on the page), snow_base_cm and snow_top_cm (integers, null if
not stated), lifts (names of lifts/slopes said to be running, comma separated, written in Greek letters, "" if none stated),
status (short, translated to Greek, e.g. "Ανοιχτό", "Κλειστό", "Λίγο χιόνι", "" if not stated), last_snowfall
(as dd/mm/yy),
updated (the page's last update date and time). Never guess a number. Return JSON only.

PAGE TEXT:
{text}"""}]}],
            "generationConfig": {"responseMimeType": "application/json", "responseSchema": REPORT_SCHEMA,
                                 "temperature": 0.1}}
    r = summarize._post(body)
    if r.status_code == 429:
        raise summarize._rate_limited(r)
    r.raise_for_status()
    rows = report_rows(json.loads(r.json()["candidates"][0]["content"]["parts"][0]["text"]))
    stamp = now.strftime("%Y-%m-%dT%H:%M:%SZ")
    for key, data in rows.items():
        db.query("INSERT INTO snow_reports (key, data, updated) VALUES (?,?,?) "
                 "ON CONFLICT(key) DO UPDATE SET data=excluded.data, updated=excluded.updated",
                 [key, json.dumps(data, ensure_ascii=False), stamp])
    db.set_meta("snow_report", json.dumps({"hash": digest, "at": now.isoformat()}))
    print(f"[mountains] snow report: {', '.join(f'{k} {v}' for k, v in rows.items())}")
