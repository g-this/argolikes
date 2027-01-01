"""Photos of the places on /ekdromes and of the game species on /ypaithros from Wikimedia Commons, with the author and licence shown under each.

For each place we take the lead image of its English Wikipedia article, but only when that image is on
Commons (freely licensed; local non-free files are skipped), and store a ~900 px thumbnail URL plus the
author, licence and file page. Runs hourly but asks only for photos missing or older than a week.
"""
import html
import re
from datetime import datetime, timedelta, timezone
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
    "Φάρμα Άμπελος Βοχαϊκού": "",  # FILES gives the (illustrative) photo
    "Railbiking: ποδήλατο στις ράγες": "",
    "Διώρυγα της Κορίνθου": "Corinth Canal",
    "Μέγα Σπήλαιο & Αγία Λαύρα": "Mega Spilaio",
    "Στεμνίτσα": "Stemnitsa",
    "Ακροκόρινθος & Δερβενάκια": "Acrocorinth",
    "Σπήλαιο Φράγχθι": "Franchthi Cave",
    "Μυκήνες — αρχαιολογικός χώρος & μουσείο": "Mycenae",
    "Ασκληπιείο & θέατρο Επιδαύρου": "Ancient Theatre of Epidaurus",
    "Τίρυνθα — αρχαιολογικός χώρος": "Tiryns",
    "Παλαμήδι": "Palamidi",
    "Αρχαιολογικό Μουσείο Ναυπλίου": "Archaeological Museum of Nafplion",
    "Αρχαιολογικό Μουσείο Άργους": "Archaeological Museum of Argos",
    "Αρχαίο θέατρο Άργους": "Argos Theater",
    # Game species (names exactly as in GAME, src/outdoors.js); a group shows its first species.
    "Λαγός": "European hare",
    "Αγριόχοιρος": "Wild boar",
    "Αγριοκούνελο": "European rabbit",
    "Αλεπού": "Red fox",
    "Μπεκάτσα": "Eurasian woodcock",
    "Τσίχλες & κότσυφας": "Song thrush",
    "Φάσσα & αγριοπερίστερο": "Common wood pigeon",
    "Ορτύκι": "Common quail",
    "Σιταρήθρα": "Eurasian skylark",
    "Πάπιες & φαλαρίδα": "Mallard",
    "Μπεκατσίνι & καλημάνα": "Common snipe",
    "Φασιανός": "Common pheasant",
    "Πετροπέρδικα": "Rock partridge",
    "Τρυγόνι": "European turtle dove",
    "Ψαρόνι, καρακάξα, κάργια, κουρούνα": "Common starling",
}
# Towns of Argolida: their Wikipedia lead photo (from Commons, credited) illustrates news from that town
# in the front-page stories, so we never need a photo from the news source.
TOWNS = {
    "Άργος": "Argos, Peloponnese", "Ναύπλιο": "Nafplio", "Κρανίδι": "Kranidi", "Ερμιόνη": "Ermioni",
    "Λυγουριό": "Lygourio", "Αρχαία Επίδαυρος": "Archaia Epidavros", "Νέα Επίδαυρος": "Nea Epidavros", "Κιβέρι": "Kiveri",
}
# Places whose article has no photo on Commons, or only a map: a Commons file chosen by hand.
FILES = {
    "Χιονοδρομικό Καλαβρύτων": "Kalavryta ski resort panoramic.JPG",
    "Σπήλαιο των Λιμνών": "Σπήλαιο Λιμνών.jpg",
    "Λίμνη Δασίου & Τρίκαλα Κορινθίας": "Plateau Dasiou, Flambouritsa and Mikri Kyllini, Kyll470.jpg",
    # no photo of the place itself we may use: an illustrative one, marked so on the site (outdoors.js illustrative: true)
    "Railbiking: ποδήλατο στις ράγες": "Draisines in Broby, 2009-09-02.jpg",
}
# The place's own photo from its own site (shown from there, credited and linked, like the venues' posters).
SITE_PHOTOS = {
    "Φάρμα Άμπελος Βοχαϊκού": ("https://ampelosvochaikou.gr/wp-content/uploads/2024/05/ampelos_gnoriste_2.jpg",
                                "https://ampelosvochaikou.gr/", "ampelosvochaikou.gr"),
}
SUMMARY = "https://en.wikipedia.org/api/rest_v1/page/summary/"
COMMONS = "https://commons.wikimedia.org/w/api.php"


def commons_file(url: str):
    m = re.search(r"/wikipedia/commons/(?:thumb/)?[0-9a-f]/[0-9a-f]{2}/([^/?#]+)", url or "")
    return unquote(m.group(1)) if m else None


def pick_file(name: str, summary: dict):
    """The Commons file to show: the hand-picked one, else the article's lead image unless it is a map or drawing (SVG)."""
    if name in FILES:
        return FILES[name]
    file = commons_file((summary.get("originalimage") or {}).get("source", ""))
    return None if not file or file.lower().endswith(".svg") else file


def credit(meta: dict):
    artist = re.sub(r"<[^>]+>", "", html.unescape((meta.get("Artist") or {}).get("value", ""))).strip() or "Wikimedia Commons"
    return artist[:120], (meta.get("LicenseShortName") or {}).get("value", "")[:40]


def _get(url, **params):
    r = requests.get(url, params=params or None, headers={"User-Agent": USER_AGENT}, timeout=HTTP_TIMEOUT)
    r.raise_for_status()
    return r.json()


def run(db) -> int:
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    week_ago = (datetime.now(timezone.utc) - timedelta(days=7)).strftime("%Y-%m-%dT%H:%M:%SZ")
    # an SVG (a map) stored before pick_file() existed is not fresh, so it gets replaced
    fresh = {r["name"] for r in db.query("SELECT name FROM photos WHERE fetched_at >= ? AND url NOT LIKE '%.svg%'", [week_ago])}
    done = 0
    for name, article in [(n, a) for n, a in {**PLACES, **TOWNS}.items() if n not in fresh]:
        if name in SITE_PHOTOS:
            url, page, artist = SITE_PHOTOS[name]
            db.query("INSERT INTO photos (name, url, page, artist, license, fetched_at) VALUES (?,?,?,?,?,?) ON CONFLICT(name) DO UPDATE SET "
                     "url=excluded.url, page=excluded.page, artist=excluded.artist, license=excluded.license, fetched_at=excluded.fetched_at",
                     [name, url, page, artist, "", now])
            done += 1
            continue
        try:
            summary = {} if name in FILES else _get(SUMMARY + quote(article.replace(" ", "_")))
            file = pick_file(name, summary)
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
    print(f"[photos] {done} photo(s) fetched, {len(fresh)} still fresh")
    return done
