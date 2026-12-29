"""Earthquake alerts from the EMSC FDSN event API (public data, linked back to EMSC).

Our own short text is generated from the numbers; it is stored as an article with
category 'Έκτακτο' so it shows in the alert banner and the feed.
"""
import math
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import requests

from config import ALERT_CATEGORY, HTTP_TIMEOUT, QUAKE_CENTER, QUAKE_PLACES, QUAKE_RULES, USER_AGENT

URL = "https://www.seismicportal.eu/fdsnws/event/1/query"
ATHENS = ZoneInfo("Europe/Athens")
DIRS = ["βόρεια", "βορειοανατολικά", "ανατολικά", "νοτιοανατολικά",
        "νότια", "νοτιοδυτικά", "δυτικά", "βορειοδυτικά"]

LIST_MIN_MAG = 2.5   # smaller quakes are listed on /ektakta but only QUAKE_RULES make an alert
LIST_MAX_KM = 150
FAR_MIN_MAG = 3.5    # stronger quakes further away (Crete, Ionian, Aegean) are listed too, as on asfales.gr
FAR_MAX_KM = 400


def listed(mag: float, km: float) -> bool:
    return (km <= LIST_MAX_KM and mag >= LIST_MIN_MAG) or (km <= FAR_MAX_KM and mag >= FAR_MIN_MAG)

UPSERT = """INSERT INTO articles
(id, url, source, source_name, published_at, fetched_at, status, title, summary, category, municipality, place)
VALUES (?,?,?,?,?,?, 'published', ?,?,?, 'argolida', ?)
ON CONFLICT(id) DO UPDATE SET title=excluded.title, summary=excluded.summary, fetched_at=excluded.fetched_at"""


def distance_km(lat1, lon1, lat2, lon2) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(a))


def bearing(lat1, lon1, lat2, lon2) -> str:
    """Direction of point 2 as seen from point 1, in Greek (8 sectors)."""
    p1, p2, dl = math.radians(lat1), math.radians(lat2), math.radians(lon2 - lon1)
    x = math.sin(dl) * math.cos(p2)
    y = math.cos(p1) * math.sin(p2) - math.sin(p1) * math.cos(p2) * math.cos(dl)
    deg = (math.degrees(math.atan2(x, y)) + 360) % 360
    return DIRS[int((deg + 22.5) // 45) % 8]


def is_alert(mag: float, km: float) -> bool:
    return any(km <= max_km and mag >= min_mag for max_km, min_mag in QUAKE_RULES)


def describe(q: dict) -> tuple[str, str, str]:
    """(title, summary, place) in Greek for an event dict with lat, lon, mag, depth, time."""
    name, gen, plat, plon = min(QUAKE_PLACES, key=lambda p: distance_km(p[2], p[3], q["lat"], q["lon"]))
    km = round(distance_km(plat, plon, q["lat"], q["lon"]))
    where = f"στο {name}" if km < 5 else f"{km} χλμ. {bearing(plat, plon, q['lat'], q['lon'])} {gen}"
    mag = f"{q['mag']:.1f}".replace(".", ",")
    local = datetime.fromisoformat(q["time"].replace("Z", "+00:00")).astimezone(ATHENS)
    title = f"Σεισμός {mag} — {where}"
    summary = (f"Σεισμική δόνηση μεγέθους {mag} καταγράφηκε στις {local:%H:%M} ({local:%d/%m}), "
               f"με επίκεντρο {where} και εστιακό βάθος περίπου {round(q['depth'])} χλμ. "
               "Τα στοιχεία είναι αρχικά και μπορεί να αναθεωρηθούν.")
    return title, summary, name


def run(db) -> int:
    start = (datetime.now(timezone.utc) - timedelta(hours=6)).strftime("%Y-%m-%dT%H:%M:%S")
    r = requests.get(URL, params={
        "format": "json", "lat": QUAKE_CENTER[0], "lon": QUAKE_CENTER[1],
        "maxradius": 3.7, "minmag": LIST_MIN_MAG, "start": start,
    }, headers={"User-Agent": USER_AGENT}, timeout=HTTP_TIMEOUT)
    if r.status_code == 204:  # FDSN: no events
        print("[quakes] no events")
        return 0
    r.raise_for_status()
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    stored = 0
    for f in r.json().get("features", []):
        p = f["properties"]
        q = {"lat": p["lat"], "lon": p["lon"], "mag": p["mag"], "depth": p.get("depth") or 0, "time": p["time"]}
        km = distance_km(*QUAKE_CENTER, q["lat"], q["lon"])
        title, summary, place = describe(q)
        published = datetime.fromisoformat(q["time"].replace("Z", "+00:00")).strftime("%Y-%m-%dT%H:%M:%SZ")
        if listed(q["mag"], km):  # the list on /ektakta
            db.query("INSERT OR REPLACE INTO quakes (id, time, mag, depth, km, title, url) VALUES (?,?,?,?,?,?,?)",
                     [p["unid"], published, q["mag"], q["depth"], round(km), title,
                      f"https://www.seismicportal.eu/eventdetails.html?unid={p['unid']}"])
        if not is_alert(q["mag"], km):
            continue
        db.query(UPSERT, [
            f"emsc-{p['unid']}", f"https://www.seismicportal.eu/eventdetails.html?unid={p['unid']}",
            "emsc", "EMSC", published, now, title, summary, ALERT_CATEGORY, place,
        ])
        stored += 1
    print(f"[quakes] {stored} alert(s)")
    return stored
