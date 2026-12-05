"""Scheduled power outages for Argolida from ΔΕΔΔΗΕ (public schedule page, rendered in Chrome).

The page has a prefecture <select>; after choosing ΑΡΓΟΛΙΔΑΣ it fills a 6-column table:
from, to, municipality, area description, notice number, purpose. Facts, linked back to ΔΕΔΔΗΕ.
"""
import re
from datetime import datetime, timezone

from config import POWER_OUTAGES_URL, POWER_PREFECTURE_LABEL, USER_AGENT, _norm

MUNI_KEYS = [("αργουσ", "argous-mykinon"), ("μυκην", "argous-mykinon"), ("ναυπλι", "nafplieon"),
             ("επιδαυρ", "epidavrou"), ("ερμιον", "ermionidas")]
DT_RE = re.compile(r"(\d{1,2})/(\d{1,2})/(\d{4})\s+(\d{1,2}):(\d{2})")


def municipality_slug(label: str) -> str:
    n = _norm(label)
    return next((slug for key, slug in MUNI_KEYS if key in n), "argolida")


def to_iso(text: str) -> str | None:
    m = DT_RE.search(text or "")
    if not m:
        return None
    d, mo, y, h, mi = map(int, m.groups())
    return f"{y:04d}-{mo:02d}-{d:02d}T{h:02d}:{mi:02d}"


def parse_rows(rows: list[list[str]]) -> list[dict]:
    out = []
    for cells in rows:
        if len(cells) < 6:
            continue
        start, end, muni, area, ref, reason = (c.strip() for c in cells[:6])
        s_iso, e_iso = to_iso(start), to_iso(end)
        if not s_iso or not e_iso:
            continue
        out.append({"id": f"{ref}-{s_iso}", "starts_at": start, "ends_at": end, "start_iso": s_iso,
                    "end_iso": e_iso, "municipality": municipality_slug(muni), "muni_label": muni,
                    "area": area, "reason": reason})
    return out


def fetch_rows() -> list[list[str]]:
    from playwright.sync_api import sync_playwright

    rows = []
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome")
        page = browser.new_page(user_agent=USER_AGENT, timezone_id="Europe/Athens", locale="el-GR")
        page.goto(POWER_OUTAGES_URL, wait_until="networkidle", timeout=60000)
        # Pick the prefecture in whichever <select> offers it.
        for sel in page.query_selector_all("select"):
            labels = [o.inner_text().strip() for o in sel.query_selector_all("option")]
            if POWER_PREFECTURE_LABEL in labels:
                sel.select_option(label=POWER_PREFECTURE_LABEL)
                break
        else:
            raise RuntimeError("prefecture select not found")
        search = page.query_selector("button:has-text('Αναζήτηση'), input[type=submit]")
        if search:
            search.click()
        page.wait_for_load_state("networkidle")
        try:  # the table fills in after the selection; give it time
            page.wait_for_selector("table tbody tr td", timeout=20000)
        except Exception:
            print(f"[power] no table cells after selecting {POWER_PREFECTURE_LABEL}; search button found: {bool(search)}")
            print(f"[power] page text: {' '.join(page.inner_text('body').split())[:500]}")
        for _ in range(10):  # follow pagination, max 10 pages
            rows += page.eval_on_selector_all(
                "table tbody tr", "trs => trs.map(tr => [...tr.cells].map(td => td.innerText))")
            nxt = page.query_selector("a:has-text('»'):not(.disabled), li:not(.disabled) > a:has-text('»')")
            if not nxt:
                break
            before = page.inner_text("table tbody")
            nxt.click()
            page.wait_for_load_state("networkidle")
            if page.inner_text("table tbody") == before:
                break
        browser.close()
    return rows


def run(db) -> int:
    raw = fetch_rows()
    print(f"[power] {len(raw)} table row(s) on page; first: {raw[0] if raw else '-'}")
    outages = parse_rows(raw)
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    db.query("DELETE FROM power_outages")  # the page always shows the current schedule
    for o in outages:
        db.query(
            "INSERT OR REPLACE INTO power_outages (id, starts_at, ends_at, start_iso, end_iso, municipality, "
            "muni_label, area, reason, fetched_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
            [o["id"], o["starts_at"], o["ends_at"], o["start_iso"], o["end_iso"], o["municipality"],
             o["muni_label"], o["area"], o["reason"], now],
        )
    print(f"[power] {len(outages)} scheduled outage(s)")
    return len(outages)
