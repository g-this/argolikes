"""Cinema and theatre programmes of venues in Argolida.

The venues publish their programme only as web pages with different, changing layouts, so we take
the page text and ask Gemini to list titles, dates and times as JSON. Facts only (title, kind,
date, time, a few words of genre/duration); the reader follows the link to the venue for tickets.
A page is read again only when its text changed or after MAX_AGE_HOURS.
"""
import hashlib
import json
import re
import unicodedata
from datetime import datetime, timedelta, timezone
from urllib.parse import urljoin

from bs4 import BeautifulSoup

import summarize
from config import VENUES
from feeds import html_to_text, http_get

MAX_TEXT = 20000  # two pages for some venues, after compact_text
MAX_AGE_HOURS = 24
KINDS = ("film", "theatre", "music", "kids", "exhibition", "workshop", "other")

SCHEMA = {
    "type": "OBJECT",
    "properties": {"shows": {"type": "ARRAY", "items": {"type": "OBJECT", "properties": {
        "title": {"type": "STRING"},
        "kind": {"type": "STRING", "enum": list(KINDS)},
        "info": {"type": "STRING"},
        "image": {"type": "INTEGER"},
        "times": {"type": "ARRAY", "items": {"type": "OBJECT", "properties": {
            "date": {"type": "STRING"}, "time": {"type": "STRING"}}, "required": ["date", "time"]}},
    }, "required": ["title", "kind", "info", "times"]}}},
    "required": ["shows"],
}


DAY_NAMES = {"Δευτέρα", "Τρίτη", "Τετάρτη", "Πέμπτη", "Παρασκευή", "Σάββατο", "Κυριακή"}


def is_bot_check(html: str) -> bool:
    """The hosting's "One moment, please..." page (a JavaScript bot check) instead of the programme."""
    return bool(re.search(r"<title>\s*One moment, please", html or "", re.I))


def compact_text(text: str) -> str:
    """Drops what menus and footers repeat (a line without digits seen three or more times, after its first
    appearance) and bare links, so the programme fits in MAX_TEXT. Dates, times and day names always stay."""
    lines = [l.strip() for l in (text or "").splitlines()]
    counts = {}
    for l in lines:
        counts[l] = counts.get(l, 0) + 1
    out, seen = [], set()
    for l in lines:
        if not l or re.fullmatch(r"https?://\S+", l):
            continue
        if l in seen and counts[l] >= 3 and not re.search(r"\d", l) and l not in DAY_NAMES:
            continue
        seen.add(l)
        out.append(l)
    return "\n".join(out)


MAX_IMAGES = 40
SKIP_IMG = re.compile(r"logo|icon|sprite|banner|facebook|instagram|twitter|youtube|avatar-default|placeholder|blank|pixel", re.I)


def _fold(s: str) -> str:
    s = "".join(c for c in unicodedata.normalize("NFD", s or "") if unicodedata.category(c) != "Mn").lower()
    return re.sub(r"[^\w]+", " ", s).strip()


def page_images(html: str, base: str) -> list[dict]:
    """Pictures on a programme page that may be posters: absolute src (lazy-load attributes first), alt, and the
    text around them, so the model can say which belongs to which show. Logos, icons and SVGs are left out."""
    soup = BeautifulSoup(html or "", "html.parser")
    out, seen = [], set()
    for img in soup.find_all("img"):
        src = next((img.get(a) for a in ("data-src", "data-lazy-src", "data-original", "src")
                    if img.get(a) and not img.get(a).startswith("data:")), None)
        if not src:
            continue
        src = urljoin(base, src.strip())
        alt = (img.get("alt") or "").strip()
        if not src.startswith("http") or src.lower().split("?")[0].endswith(".svg") or SKIP_IMG.search(src + " " + alt) or src in seen:
            continue
        seen.add(src)
        box = img.parent
        for _ in range(2):
            if box is not None and len(box.get_text(" ", strip=True)) < 15 and box.parent is not None:
                box = box.parent
        near = re.sub(r"\s+", " ", box.get_text(" ", strip=True) if box is not None else "")[:100]
        out.append({"src": src, "alt": alt[:100], "near": near})
        if len(out) >= MAX_IMAGES:
            break
    return out


