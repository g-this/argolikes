"""Daily fire risk for Argolida from the Civil Protection map (civilprotection.gov.gr/xartis).

The map is only an image, so Gemini reads Argolida's category (1-5) off it. Season: 1 May - 31 October.
A category 4-5 makes one Έκτακτο story (and so a push) only when a news item of the last day also names
Argolida with fire risk, so a misread map alone never alerts anyone.
"""
import base64
import json
import re
from datetime import date, datetime, timezone

import requests

from config import HTTP_TIMEOUT, USER_AGENT, gnews
from feeds import parse_feed

PAGE = "https://civilprotection.gov.gr/xartis"
LABELS = {1: "Χαμηλός", 2: "Μέτριος", 3: "Υψηλός", 4: "Πολύ υψηλός", 5: "Κατάσταση συναγερμού"}
PROMPT = ("Αυτός είναι ο ημερήσιος Χάρτης Πρόβλεψης Κινδύνου Πυρκαγιάς της Ελλάδας. Κατηγορίες: 1 πράσινο, "
          "2 μπλε, 3 κίτρινο, 4 πορτοκαλί, 5 κόκκινο. Ποια κατηγορία έχει η Περιφερειακή Ενότητα Αργολίδας "
          "(βορειοανατολική Πελοπόννησος, Άργος–Ναύπλιο); Απάντησε JSON {\"level\": αριθμός 1-5}.")


def in_season(d: date) -> bool:
    return 5 <= d.month <= 10


def map_image(html: str):
    m = re.search(r'/sites/default/files/\d{4}-\d{2}/(\d{2})(\d{2})(\d{2})\.jpe?g', html)
    if not m:
        return None
    return "https://civilprotection.gov.gr" + m.group(0), f"20{m.group(1)}-{m.group(2)}-{m.group(3)}"


def parse_level(text: str):
    try:
        n = int(json.loads(text)["level"])
    except (ValueError, KeyError, TypeError):
        return None
    return n if 1 <= n <= 5 else None


def confirmed_by(titles: list[str]) -> bool:
    return any("αργολίδ" in t.lower() and "κίνδυνο" in t.lower() for t in titles)


def read_level(image: bytes):
    from summarize import _post
    r = _post({"contents": [{"role": "user", "parts": [
        {"inline_data": {"mime_type": "image/jpeg", "data": base64.b64encode(image).decode()}}, {"text": PROMPT}]}],
        "generationConfig": {"temperature": 0, "responseMimeType": "application/json"}})
    r.raise_for_status()
    return parse_level(r.json()["candidates"][0]["content"]["parts"][0]["text"])


def run(db) -> int:
    if not in_season(date.today()):
        return 0
    get = lambda u: requests.get(u, headers={"User-Agent": USER_AGENT}, timeout=HTTP_TIMEOUT)
    found = map_image(get(PAGE).text)
    if not found:
        print("[fire] no map image on the page")
        return 0
    url, day = found
    if db.query("SELECT 1 FROM fire_risk WHERE day = ?", [day]):
        return 0  # this map is already read
    level = read_level(get(url).content)
    if level is None:
        print("[fire] could not read Argolida's level")
        return 0
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    confirmed = 0
    if level >= 4:
        titles = [i["title"] for i in parse_feed(get(gnews(["κίνδυνος πυρκαγιάς", "κίνδυνο πυρκαγιάς"], "1d")).content)]
        confirmed = int(confirmed_by(titles))
    db.query("INSERT INTO fire_risk(day, level, image, confirmed, fetched_at) VALUES(?,?,?,?,?) "
             "ON CONFLICT(day) DO UPDATE SET level=excluded.level, image=excluded.image, confirmed=excluded.confirmed",
             [day, level, url, confirmed, now])
    if confirmed:
        dd = "/".join(reversed(day.split("-")[1:]))
        db.query(
            "INSERT INTO articles (id, url, source, source_name, published_at, fetched_at, status, title, summary, "
            "category, municipality) VALUES (?,?,?,?,?,?, 'published', ?,?, 'Έκτακτο', 'argolida') ON CONFLICT(id) DO NOTHING",
            [f"fire-{day}", url, "civilprotection", "Πολιτική Προστασία", now, now,
             f"{LABELS[level]} κίνδυνος πυρκαγιάς στην Αργολίδα για {dd}",
             f"Ο χάρτης της Πολιτικής Προστασίας δίνει κατηγορία {level} για την Αργολίδα στις {dd}. "
             "Απαγορεύεται κάθε καύση· σε πυρκαγιά καλέστε το 199."])
    print(f"[fire] {day}: level {level}{' (confirmed, alert)' if confirmed else ''}")
    return 1
