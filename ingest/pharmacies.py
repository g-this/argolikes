"""On-duty pharmacies from the Pharmacists' Association of Argolida (ΦΣΑ).

The ΦΣΑ pages fill the schedule in the browser, so we render them with headless Chromium
(Playwright) and parse the visible text. Pharmacy duty data are facts published for the
public; the site always links back to ΦΣΑ and tells people to call before going.
"""
import re
from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

from config import PHARMACY_PAGES, USER_AGENT, find_locality, municipality_of, _norm

ATHENS = ZoneInfo("Europe/Athens")
MONTHS = {  # genitive month names as printed on the page, accent-stripped
    "ιανουαριου": 1, "φεβρουαριου": 2, "μαρτιου": 3, "απριλιου": 4, "μαιου": 5, "ιουνιου": 6,
    "ιουλιου": 7, "αυγουστου": 8, "σεπτεμβριου": 9, "οκτωβριου": 10, "νοεμβριου": 11, "δεκεμβριου": 12,
}
TIME_RE = re.compile(r"\d{1,2}:\d{2}")
DATE_RE = re.compile(r"(\d{1,2})\s+([^\W\d_]+)\s*,?\s+(\d{4})")


def page_dates(text: str) -> list[date]:
    """All 'D Month YYYY' dates in the page, in order (for diagnostics)."""
    return [date(int(y), MONTHS[m], int(d)) for d, m, y in DATE_RE.findall(_norm(text)) if m in MONTHS]


def page_date(text: str) -> date | None:
    """First 'D Month YYYY' (Greek genitive month) found in the page text."""
    for d, m, y in DATE_RE.findall(_norm(text)):
        if m in MONTHS:
            return date(int(y), MONTHS[m], int(d))
    return None


def _phone(line: str) -> str | None:
    """A line that is only a Greek phone number (landline 2..., mobile 6...)."""
    compact = re.sub(r"[\s\-/.]", "", line)
    m = re.fullmatch(r"(?:\+?30)?([26]\d{9})", compact)
    return m.group(1) if m else None


def parse(text: str) -> list[dict]:
    """Split the rendered page text into pharmacy blocks.

    Each block on the page ends with the 'Δείτε το στο χάρτη' link and contains:
    hours lines, the pharmacy name, address lines and one or more phone numbers.
    """
    lines = [l.strip() for l in text.splitlines() if l.strip()]
    out, block = [], []
    for line in lines:
        # 'Δείτε το στο χάρτη' — the site types the χ as a Latin x, so match 'αρτη'
        if "δειτε" in _norm(line) and "αρτη" in _norm(line):
            ph = _parse_block(block)
            if ph:
                out.append(ph)
            block = []
        else:
            block.append(line)
    return out


def _parse_block(block: list[str]) -> dict | None:
    time_idx = [i for i, l in enumerate(block) if TIME_RE.search(l) and len(l) < 20]
    phones = [p for p in (_phone(l) for l in block) if p]
    if not time_idx or not phones:
        return None
    hours = " ".join(block[time_idx[0] : time_idx[-1] + 1]).replace(" - ", "–").replace(" -", "–")
    rest = [l for l in block[time_idx[-1] + 1 :] if not _phone(l) and l != "-"]
    if not rest:
        return None
    name, address_lines = rest[0], rest[1:]
    if address_lines and _norm(address_lines[0]) == _norm(name):
        address_lines = address_lines[1:]  # pharmacist name repeated under the heading
    area = find_locality(" ".join(address_lines)) or find_locality(name)
    if not area:
        return None
    return {
        "name": name,
        "area": area,
        "municipality": municipality_of(area),
        "address": ", ".join(address_lines[:2]),
        "phone": phones[0],
        "hours": hours,
    }


def fetch_rendered_texts() -> list[str]:
    from playwright.sync_api import sync_playwright

    texts = []
    with sync_playwright() as p:
        # GitHub's ubuntu runners ship Google Chrome, so no browser download is needed.
        browser = p.chromium.launch(channel="chrome")
        page = browser.new_page(user_agent=USER_AGENT)
        for url in PHARMACY_PAGES:
            try:
                page.goto(url, wait_until="networkidle", timeout=60000)
                texts.append(page.inner_text("body"))
            except Exception as e:
                print(f"[pharmacies] {url}: {e}")
        browser.close()
    return texts


def run(db) -> int:
    today = datetime.now(ATHENS).date()
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    rows: dict[str, dict] = {}
    for text in fetch_rendered_texts():
        shown = page_date(text)
        if shown != today:
            print(f"[pharmacies] page shows {shown}, expected {today}; ignoring this page")
            print(f"[pharmacies] dates on page: {page_dates(text)[:5]}")
            print(f"[pharmacies] text start: {' '.join(text.split())[:400]}")
            continue
        for ph in parse(text):
            rows[ph["name"]] = ph
    if not rows:
        print("[pharmacies] nothing parsed; keeping previous data")
        return 0
    db.query("DELETE FROM pharmacies WHERE date < date(?, '-7 day')", [today.isoformat()])
    for ph in rows.values():
        db.query(
            "INSERT INTO pharmacies(date,name,area,municipality,address,phone,hours,fetched_at) "
            "VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(date,name) DO UPDATE SET "
            "area=excluded.area, municipality=excluded.municipality, address=excluded.address, "
            "phone=excluded.phone, hours=excluded.hours, fetched_at=excluded.fetched_at",
            [today.isoformat(), ph["name"], ph["area"], ph["municipality"], ph["address"],
             ph["phone"], ph["hours"], now],
        )
    print(f"[pharmacies] stored {len(rows)} for {today}")
    return len(rows)
