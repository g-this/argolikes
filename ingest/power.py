"""Scheduled power outages for Argolida from ΔΕΔΔΗΕ (public schedule page, rendered in Chrome).

The page is an ASP.NET form: choosing a prefecture POSTs PrefectureID to /Outages2Public/?Length=4 and
gets back HTML with table#tblOutages (from, to, municipality, area, notice number, purpose).
Further pages come from Home/OutagesPartial?page=N. Leaving MunicipalityID empty returns the whole
prefecture. We open the page in Chrome first (it sits behind Incapsula) and send the same
requests from inside it. Facts only, linked back to ΔΕΔΔΗΕ.
"""
import re
from datetime import datetime, timezone

from config import POWER_OUTAGES_URL, POWER_PREFECTURE_LABEL, USER_AGENT, _norm

# ΔΕΔΔΗΕ still uses the pre-2011 municipalities. Islands listed under ΑΡΓΟΛΙΔΑΣ (Ύδρα, Σπέτσες,
# Πόρος, Μέθανα, Τροιζηνία) are not in Argolida and are skipped.
MUNI_KEYS = [
    ("αργουσ", "argous-mykinon"), ("μυκην", "argous-mykinon"), ("κουτσοποδ", "argous-mykinon"),
    ("λερν", "argous-mykinon"), ("λυρκει", "argous-mykinon"), ("αλεα", "argous-mykinon"),
    ("αχλαδοκαμπ", "argous-mykinon"),
    ("ναυπλι", "nafplieon"), ("ασιν", "nafplieon"), ("μιδε", "nafplieon"), ("τιρυνθ", "nafplieon"),
    ("κιου", "nafplieon"),
    ("επιδαυρ", "epidavrou"), ("ασκληπιει", "epidavrou"),
    ("ερμιον", "ermionidas"), ("κρανιδ", "ermionidas"),
]
NOT_ARGOLIDA = ("υδρα", "σπετσ", "πορου", "μεθαν", "τροιζην")
DT_RE = re.compile(r"(\d{1,2})/(\d{1,2})/(\d{4})\s+(\d{1,2}):(\d{2})(?::\d{2})?\s*(πμ|μμ)?", re.IGNORECASE)


def municipality_slug(label: str) -> str | None:
    """Our municipality slug, 'argolida' if unknown, None if the area is outside Argolida."""
    n = _norm(label)
    if any(k in n for k in NOT_ARGOLIDA):
        return None
    return next((slug for key, slug in MUNI_KEYS if key in n), "argolida")


def to_iso(text: str) -> str | None:
    m = DT_RE.search(text or "")
    if not m:
        return None
    d, mo, y, h, mi = map(int, m.groups()[:5])
    ampm = _norm(m.group(6) or "")
    if ampm == "μμ" and h < 12:
        h += 12
    elif ampm == "πμ" and h == 12:
        h = 0
    return f"{y:04d}-{mo:02d}-{d:02d}T{h:02d}:{mi:02d}"


def parse_rows(rows: list[list[str]]) -> list[dict]:
    out = []
    for cells in rows:
        if len(cells) < 6:
            continue
        start, end, muni, area, ref, reason = (c.strip() for c in cells[:6])
        s_iso, e_iso = to_iso(start), to_iso(end)
        slug = municipality_slug(muni)
        if not s_iso or not e_iso or slug is None:
            continue
        out.append({"id": f"{ref}-{s_iso}", "starts_at": start, "ends_at": end, "start_iso": s_iso,
                    "end_iso": e_iso, "municipality": slug, "muni_label": muni,
                    "area": area, "reason": reason})
    return out


# Runs inside the ΔΕΔΔΗΕ page: POST the prefecture, then follow the pager links (max 20 pages).
FETCH_JS = """async (label) => {
  const opt = [...document.querySelectorAll('#PrefectureID option')].find(o => o.text.trim() === label);
  if (!opt) throw new Error('prefecture option not found: ' + label);
  const headers = {'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/x-www-form-urlencoded'};
  const rowsOf = (html) => {
    const d = new DOMParser().parseFromString(html, 'text/html');
    const rows = [...d.querySelectorAll('#tblOutages tbody tr')].map(tr => [...tr.cells].map(c => c.textContent.trim()));
    const next = d.querySelector('.PagedList-skipToNext:not(.disabled) a');
    return {rows, next: next ? next.getAttribute('href') : null};
  };
  const form = document.getElementById('AjaxformId');
  let r = await fetch(form.getAttribute('action'), {method: 'POST', headers,
                      body: 'PrefectureID=' + opt.value + '&MunicipalityID='});
  let page = rowsOf(await r.text());
  const all = [...page.rows];
  for (let i = 0; i < 20 && page.next; i++) {
    r = await fetch(page.next, {method: 'POST', headers, body: ''});
    page = rowsOf(await r.text());
    all.push(...page.rows);
  }
  return all;
}"""


def fetch_rows() -> list[list[str]]:
    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome")
        page = browser.new_page(user_agent=USER_AGENT, timezone_id="Europe/Athens", locale="el-GR")
        page.goto(POWER_OUTAGES_URL, wait_until="networkidle", timeout=60000)
        rows = page.evaluate(FETCH_JS, POWER_PREFECTURE_LABEL)
        browser.close()
    return rows


def run(db) -> int:
    raw = fetch_rows()
    print(f"[power] {len(raw)} row(s) for {POWER_PREFECTURE_LABEL}; first: {raw[0] if raw else '-'}")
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
    print(f"[power] {len(outages)} scheduled outage(s) in Argolida")
    return len(outages)
