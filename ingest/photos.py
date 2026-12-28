"""Photos of the places on /ekdromes from Wikimedia Commons, with the author and licence shown under each.

For each place we take the lead image of its English Wikipedia article, but only when that image is on
Commons (freely licensed; local non-free files are skipped), and store a ~900 px thumbnail URL plus the
author, licence and file page. Refreshed weekly.
"""
import html
import re
from datetime import datetime, timezone
from urllib.parse import quote, unquote

import requests

from config import HTTP_TIMEOUT, USER_AGENT

# Site name (exactly as in src/outdoors.js / src/useful.js) -> English Wikipedia article.
PLACES = {
    "Χιονοδρομικό Καλαβρύτων": "Aroania",
    "Οδοντωτός & φαράγγι Βουραϊκού": "Diakopto–Kalavryta railway",
    "Σπήλαιο των Λιμνών": "Cave of the Lakes",
    "Χιονοδρομικό Μαινάλου": "Mainalo",
    "Δημητσάνα & Μουσείο Υδροκίνησης": "Dimitsana",
    "Λίμνη Δασίου & Τρίκαλα Κορινθίας": "Trikala, Corinthia",
    "Διώρυγα της Κορίνθου": "Corinth Canal",
    "Μέγα Σπήλαιο & Αγία Λαύρα": "Mega Spilaio",
    "Στεμνίτσα": "Stemnitsa",
    "Ακροκόρινθος & Δερβενάκια": "Acrocorinth",
    "Σπήλαιο Φράγχθι": "Franchthi Cave",
    "Μυκήνες — αρχαιολογικός χώρος & μουσείο": "Mycenae",
    "Ασκληπιείο & θέατρο Επιδαύρου": "Ancient Theatre of Epidaurus",
    "Τίρυνθα — αρχαιολογικός χώρος": "Tiryns",
    "Παλαμήδι": "Palamidi",
    "Αρχαιολογικό Μουσείο Ναυπλίου": "Archaeological Museum of Nafplio",
    "Αρχαιολογικό Μουσείο Άργους": "Archaeological Museum of Argos",
    "Αρχαίο θέατρο Άργους": "Theatre of Argos",
}
SUMMARY = "https://en.wikipedia.org/api/rest_v1/page/summary/"
COMMONS = "https://commons.wikimedia.org/w/api.php"


def commons_file(url: str):
    m = re.search(r"/wikipedia/commons/(?:thumb/)?[0-9a-f]/[0-9a-f]{2}/([^/]+)", url or "")
    return unquote(m.group(1)) if m else None


def credit(meta: dict):
    artist = re.sub(r"<[^>]+>", "", html.unescape((meta.get("Artist") or {}).get("value", ""))).strip() or "Wikimedia Commons"
    return artist[:120], (meta.get("LicenseShortName") or {}).get("value", "")[:40]


def _get(url, **params):
    r = requests.get(url, params=params or None, headers={"User-Agent": USER_AGENT}, timeout=HTTP_TIMEOUT)
    r.raise_for_status()
    return r.json()


def run(db) -> int:
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    done = 0
    for name, article in PLACES.items():
        try:
            summary = _get(SUMMARY + quote(article.replace(" ", "_")))
            file = commons_file((summary.get("originalimage") or {}).get("source", ""))
            if not file:
                print(f"[photos] {name}: no Commons image")
                continue
            pages = _get(COMMONS, action="query", titles=f"File:{file}", prop="imageinfo", iiprop="url|extmetadata",
                         iiurlwidth="900", format="json")["query"]["pages"]
            info = next(iter(pages.values()))["imageinfo"][0]
        except Exception as e:
            print(f"[photos] {name}: {e}")
            continue
        artist, licence = credit(info.get("extmetadata") or {})
        db.query("INSERT INTO photos (name, url, page, artist, license, fetched_at) VALUES (?,?,?,?,?,?) ON CONFLICT(name) DO UPDATE SET "
                 "url=excluded.url, page=excluded.page, artist=excluded.artist, license=excluded.license, fetched_at=excluded.fetched_at",
                 [name, info.get("thumburl") or info["url"], info.get("descriptionurl", ""), artist, licence, now])
        done += 1
    print(f"[photos] {done}/{len(PLACES)} photos")
    return done
