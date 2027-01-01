"""On-duty pharmacies from the Pharmacists' Association of Argolida (ΦΣΑ).

The ΦΣΑ pages fill the schedule in the browser, so we render them with headless Chromium
(Playwright) and parse the visible text. Pharmacy duty data are facts published for the
public; the site always links back to ΦΣΑ and tells people to call before going.
"""
import re
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from config import PHARMACY_PAGES, USER_AGENT, find_locality, municipality_of, _norm

ATHENS = ZoneInfo("Europe/Athens")
MONTHS = {  # genitive month names as printed on the page, accent-stripped
    "ιανουαριου": 1, "φεβρουαριου": 2, "μαρτιου": 3, "απριλιου": 4, "μαιου": 5, "ιουνιου": 6,
    "ιουλιου": 7, "αυγουστου": 8, "σεπτεμβριου": 9, "οκτωβριου": 10, "νοεμβριου": 11, "δεκεμβριου": 12,
}
TIME_RE = re.compile(r"\d{1,2}:\d{2}")
DATE_RE = re.compile(r"(\d{1,2})\s+([^\W\d_]+)\s*,?\s+(\d{4})")


def line_date(line: str) -> date | None:
    """'Σάββατο, 5 Δεκεμβρίου, 2026' -> date, else None."""
    m = DATE_RE.search(_norm(line))
    if m and m.group(2) in MONTHS:
        return date(int(m.group(3)), MONTHS[m.group(2)], int(m.group(1)))
    return None


def duty_day(now: datetime | None = None) -> date:
    """Duties run 08:00 -> 08:00, so before 08:00 the previous day's duty is still on."""
    now = now or datetime.now(ATHENS)
    return (now - timedelta(hours=8)).date()


def _phone(line: str) -> str | None:
    """A line that is only a Greek phone number (landline 2..., mobile 6...)."""
    compact = re.sub(r"[\s\-/.]", "", line)
    m = re.fullmatch(r"(?:\+?30)?([26]\d{9})", compact)
    return m.group(1) if m else None


def parse(text: str) -> list[dict]:
    """Split the rendered page text into pharmacy blocks.

    Each block on the page ends with the 'Δείτε το στο χάρτη' link and contains its own
    date line, hours lines, the pharmacy name, address lines and a phone number.
    The Άργος/Ναύπλιο pages list several days, so every entry carries its date.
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
    # Start at the entry's own date line: text before it (the page header with office hours,
    # "Δ-Π: 08:30 - 15:00") is not part of the first entry.
    date_idx = [i for i, l in enumerate(block) if line_date(l)]
    if date_idx:
        block = block[date_idx[-1]:]
    time_idx = [i for i, l in enumerate(block) if TIME_RE.search(l) and len(l) < 20]
    phones = [p for p in (_phone(l) for l in block) if p]
    if not time_idx or not phones:
        return None
    dates = [d for d in (line_date(l) for l in block[: time_idx[0]]) if d]
    if not dates:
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
        "date": dates[-1],
        "name": name,
        "area": area,
        "municipality": municipality_of(area),
        "address": ", ".join(address_lines[:2]),
        "phone": phones[0],
        "hours": hours,
    }


CITY_SELECT = 'select[name="poleis_efimeries"]'


def city_values(html: str) -> list[str]:
    """Option values of the 'Επιλογή Πόλης' list on the 'other areas' page. The default view
    leaves some towns out (e.g. Τολό, Κουτσοπόδι, Νέα Κίος), so we open every town."""
    from bs4 import BeautifulSoup
    sel = BeautifulSoup(html, "html.parser").select_one(CITY_SELECT)
    return [o["value"] for o in sel.find_all("option") if o.get("value")] if sel else []


def fetch_rendered_texts() -> list[str]:
    from playwright.sync_api import sync_playwright

    texts = []
    with sync_playwright() as p:
        # GitHub's ubuntu runners ship Google Chrome, so no browser download is needed.
        browser = p.chromium.launch(channel="chrome")
        page = browser.new_page(user_agent=USER_AGENT, timezone_id="Europe/Athens", locale="el-GR")
        for url in PHARMACY_PAGES:
            try:
                page.goto(url, wait_until="networkidle", timeout=60000)
                # The schedule arrives after the page is idle; wait for its first "Δείτε το στο χάρτη".
                page.wait_for_function("/άρτη/.test(document.body.innerText)", timeout=20000)
                texts.append(page.inner_text("body"))
            except Exception as e:
                print(f"[pharmacies] {url}: {e}")
                continue
            for value in city_values(page.content()):
                try:
                    # The filter reloads the list through admin-ajax; wait for that answer.
                    with page.expect_response(lambda r: "admin-ajax" in r.url, timeout=30000):
                        page.select_option(CITY_SELECT, value)
                    page.wait_for_timeout(800)
                    texts.append(page.inner_text("body"))
                except Exception as e:
                    print(f"[pharmacies] {url} town {value}: {e}")
        browser.close()
    return texts


def run(db) -> int:
    today = duty_day()
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    rows: dict[tuple, dict] = {}
    for text in fetch_rendered_texts():
        found = parse(text)
        days = sorted({ph["date"] for ph in found})
        print(f"[pharmacies] page: {len(found)} entries, days {[d.isoformat() for d in days]}")
        for ph in found:
            if timedelta(days=-1) <= ph["date"] - today <= timedelta(days=7):
                rows[(ph["date"], ph["name"])] = ph
    if not any(d == today for d, _ in rows):
        print(f"[pharmacies] WARNING: no entries for {today} on any page")
    if not rows:
        return 0
    db.query("DELETE FROM pharmacies WHERE date < date(?, '-7 day')", [today.isoformat()])
    for ph in rows.values():
        db.query(
            "INSERT INTO pharmacies(date,name,area,municipality,address,phone,hours,fetched_at) "
            "VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(date,name) DO UPDATE SET "
            "area=excluded.area, municipality=excluded.municipality, address=excluded.address, "
            "phone=excluded.phone, hours=excluded.hours, fetched_at=excluded.fetched_at",
            [ph["date"].isoformat(), ph["name"], ph["area"], ph["municipality"], ph["address"],
             ph["phone"], ph["hours"], now],
        )
    print(f"[pharmacies] stored {len(rows)} entries ({sum(1 for d, _ in rows if d == today)} for {today})")
    return len(rows)
