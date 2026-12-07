"""Beaches of Argolida: official bathing-water samples, yearly rating, beach profile, Blue Flags
and sea weather.

Water data are published by the Ministry of Environment (bathingwaterprofiles.gr): every official
sampling point, each sample's E. coli / enterococci counts and the yearly rating. Sea weather comes
from Open-Meteo (one batched call for all beaches). Samples are taken roughly monthly, May–October.
"""
import json
import re
import time
from datetime import date, datetime, timedelta, timezone

import requests
from bs4 import BeautifulSoup

from config import BATHING_SITE, BEACH_SEASON, BEACHES, BLUE_FLAGS, HTTP_TIMEOUT, USER_AGENT
from weather import beaufort

# One sample is within limits when both counts are at or below the "good quality" values for
# coastal waters (EU Directive 2006/7/EC, Annex I): E. coli 500, intestinal enterococci 200 cfu/100 ml.
ECOLI_MAX, ENTERO_MAX = 500, 200
ALERT_DAYS = 10          # a bad sample newer than this becomes an Έκτακτο story
WATER_HOURS_SEASON = 12  # re-read samples this often in season, weekly otherwise
PROFILE_DAYS = 30
FORECAST = "https://api.open-meteo.com/v1/forecast"
MARINE = "https://marine-api.open-meteo.com/v1/marine"


def _int(text: str) -> int | None:
    """'92' -> 92; '<1' (below detection) -> 0; empty -> None."""
    if "<" in (text or ""):
        return 0
    m = re.search(r"\d+", text or "")
    return int(m.group()) if m else None


def parse_samples(html: str) -> list[dict]:
    """Sampling results table -> newest first [{date, ecoli, entero, ok}]."""
    out = []
    for tr in BeautifulSoup(html, "html.parser").select("tr"):
        tds = tr.find_all("td")
        if len(tds) < 3:
            continue
        m = re.search(r"(\d{2})-(\d{2})-(\d{4})", tds[0].get_text())
        ec, en = _int(tds[1].get_text()), _int(tds[2].get_text())
        if not m or ec is None or en is None:
            continue
        row = {"date": f"{m.group(3)}-{m.group(2)}-{m.group(1)}", "ecoli": ec, "entero": en,
               "ok": ec <= ECOLI_MAX and en <= ENTERO_MAX}
        a = tds[0].find("a", href=True)
        row["detail"] = a["href"] if a else None  # page with the full sample record
        out.append(row)
    return sorted(out, key=lambda s: s["date"], reverse=True)


# Fields of the sample record that repeat what the beach page already shows.
DETAIL_SKIP = ("Κωδικός", "Περιφέρεια", "Νομός", "Δήμος", "Όνομα Ακτής", "Περιγραφή Σημείου", "Ημερομηνία", "Ώρα")
MAX_DETAILS_PER_RUN = 40  # sample records are fetched once each; spreads the first full read


def parse_sample_detail(html: str) -> dict:
    """Sample record page -> {point, time, fields: [[label, value], ...]} (weather, sea state, litter...)."""
    out = {"point": None, "time": None, "fields": []}
    for f in BeautifulSoup(html, "html.parser").select(".views-field"):
        label_el, value_el = f.select_one(".views-label"), f.select_one(".field-content")
        if not label_el or not value_el:
            continue
        label = label_el.get_text(strip=True).rstrip(":").strip()
        value = value_el.get_text(" ", strip=True)
        if label.startswith("Περιγραφή Σημείου"):
            out["point"] = value or None
        elif label.startswith("Ώρα"):
            out["time"] = value[:5] or None
        elif value and not label.startswith(DETAIL_SKIP):
            out["fields"].append([label, value])
    return out


def merge_details(new: list[dict], old: list[dict]) -> list[dict]:
    """Carry over sample records already fetched (matched by date), so each is read only once."""
    known = {s["date"]: s["details"] for s in old if s.get("details")}
    return [dict(s, details=known[s["date"]]) if s["date"] in known else s for s in new]


def parse_rating(html: str) -> tuple[str | None, int | None]:
    """Yearly rating table -> (latest rating, its year), e.g. ('Εξαιρετική', 2024)."""
    best = (None, None)
    for tr in BeautifulSoup(html, "html.parser").select("tr"):
        tds = [td.get_text(strip=True) for td in tr.find_all("td")]
        if len(tds) >= 2 and tds[0].isdigit() and tds[1]:
            if best[1] is None or int(tds[0]) > best[1]:
                best = (tds[1], int(tds[0]))
    return best


def parse_profile(html: str) -> dict:
    """Beach profile page -> {type, facilities, shade, amea}."""
    soup = BeautifulSoup(html, "html.parser")

    def items(name):
        f = soup.select_one(f".field--name-field-coast-{name}")
        return [i.get_text(strip=True) for i in f.select(".field__item")] if f else []

    return {"type": ", ".join(items("type")) or None, "facilities": items("infrastructure"),
            "shade": ", ".join(items("shadow")) or None, "amea": (items("disabled-access") or [""])[0].upper() == "ΝΑΙ"}


def alert_sample(samples: list[dict], today: str) -> dict | None:
    """The newest sample, if it is out of limits and recent enough to warn about."""
    if not samples or samples[0]["ok"]:
        return None
    age = date.fromisoformat(today) - date.fromisoformat(samples[0]["date"])
    return samples[0] if age <= timedelta(days=ALERT_DAYS) else None


def _get(url: str, **kw):
    r = requests.get(url, headers={"User-Agent": USER_AGENT}, timeout=HTTP_TIMEOUT, **kw)
    r.raise_for_status()
    return r


