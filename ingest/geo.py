"""Coordinates for the map: villages, event places and pharmacy addresses, via OpenStreetMap Nominatim.

Usage policy: at most 1 request per second, identify ourselves, cache results. Every name is looked
up once and kept in the `geo` table (also misses, so they aren't retried every run).
"""
import time
from datetime import datetime, timezone

import requests

from config import LOCALITIES, USER_AGENT

URL = "https://nominatim.openstreetmap.org/search"
VIEWBOX = "22.55,37.85,23.45,37.25"   # lon/lat box around Argolida; results outside it are ignored
MAX_PER_RUN = 15


def lookup(query: str) -> tuple[float, float] | None:
    r = requests.get(URL, params={"q": query, "format": "jsonv2", "limit": 1, "countrycodes": "gr",
                                  "viewbox": VIEWBOX, "bounded": 1, "accept-language": "el",
                                  "email": "contact@argolikes.gr"},
                     headers={"User-Agent": USER_AGENT}, timeout=20)
    r.raise_for_status()
    hits = r.json()
    return (float(hits[0]["lat"]), float(hits[0]["lon"])) if hits else None


def wanted(db) -> list[tuple[str, str]]:
    """(key, query) pairs still missing from the cache."""
    names = {n for names in LOCALITIES.values() for n in names}
    names |= {r["place"] for r in db.query(
        "SELECT DISTINCT place FROM articles WHERE status = 'published' AND place <> '' AND place IS NOT NULL "
        "AND (event_date >= date('now') OR category = 'Διακοπές')")}
    keys = [(n, f"{n}, Αργολίδα") for n in sorted(names)]
    keys += [(f"{r['address']}|{r['area']}", f"{r['address']}, {r['area']}") for r in db.query(
        "SELECT DISTINCT address, area FROM pharmacies WHERE date >= date('now') AND address <> ''")]
    known = {r["name"] for r in db.query("SELECT name FROM geo")}
    return [(k, q) for k, q in keys if k not in known]


def run(db) -> int:
    todo = wanted(db)[:MAX_PER_RUN]
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    found = 0
    for key, query in todo:
        try:
            hit = lookup(query)
        except requests.RequestException as e:
            print(f"[geo] {query}: {e}")
            break  # try again next run
        db.query("INSERT OR REPLACE INTO geo (name, lat, lon, updated) VALUES (?,?,?,?)",
                 [key, hit[0] if hit else None, hit[1] if hit else None, now])
        found += bool(hit)
        time.sleep(1.1)
    print(f"[geo] looked up {len(todo)}, found {found}")
    return found
