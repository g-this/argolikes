"""Average fuel prices for Argolida from iMEdD's open dataset (CC BY 4.0), which is extracted from the
Ministry of Development's daily bulletins (fuelprices.gr). We store the last 30 days for Argolida and
the national average of the same day."""
import csv
import io
from datetime import datetime, timezone

import requests

from config import HTTP_TIMEOUT, USER_AGENT

URL = "https://raw.githubusercontent.com/iMEdD-Lab/fuel_prices_data/main/prefectures/update_master/pref_{year}.csv"
PREFECTURE = "ARGOLIDAS"
FIELDS = ["unleaded_95", "unleaded_100", "diesel_driving", "autogas"]
KEEP_DAYS = 30


def _num(v: str) -> float | None:
    try:
        return float(v) if v not in ("", None) else None
    except ValueError:
        return None


def parse(text: str) -> list[dict]:
    """Rows for Argolida with the national average per day, newest last."""
    by_day: dict[str, list[dict]] = {}
    for row in csv.DictReader(io.StringIO(text)):
        by_day.setdefault(row["date"], []).append(row)
    out = []
    for day in sorted(by_day):
        rows = by_day[day]
        mine = next((r for r in rows if r.get("pref_eng", "").strip().upper() == PREFECTURE), None)
        if not mine:
            continue
        item = {"date": day}
        for f in FIELDS:
            vals = [v for v in (_num(r.get(f)) for r in rows) if v is not None]
            item[f] = _num(mine.get(f))
            item[f"{f}_gr"] = round(sum(vals) / len(vals), 3) if vals else None
        out.append(item)
    return out


def run(db) -> int:
    year = datetime.now(timezone.utc).year
    r = requests.get(URL.format(year=year), headers={"User-Agent": USER_AGENT}, timeout=60)
    if r.status_code == 404:  # early January: this year's file may not exist yet
        r = requests.get(URL.format(year=year - 1), headers={"User-Agent": USER_AGENT}, timeout=60)
    r.raise_for_status()
    rows = parse(r.text)[-KEEP_DAYS:]
    for x in rows:
        db.query("INSERT OR REPLACE INTO fuel (date, unl95, unl100, diesel, lpg, unl95_gr, diesel_gr) VALUES (?,?,?,?,?,?,?)",
                 [x["date"], x["unleaded_95"], x["unleaded_100"], x["diesel_driving"], x["autogas"],
                  x["unleaded_95_gr"], x["diesel_driving_gr"]])
    if rows:
        db.query("DELETE FROM fuel WHERE date < ?", [rows[0]["date"]])
    print(f"[fuel] {len(rows)} day(s), latest {rows[-1]['date'] if rows else '-'}")
    return len(rows)
