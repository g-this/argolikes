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


def _options(sel) -> list[str]:
    return [o.inner_text().strip() for o in sel.query_selector_all("option")]


def _select(page, label: str) -> bool:
    """Choose `label` in whichever <select> offers it."""
    for sel in page.query_selector_all("select"):
        if label in _options(sel):
            sel.select_option(label=label)
            page.wait_for_load_state("networkidle")
            page.wait_for_timeout(1500)  # the table/next list fills in after the change
            return True
    return False


def _municipalities(page) -> list[str]:
    """Options of the second list (Δήμος / Κοινότητα), filled after the prefecture is chosen."""
    for sel in page.query_selector_all("select"):
        opts = _options(sel)
        if POWER_PREFECTURE_LABEL in opts:
            continue
        real = [o for o in opts if o and not o.startswith("[")]
        if real:
            return real
    return []


def _table_rows(page) -> list[list[str]]:
    rows = []
    for _ in range(10):  # follow pagination, max 10 pages
        rows += [r for r in page.eval_on_selector_all(
            "table tbody tr", "trs => trs.map(tr => [...tr.cells].map(td => td.innerText))") if len(r) >= 6]
        nxt = page.query_selector("a:has-text('»'):not(.disabled), li:not(.disabled) > a:has-text('»')")
        if not nxt:
            break
        before = page.inner_text("table tbody")
        nxt.click()
        page.wait_for_load_state("networkidle")
        if page.inner_text("table tbody") == before:
            break
    return rows


def fetch_rows() -> list[list[str]]:
    from playwright.sync_api import sync_playwright

    rows = []
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome")
        page = browser.new_page(user_agent=USER_AGENT, timezone_id="Europe/Athens", locale="el-GR")
        calls = set()  # data requests the page makes (to switch to a direct API later)
        page.on("request", lambda r: r.resource_type in ("xhr", "fetch") and calls.add(r.url.split("?")[0]))
        page.goto(POWER_OUTAGES_URL, wait_until="networkidle", timeout=60000)
        if not _select(page, POWER_PREFECTURE_LABEL):
            raise RuntimeError("prefecture select not found")
        rows += _table_rows(page)
        munis = _municipalities(page)
        print(f"[power] {len(munis)} municipality option(s): {munis[:8]}")
        for m in munis[:60]:
            if _select(page, m):
                rows += _table_rows(page)
        print(f"[power] data requests seen: {sorted(calls)[:5]}")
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
