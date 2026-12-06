"""Weather per town from Open-Meteo (free, CC BY 4.0): now, next 12 hours, next 5 days.

`weather` keeps the small row the front-page widget always had; `weather_detail` holds the rest as
JSON (feels-like, rain now, day/night, wind, rain chance, hourly and daily forecast).
"""
import json
from datetime import datetime, timezone

import requests

from config import HTTP_TIMEOUT, USER_AGENT, WEATHER_PLACES

URL = "https://api.open-meteo.com/v1/forecast"
PARAMS = {
    "current": "temperature_2m,apparent_temperature,weather_code,precipitation,is_day,wind_speed_10m,"
               "wind_direction_10m,relative_humidity_2m",
    "hourly": "temperature_2m,weather_code,precipitation_probability,is_day",
    "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max",
    "timezone": "Europe/Athens", "forecast_days": 6, "wind_speed_unit": "kmh",
}


def beaufort(kmh: float) -> int:
    limits = [1, 6, 12, 20, 29, 39, 50, 62, 75, 89, 103, 118]
    return next((b for b, top in enumerate(limits) if kmh < top), 12)


def summarise(d: dict) -> dict:
    """The parts of an Open-Meteo answer the site shows."""
    cur, hourly, daily = d["current"], d["hourly"], d["daily"]
    start = next((i for i, t in enumerate(hourly["time"]) if t >= cur["time"][:13]), 0)
    hours = [{"t": hourly["time"][i][11:16], "temp": hourly["temperature_2m"][i], "code": hourly["weather_code"][i],
              "pop": hourly["precipitation_probability"][i], "day": hourly["is_day"][i]}
             for i in range(start, min(start + 12, len(hourly["time"])))]
    days = [{"date": daily["time"][i], "code": daily["weather_code"][i], "max": daily["temperature_2m_max"][i],
             "min": daily["temperature_2m_min"][i], "pop": daily["precipitation_probability_max"][i],
             "bft": beaufort(daily["wind_speed_10m_max"][i] or 0)} for i in range(len(daily["time"]))]
    return {
        "feels": cur["apparent_temperature"], "precip": cur["precipitation"], "is_day": cur["is_day"],
        "wind_bft": beaufort(cur["wind_speed_10m"] or 0), "wind_dir": cur["wind_direction_10m"],
        "humidity": cur["relative_humidity_2m"], "pop_today": days[0]["pop"] if days else None,
        "hours": hours, "days": days[:6],
    }


def run(db) -> int:
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    done = 0
    for p in WEATHER_PLACES:
        try:
            r = requests.get(URL, params={"latitude": p["lat"], "longitude": p["lon"], **PARAMS},
                             headers={"User-Agent": USER_AGENT}, timeout=HTTP_TIMEOUT)
            r.raise_for_status()
            d = r.json()
            detail = summarise(d)
        except Exception as e:
            print(f"[weather] {p['place']}: {e}")
            continue
        db.query(
            "INSERT INTO weather(place,municipality,temp_c,code,temp_max,temp_min,fetched_at) "
            "VALUES(?,?,?,?,?,?,?) ON CONFLICT(place) DO UPDATE SET temp_c=excluded.temp_c, "
            "code=excluded.code, temp_max=excluded.temp_max, temp_min=excluded.temp_min, "
            "fetched_at=excluded.fetched_at",
            [p["place"], p["municipality"], d["current"]["temperature_2m"], d["current"]["weather_code"],
             d["daily"]["temperature_2m_max"][0], d["daily"]["temperature_2m_min"][0], now],
        )
        db.query("INSERT INTO weather_detail(place, data, fetched_at) VALUES(?,?,?) "
                 "ON CONFLICT(place) DO UPDATE SET data=excluded.data, fetched_at=excluded.fetched_at",
                 [p["place"], json.dumps(detail, ensure_ascii=False), now])
        done += 1
    print(f"[weather] updated {done}/{len(WEATHER_PLACES)}")
    return done
