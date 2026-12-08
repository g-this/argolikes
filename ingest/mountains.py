"""Snow on the mountains near Argolida (November–April): snow depth, snowfall in the next days and
weather at each ski centre's altitude, from Open-Meteo (one batched call)."""
import json
from datetime import datetime, timezone

import requests

from config import HTTP_TIMEOUT, MOUNTAIN_SEASON, MOUNTAINS, USER_AGENT
from weather import beaufort

FORECAST = "https://api.open-meteo.com/v1/forecast"


def summarise(api: dict, now_local: str) -> dict:
    """Open-Meteo answer for one point -> what the page shows. now_local: 'YYYY-MM-DDTHH:MM' (Athens)."""
    cur, hourly, daily = api.get("current", {}), api.get("hourly", {}), api.get("daily", {})
    hours = hourly.get("time", [])
    idx = max([i for i, t in enumerate(hours) if t <= now_local] or [0])
    depth = (hourly.get("snow_depth") or [None])[idx] if hours else None
    days = [{"date": d, "min": daily["temperature_2m_min"][i], "max": daily["temperature_2m_max"][i],
             "snow": daily["snowfall_sum"][i]} for i, d in enumerate(daily.get("time", []))]
    return {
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
        "timezone": "Europe/Athens", "forecast_days": 4,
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
        print(f"[mountains] {m['name']}: {data['snow_cm']} cm snow, {data['snowfall_3d_cm']} cm coming, {data['temp']}°")
    return len(answers)
