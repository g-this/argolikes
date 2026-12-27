"""Weather per town from Open-Meteo (free, CC BY 4.0): now, next 12 hours, next 5 days.

`weather` keeps the small row the front-page widget always had; `weather_detail` holds the rest as
JSON (feels-like, rain now, day/night, wind, rain chance, hourly and daily forecast).
"""
import json
from datetime import datetime, timezone

import requests

from config import HTTP_TIMEOUT, USER_AGENT, WEATHER_PLACES

URL = "https://api.open-meteo.com/v1/forecast"
MARINE_URL = "https://marine-api.open-meteo.com/v1/marine"
AIR_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"
# Pollen (grains/m³, CAMS Europe): level from which we call it "high", and the name shown.
POLLEN = {"olive_pollen": (200, "ελιάς"), "grass_pollen": (50, "αγρωστωδών"), "birch_pollen": (100, "σημύδας"),
          "alder_pollen": (100, "σκλήθρου"), "mugwort_pollen": (50, "αρτεμισίας"), "ragweed_pollen": (50, "αμβροσίας")}
FROST_PLACE = "Άργος"     # the Argolid plain (citrus groves)
FROST_AT = 0.0            # °C: a forecast low at or below this makes a frost alert
PARAMS = {
    "current": "temperature_2m,apparent_temperature,weather_code,precipitation,is_day,wind_speed_10m,"
               "wind_direction_10m,relative_humidity_2m",
    "hourly": "temperature_2m,weather_code,precipitation_probability,is_day",
    "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,"
             "sunrise,sunset,uv_index_max",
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
             "bft": beaufort(daily["wind_speed_10m_max"][i] or 0),
             "uv": (daily.get("uv_index_max") or [None] * len(daily["time"]))[i]} for i in range(len(daily["time"]))]
    return {
        "feels": cur["apparent_temperature"], "precip": cur["precipitation"], "is_day": cur["is_day"],
        "wind_bft": beaufort(cur["wind_speed_10m"] or 0), "wind_dir": cur["wind_direction_10m"],
        "humidity": cur["relative_humidity_2m"], "pop_today": days[0]["pop"] if days else None,
        "uv_today": days[0]["uv"] if days else None,
        "hours": hours, "days": days[:6],
        "sunrise": (daily.get("sunrise") or [""])[0][11:16], "sunset": (daily.get("sunset") or [""])[0][11:16],
    }


def _get(url: str, params: dict) -> dict:
    r = requests.get(url, params=params, headers={"User-Agent": USER_AGENT}, timeout=HTTP_TIMEOUT)
    r.raise_for_status()
    return r.json()


def pollen_high(c: dict) -> list[str]:
    """Names of the pollens at a high level in an air-quality answer."""
    return [name for key, (high, name) in POLLEN.items() if (c.get(key) or 0) >= high]


def extras(p: dict) -> dict:
    """Sea (coastal towns) and air quality. Optional: failures leave them out."""
    out = {}
    if p.get("sea"):
        try:
            c = _get(MARINE_URL, {"latitude": p["sea"][0], "longitude": p["sea"][1],
                                  "current": "wave_height,sea_surface_temperature"})["current"]
            out["sea"] = {"temp": c.get("sea_surface_temperature"), "wave": c.get("wave_height")}
        except Exception as e:
            print(f"[weather] sea {p['place']}: {e}")
    try:
        c = _get(AIR_URL, {"latitude": p["lat"], "longitude": p["lon"],
                                "current": "european_aqi,pm10,dust," + ",".join(POLLEN)})["current"]
        out["air"] = {"aqi": c.get("european_aqi"), "pm10": c.get("pm10"), "dust": c.get("dust"),
                      "pollen": pollen_high(c)}
    except Exception as e:
        print(f"[weather] air {p['place']}: {e}")
    return out


def frost_alert(db, place: str, days: list[dict], now: str) -> None:
    """Tomorrow's forecast low at or below FROST_AT in the plain -> one Έκτακτο story (and a push)."""
    if len(days) < 2 or days[1]["min"] is None or days[1]["min"] > FROST_AT:
        return
    day = days[1]["date"]
    low = round(days[1]["min"])
    dd = "/".join(reversed(day.split("-")[1:]))
    db.query(
        "INSERT INTO articles (id, url, source, source_name, published_at, fetched_at, status, title, summary, "
        "category, municipality, place) VALUES (?,?,?,?,?,?, 'published', ?,?, 'Έκτακτο', 'argous-mykinon', ?) "
        "ON CONFLICT(id) DO UPDATE SET title=excluded.title, summary=excluded.summary",
        [f"frost-{day}", "https://argolikes.gr/kairos", "open-meteo", "Open-Meteo", now, now,
         f"Πρόγνωση παγετού για αύριο ({dd}) στον αργολικό κάμπο",
         f"Η πρόγνωση δίνει ελάχιστη θερμοκρασία {low}°C στην περιοχή του Άργους τη νύχτα προς {dd}. "
         "Οι παραγωγοί καλό είναι να λάβουν μέτρα προστασίας των καλλιεργειών.", place])
    print(f"[weather] frost alert for {day}: {low}°C")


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
            detail.update(extras(p))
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
        if p["place"] == FROST_PLACE:
            frost_alert(db, p["place"], detail["days"], now)
    print(f"[weather] updated {done}/{len(WEATHER_PLACES)}")
    return done
