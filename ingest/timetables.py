"""KTEL Argolida bus timetables.

KTEL publishes each route as a WordPress page with the times written as text (e.g. "ΝΑΥΠΛΙΟ – ΤΟΛΟ
Δευτέρα – Παρασκευή 07:00 – 10:30 – ..."), in layouts that differ from page to page. We list the
pages through the WordPress API, keep those that contain timetables, and ask Gemini to turn each
page into structured routes. A page is read again only when KTEL edits it (its `modified` date).
"""
import json
import re
from datetime import datetime, timezone

import summarize
from feeds import html_to_text, http_get

PAGES_API = "https://www.ktelargolida.gr/wp-json/wp/v2/pages?per_page=100&_fields=id,link,title,modified,content"
SOURCE = "https://www.ktelargolida.gr/"
MAX_PAGES_PER_RUN = 6    # spreads the first full read over a few runs (Gemini quota)
MAX_TEXT = 12000
MIN_TIMES = 6            # a page with fewer HH:MM times is not a timetable (e.g. office hours)
DAYS = ("weekdays", "mon_sat", "saturday", "sunday_holidays", "weekend", "daily")
TIME_RE = re.compile(r"\b([01]?\d|2[0-3])[:.]([0-5]\d)\b")

SCHEMA = {
    "type": "OBJECT",
    "properties": {"routes": {"type": "ARRAY", "items": {"type": "OBJECT", "properties": {
        "origin": {"type": "STRING"},
        "destination": {"type": "STRING"},
        "via": {"type": "ARRAY", "items": {"type": "STRING"}},
        "days": {"type": "STRING", "enum": list(DAYS)},
        "times": {"type": "ARRAY", "items": {"type": "STRING"}},
        "notes": {"type": "STRING"},
        "valid_from": {"type": "STRING"},
        "valid_to": {"type": "STRING"},
    }, "required": ["origin", "destination", "via", "days", "times", "notes", "valid_from", "valid_to"]}}},
    "required": ["routes"],
}


def is_timetable_page(page: dict) -> bool:
    """Greek pages only (the /en/ copies repeat them) with enough departure times."""
    if "/en/" in page.get("link", ""):
        return False
    return len(TIME_RE.findall(html_to_text(page.get("content", {}).get("rendered", "")))) >= MIN_TIMES


def prompt(title: str, text: str, today: str) -> str:
    return f"""Below is the text of a timetable page of the bus company ΚΤΕΛ Αργολίδας (Greece), titled "{title}". Today is {today}.
Turn it into routes. Return JSON only. One route per origin → destination per day type.
- origin, destination: town names in Greek, normal case (e.g. "Ναύπλιο", "Τολό", "Αθήνα (Κηφισός)").
- via: intermediate stops named for that route, in order (may be empty).
- days: weekdays (Δευτέρα–Παρασκευή) | mon_sat (Δευτέρα–Σάββατο) | saturday | sunday_holidays (Κυριακή & αργίες)
  | weekend (Σάββατο–Κυριακή) | daily (every day, or no day given).
- times: departure times from the origin as HH:MM (24h), in order. Copy them exactly; do not invent or compute any.
- notes: at most 12 words of conditions written on the page for this route (e.g. "Μόνο σχολικές ημέρες", "* μέσω Ασίνης"), else "".
- valid_from, valid_to: YYYY-MM-DD if the page says the times hold only for a period (e.g. summer), else "".
Skip times that are clearly not departures (phone numbers, office hours, dates).
Page text:
{text}"""


def rows_from_ai(ai: dict) -> list[dict]:
    rows = []
    for r in ai.get("routes", []):
        origin, dest = (r.get("origin") or "").strip()[:60], (r.get("destination") or "").strip()[:60]
        times = []
        for t in r.get("times", []):
            m = re.fullmatch(r"([01]\d|2[0-3]):([0-5]\d)", (t or "").strip())
            if m and m.group() not in times:
                times.append(m.group())
        if not origin or not dest or not times:
            continue
        valid = lambda v: v if re.fullmatch(r"\d{4}-\d{2}-\d{2}", (v or "").strip()) else ""
        rows.append({"origin": origin, "destination": dest,
                     "via": ", ".join(v.strip() for v in r.get("via", []) if v and v.strip())[:200],
                     "days": r.get("days") if r.get("days") in DAYS else "daily",
                     "times": sorted(times), "notes": (r.get("notes") or "").strip()[:120],
                     "valid_from": valid(r.get("valid_from")), "valid_to": valid(r.get("valid_to"))})
    return rows


def extract(title: str, text: str, today: str) -> dict:
    body = {"contents": [{"parts": [{"text": prompt(title, text, today)}]}],
            "generationConfig": {"responseMimeType": "application/json", "responseSchema": SCHEMA, "temperature": 0.1}}
    r = summarize._post(body)
    if r.status_code == 429:
        raise summarize._rate_limited(r)
    r.raise_for_status()
    return json.loads(r.json()["candidates"][0]["content"]["parts"][0]["text"])


def run(db) -> int:
    now = datetime.now(timezone.utc)
    stamp = now.strftime("%Y-%m-%dT%H:%M:%SZ")
    today = now.date().isoformat()
    pages = []
    for n in range(1, 4):  # KTEL has a bit over 100 pages (Greek + English copies)
        try:
            batch = http_get(f"{PAGES_API}&page={n}").json()
        except Exception:
            if n == 1:
                raise
            break  # WordPress answers 400 past the last page
        pages += [p for p in batch if is_timetable_page(p)]
        if len(batch) < 100:
            break
    known = {r["page_id"]: r["modified"] for r in db.query("SELECT DISTINCT page_id, modified FROM timetables")}
    live = {p["id"] for p in pages}
    for gone in set(known) - live:  # page removed by KTEL
        db.query("DELETE FROM timetables WHERE page_id = ?", [gone])
    empty = json.loads(db.get_meta("timetables_empty") or "{}")  # pages read with no routes: id -> modified
    todo = [p for p in pages if p["modified"] not in (known.get(p["id"]), empty.get(str(p["id"])))][:MAX_PAGES_PER_RUN]
    print(f"[timetables] {len(pages)} timetable page(s), {len(todo)} to read")
    total = 0
    for p in todo:
        title = html_to_text(p["title"]["rendered"])
        try:
            rows = rows_from_ai(extract(title, html_to_text(p["content"]["rendered"])[:MAX_TEXT], today))
        except summarize.RateLimited as e:
            print(f"[timetables] Gemini rate limit ({e}); next run")
            break
        except Exception as e:
            print(f"[timetables] {title}: AI failed: {e}")
            continue
        db.query("DELETE FROM timetables WHERE page_id = ?", [p["id"]])
        for i, r in enumerate(rows):
            db.query("INSERT INTO timetables (page_id, idx, page_title, link, modified, origin, destination, via, days, "
                     "times, notes, valid_from, valid_to, fetched_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                     [p["id"], i, title, p["link"], p["modified"], r["origin"], r["destination"], r["via"], r["days"],
                      json.dumps(r["times"]), r["notes"], r["valid_from"], r["valid_to"], stamp])
        if not rows:  # remember it, so an unchanged page is not sent to the AI again
            empty[str(p["id"])] = p["modified"]
            db.set_meta("timetables_empty", json.dumps(empty))
        print(f"[timetables] {title}: {len(rows)} route(s)")
        total += len(rows)
    return total