def _match(title: str, imgs: list[dict]):
    t = _fold(title)
    if len(t) < 4:
        return None
    return next((im for im in imgs if t in _fold(im["alt"]) or t in _fold(im["src"].rsplit("/", 1)[-1])), None)


def images_for_titles(titles: list, imgs: list[dict]) -> dict:
    """Title -> picture URL by alt text or file name only, so posters still come when the AI is down."""
    return {t: hit["src"] for t in titles if (hit := _match(t, imgs))}


def images_from_ai(ai: dict, imgs: list[dict]) -> dict:
    """Title -> picture URL: the model's choice, else a picture whose alt text or file name contains the title."""
    out = {}
    for s in ai.get("shows", []):
        title = (s.get("title") or "").strip()[:150]
        if not title:
            continue
        i = s.get("image")
        if isinstance(i, int) and 0 <= i < len(imgs):
            out[title] = imgs[i]["src"]
            continue
        hit = _match(title, imgs)
        if hit:
            out[title] = hit["src"]
    return out


def prompt(venue: dict, text: str, today: str, imgs: list | None = None) -> str:
    return f"""Below is the text of the programme page of "{venue['name']}" ({venue['town']}, Greece). Today is {today}.
List every film screening, theatre play, concert, children's show, exhibition or workshop with its dates and times,
as far ahead as the page announces, up to 12 months. Only dates the page states; nothing without a date.
Return JSON only.
- title: the title exactly as written (Greek if given).
- kind: film | theatre | music | kids (children's shows/films for kids) | exhibition | workshop | other.
- info: at most 6 words of facts such as genre, duration or language (e.g. "Κωμωδία, 1ω38, μεταγλωττισμένη"). No description.
- times: one entry per screening/performance: date as YYYY-MM-DD (infer the year from today), time as HH:MM (24h).
  Pages may write times like "21h30" or "12h00 & 16h00" (two screenings), and dates like "29 Δεκεμβρίου 2026".
  For a weekly repeating activity, list each date in the next 30 days. Skip items without a date.
- image: the number of the picture below that is this show's poster or photo, judging by its file name, alt text
  and nearby text; -1 if none clearly belongs to it. Never a logo or a picture of another show.
Pictures on the page:
{chr(10).join(f"[{i}] {im['src'].rsplit('/', 1)[-1][:80]} | alt: {im['alt']} | near: {im['near']}" for i, im in enumerate(imgs or [])) or "(none)"}
Page text:
{text}"""


# Bump when the prompt or the parsing changes, so every venue is read again at once.
EXTRACT_VERSION = "4"


def fix_year(d: str, today: str, limit: str) -> str:
    """Pages give "26/12" without a year and the model sometimes picks the wrong one: move a date that falls
    before today (by more than a week) a year on when that lands in the next 90 days, and one more than 400 days ahead a year back."""
    y = int(d[:4])
    t = datetime.fromisoformat(today)
    soon = (t + timedelta(days=90)).date().isoformat()
    week_ago = (t - timedelta(days=7)).date().isoformat()
    if d < week_ago and today <= f"{y + 1}{d[4:]}" <= soon:  # only near dates: past events on a page stay past
        return f"{y + 1}{d[4:]}"
    far = (datetime.fromisoformat(today) + timedelta(days=400)).date().isoformat()  # clearly a wrong year
    if d > far and f"{y - 1}{d[4:]}" >= today:
        return f"{y - 1}{d[4:]}"
    return d


def keep_old_programme(new_rows: int, old_future: int) -> bool:
    """A page that had a programme and now gives nothing is more likely a misread than an empty cinema."""
    return new_rows == 0 and old_future > 0


def rows_from_ai(venue: dict, ai: dict, today: str) -> list[dict]:
    limit = (datetime.fromisoformat(today) + timedelta(days=366)).date().isoformat()  # everything: up to a year
    rows = []
    for s in ai.get("shows", []):
        title = (s.get("title") or "").strip()[:150]
        if not title:
            continue
        kind = s.get("kind") if s.get("kind") in KINDS else "other"
        for t in s.get("times", []):
            d, tm = (t.get("date") or "").strip(), (t.get("time") or "").strip()
            if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", d) or not re.fullmatch(r"\d{2}:\d{2}", tm):
                continue
            d = fix_year(d, today, limit)
            if not today <= d <= limit:
                continue
            rows.append({"venue": venue["key"], "title": title, "kind": kind,
                         "info": (s.get("info") or "").strip()[:60], "date": d, "time": tm})
    return rows


