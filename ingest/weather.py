"""Current weather + today's min/max per town from Open-Meteo (free, CC BY 4.0)."""
from datetime import datetime, timezone

import requests

from config import HTTP_TIMEOUT, USER_AGENT, WEATHER_PLACES

URL = "https://api.open-meteo.com/v1/forecast"


def run(db) -> int:
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    done = 0
    for p in WEATHER_PLACES:
        try:
            r = requests.get(URL, params={
                "latitude": p["lat"], "longitude": p["lon"],
                "current": "temperature_2m,weather_code",
                "daily": "temperature_2m_max,temperature_2m_min",
                "timezone": "Europe/Athens", "forecast_days": 1,
            }, headers={"User-Agent": USER_AGENT}, timeout=HTTP_TIMEOUT)
            r.raise_for_status()
            d = r.json()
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
        done += 1
    print(f"[weather] updated {done}/{len(WEATHER_PLACES)}")
    return done
