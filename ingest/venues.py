"""Cinema and theatre programmes of venues in Argolida.

The venues publish their programme only as web pages with different, changing layouts, so we take
the page text and ask Gemini to list titles, dates and times as JSON. Facts only (title, kind,
date, time, a few words of genre/duration); the reader follows the link to the venue for tickets.
A page is read again only when its text changed or after MAX_AGE_HOURS.
"""
import hashlib
import json
import re
from datetime import datetime, timedelta, timezone

import summarize
from config import VENUES
from feeds import html_to_text, http_get

MAX_TEXT = 14000
MAX_AGE_HOURS = 24
KINDS = ("film", "theatre", "music", "kids", "exhibition", "workshop", "other")

SCHEMA = {
    "type": "OBJECT",
    "properties": {"shows": {"type": "ARRAY", "items": {"type": "OBJECT", "properties": {
        "title": {"type": "STRING"},
        "kind": {"type": "STRING", "enum": list(KINDS)},
        "info": {"type": "STRING"},
        "times": {"type": "ARRAY", "items": {"type": "OBJECT", "properties": {
            "date": {"type": "STRING"}, "time": {"type": "STRING"}}, "required": ["date", "time"]}},
    }, "required": ["title", "kind", "info", "times"]}}},
    "required": ["shows"],
}


def prompt(venue: dict, text: str, today: str) -> str:
    return f"""Below is the text of the programme page of "{venue['name']}" ({venue['town']}, Greece). Today is {today}.
List every film screening, theatre play, concert, children's show, exhibition or workshop with its dates and times:
films for the next 30 days, everything else (plays, concerts, festival performances...) as far ahead as the page
announces, up to 12 months. Return JSON only.
- title: the title exactly as written (Greek if given).
- kind: film | theatre | music | kids (children's shows/films for kids) | exhibition | workshop | other.
- info: at most 6 words of facts such as genre, duration or language (e.g. "Κωμωδία, 1ω38, μεταγλωττισμένη"). No description.
- times: one entry per screening/performance: date as YYYY-MM-DD (infer the year from today), time as HH:MM (24h).
  For a weekly repeating activity, list each date in the next 30 days. Skip items without a date.
Page text:
{text}"""


def rows_from_ai(venue: dict, ai: dict, today: str) -> list[dict]:
    start = datetime.fromisoformat(today)
    limits = {"film": (start + timedelta(days=31)).date().isoformat(),  # cinemas change programme weekly
              "other": (start + timedelta(days=366)).date().isoformat()}  # plays and festivals: up to a year
    rows = []
    for s in ai.get("shows", []):
        title = (s.get("title") or "").strip()[:150]
        if not title:
            continue
        kind = s.get("kind") if s.get("kind") in KINDS else "other"
        for t in s.get("times", []):
            d, tm = (t.get("date") or "").strip(), (t.get("time") or "").strip()
            if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", d) or not re.fullmatch(r"\d{2}:\d{2}", tm):
                continue
            if not today <= d <= limits["film" if kind == "film" else "other"]:
                continue
            rows.append({"venue": venue["key"], "title": title, "kind": kind,
                         "info": (s.get("info") or "").strip()[:60], "date": d, "time": tm})
    return rows


def extract(venue: dict, text: str, today: str) -> dict:
    body = {"contents": [{"parts": [{"text": prompt(venue, text, today)}]}],
            "generationConfig": {"responseMimeType": "application/json", "responseSchema": SCHEMA, "temperature": 0.1}}
    r = summarize._post(body)
    if r.status_code == 429:
        raise summarize._rate_limited(r)
    r.raise_for_status()
    return json.loads(r.json()["candidates"][0]["content"]["parts"][0]["text"])


def run(db) -> int:
    now = datetime.now(timezone.utc)
    today = (now + timedelta(hours=2)).date().isoformat()  # Athens date is close enough for "from today"
    stamp = now.strftime("%Y-%m-%dT%H:%M:%SZ")
    total = 0
    for v in VENUES:
        if v.get("months") and now.month not in v["months"]:
            continue  # seasonal venue (e.g. Epidaurus festival in summer)
        try:
            text = html_to_text(http_get(v["url"]).text)[:MAX_TEXT]
        except Exception as e:
            print(f"[venues] {v['key']}: {e}")
            continue
        digest = hashlib.sha1(text.encode()).hexdigest()
        seen = json.loads(db.get_meta(f"venue:{v['key']}") or "{}")
        fresh = seen.get("at") and now - datetime.fromisoformat(seen["at"]) < timedelta(hours=MAX_AGE_HOURS)
        if seen.get("hash") == digest and fresh:
            print(f"[venues] {v['key']}: page unchanged")
            continue
        try:
            rows = rows_from_ai(v, extract(v, text, today), today)
        except summarize.RateLimited as e:
            print(f"[venues] Gemini rate limit ({e}); next run")
            break
        except Exception as e:
            print(f"[venues] {v['key']}: AI failed: {e}")
            continue
        db.query("DELETE FROM shows WHERE venue = ?", [v["key"]])
        for r in rows:
            db.query("INSERT INTO shows (venue, title, kind, info, date, time, fetched_at) VALUES (?,?,?,?,?,?,?)",
                     [r["venue"], r["title"], r["kind"], r["info"], r["date"], r["time"], stamp])
        db.set_meta(f"venue:{v['key']}", json.dumps({"hash": digest, "at": now.isoformat()}))
        print(f"[venues] {v['key']}: {len(rows)} screening(s)/performance(s)")
        total += len(rows)
    return total