def sea_weather() -> dict[str, dict]:
    """Sea temperature, waves, wind and air temperature for every beach: two batched calls."""
    lats = ",".join(str(b[3]) for b in BEACHES)
    lons = ",".join(str(b[4]) for b in BEACHES)
    wx = _get(FORECAST, params={"latitude": lats, "longitude": lons, "timezone": "Europe/Athens",
                                "current": "temperature_2m,weather_code,wind_speed_10m,wind_direction_10m,is_day"}).json()
    sea = _get(MARINE, params={"latitude": lats, "longitude": lons,
                               "current": "sea_surface_temperature,wave_height"}).json()
    wx, sea = (wx if isinstance(wx, list) else [wx]), (sea if isinstance(sea, list) else [sea])
    out = {}
    for b, w, s in zip(BEACHES, wx, sea):
        c, m = w.get("current", {}), s.get("current", {})
        out[b[0]] = {"air": c.get("temperature_2m"), "code": c.get("weather_code"), "is_day": c.get("is_day"),
                     "wind_bft": beaufort(c["wind_speed_10m"]) if c.get("wind_speed_10m") is not None else None,
                     "wind_dir": c.get("wind_direction_10m"),
                     "sea": m.get("sea_surface_temperature"), "wave": m.get("wave_height")}
    return out


def _alert(db, beach, sample, now: str) -> None:
    code, name, muni = beach[0], beach[1], beach[2]
    dd = "/".join(reversed(sample["date"].split("-")[1:]))
    db.query(
        "INSERT INTO articles (id, url, source, source_name, published_at, fetched_at, status, title, summary, "
        "category, municipality, place) VALUES (?,?,?,?,?,?, 'published', ?,?, 'Έκτακτο', ?, ?) "
        "ON CONFLICT(id) DO NOTHING",
        [f"beach-{code}-{sample['date']}", f"https://argolikes.gr/paralies#{code}", "ypen-bathing",
         "ΥΠΕΝ — Νερά κολύμβησης", now, now,
         f"Εκτός ορίων το δείγμα νερού στην παραλία {name}",
         f"Η δειγματοληψία της {dd} έδειξε τιμές πάνω από τα όρια καλής ποιότητας (E. coli {sample['ecoli']}, "
         f"εντερόκοκκοι {sample['entero']} ανά 100 ml). Ακολουθήστε τις οδηγίες του δήμου και της σήμανσης.",
         muni, name])
    print(f"[beaches] alert: {name} {sample['date']}")


def run(db) -> int:
    now_dt = datetime.now(timezone.utc)
    now = now_dt.strftime("%Y-%m-%dT%H:%M:%SZ")
    today = now_dt.date().isoformat()
    in_season = now_dt.month in BEACH_SEASON
    flags = set(BLUE_FLAGS.get(now_dt.year) or BLUE_FLAGS.get(max(BLUE_FLAGS), []))
    rows = {r["code"]: r for r in db.query("SELECT code, water_at, profile_at, samples FROM beaches")}
    details_left = MAX_DETAILS_PER_RUN
    water_due = timedelta(hours=WATER_HOURS_SEASON if in_season else 24 * 7)

    weather = {}
    if in_season:
        try:
            weather = sea_weather()
        except Exception as e:
            print(f"[beaches] sea weather: {e}")

    done = 0
    for b in BEACHES:
        code, name, muni, lat, lon, nid = b
        old = rows.get(code) or {}
        db.query("INSERT INTO beaches (code, name, municipality, lat, lon, blue_flag, updated) VALUES (?,?,?,?,?,?,?) "
                 "ON CONFLICT(code) DO UPDATE SET name=excluded.name, municipality=excluded.municipality, "
                 "lat=excluded.lat, lon=excluded.lon, blue_flag=excluded.blue_flag",
                 [code, name, muni, lat, lon, int(code in flags), now])
        if code in weather:
            db.query("UPDATE beaches SET weather=?, updated=? WHERE code=?",
                     [json.dumps(weather[code], ensure_ascii=False), now, code])
        try:
            # Records not read yet (samples stored before records were kept have no "detail" key at all).
            missing = any("details" not in x and x.get("detail", True) for x in json.loads(old.get("samples") or "[]"))
            if (missing and details_left > 0) or not old.get("water_at") \
                    or now_dt - datetime.fromisoformat(old["water_at"].replace("Z", "+00:00")) > water_due:
                samples = merge_details(parse_samples(_get(f"{BATHING_SITE}/el/monresrv/{code}").text)[:8],
                                        json.loads(old.get("samples") or "[]"))
                for smp in samples:
                    if "details" not in smp and smp.get("detail") and details_left > 0:
                        smp["details"] = parse_sample_detail(_get(BATHING_SITE + smp["detail"]).text)
                        details_left -= 1
                        time.sleep(0.3)
                rating, year = parse_rating(_get(f"{BATHING_SITE}/el/monitor/eval/{nid}").text)
                db.query("UPDATE beaches SET samples=?, rating=?, rating_year=?, water_at=? WHERE code=?",
                         [json.dumps(samples), rating, year, now, code])
                bad = alert_sample(samples, today) if in_season else None
                if bad:
                    _alert(db, b, bad, now)
            if not old.get("profile_at") or now_dt - datetime.fromisoformat(old["profile_at"].replace("Z", "+00:00")) > timedelta(days=PROFILE_DAYS):
                info = parse_profile(_get(f"{BATHING_SITE}/el/node/{nid}").text)
                db.query("UPDATE beaches SET info=?, profile_at=? WHERE code=?",
                         [json.dumps(info, ensure_ascii=False), now, code])
                time.sleep(0.3)  # be gentle with the Ministry's site
            done += 1
        except Exception as e:
            print(f"[beaches] {name}: {e}")
    print(f"[beaches] {done}/{len(BEACHES)} beaches, weather for {len(weather)}, {len(flags)} blue flags")
    return done