def extract(venue: dict, text: str, today: str, imgs: list | None = None) -> dict:
    body = {"contents": [{"parts": [{"text": prompt(venue, text, today, imgs)}]}],
            "generationConfig": {"responseMimeType": "application/json", "responseSchema": SCHEMA, "temperature": 0.1}}
    r = summarize._post(body)
    if r.status_code == 429:
        raise summarize._rate_limited(r)
    r.raise_for_status()
    return json.loads(r.json()["candidates"][0]["content"]["parts"][0]["text"])


def run(db) -> int:
    now = datetime.now(timezone.utc)
    today = (now + timedelta(hours=2)).date().isoformat()  # Athens date is close enough for "from today"
    stamp = now.strftime("%Y-%m-%dT%H:%M:%SZ")
    total = 0
    for v in VENUES:
        if v.get("months") and now.month not in v["months"]:
            continue  # seasonal venue (e.g. Epidaurus festival in summer)
        try:
            text, imgs = "", []
            for url in [v["url"], *v.get("extra_urls", [])]:  # e.g. weekly programme first, then the home page
                html = http_get(url).text
                if is_bot_check(html):
                    raise RuntimeError(f"{url} answered with its bot check page (\"One moment, please\"), not the programme")
                text += compact_text(html_to_text(html)) + "\n"
                imgs += [i for i in page_images(html, url) if i["src"] not in {x["src"] for x in imgs}]
            text, imgs = text[:MAX_TEXT], imgs[:MAX_IMAGES]
        except Exception as e:
            print(f"[venues] {v['key']}: {e}")
            continue
        have = [r["title"] for r in db.query("SELECT DISTINCT title FROM shows WHERE venue = ? AND date >= ?", [v["key"], today])]
        for title, url in images_for_titles(have, imgs).items():
            db.query("INSERT INTO show_images (venue, title, url, fetched_at) VALUES (?,?,?,?) ON CONFLICT DO NOTHING", [v["key"], title, url, stamp])
        digest = hashlib.sha1((EXTRACT_VERSION + text + " ".join(i["src"] for i in imgs)).encode()).hexdigest()
        seen = json.loads(db.get_meta(f"venue:{v['key']}") or "{}")
        fresh = seen.get("at") and now - datetime.fromisoformat(seen["at"]) < timedelta(hours=MAX_AGE_HOURS)
        if seen.get("hash") == digest and fresh:
            print(f"[venues] {v['key']}: page unchanged")
            continue
        try:
            ai = extract(v, text, today, imgs)
            rows = rows_from_ai(v, ai, today)
        except summarize.RateLimited as e:
            print(f"[venues] Gemini rate limit ({e}); next run")
            break
        except Exception as e:
            print(f"[venues] {v['key']}: AI failed: {e}")
            continue
        old = db.query("SELECT COUNT(*) AS n FROM shows WHERE venue = ? AND date >= ?", [v["key"], today])
        old_future = (old[0]["n"] if old else 0) or 0
        if keep_old_programme(len(rows), old_future):
            print(f"[venues] {v['key']}: nothing read from a changed page; keeping {old_future} we have, retry next run")
            continue
        db.query("DELETE FROM shows WHERE venue = ?", [v["key"]])
        for r in rows:
            db.query("INSERT INTO shows (venue, title, kind, info, date, time, fetched_at) VALUES (?,?,?,?,?,?,?)",
                     [r["venue"], r["title"], r["kind"], r["info"], r["date"], r["time"], stamp])
        db.query("DELETE FROM show_images WHERE venue = ?", [v["key"]])
        for title, url in images_from_ai(ai, imgs).items():
            db.query("INSERT OR REPLACE INTO show_images (venue, title, url, fetched_at) VALUES (?,?,?,?)", [v["key"], title, url, stamp])
        db.set_meta(f"venue:{v['key']}", json.dumps({"hash": digest, "at": now.isoformat()}))
        print(f"[venues] {v['key']}: {len(rows)} screening(s)/performance(s)")
        total += len(rows)
    return total
