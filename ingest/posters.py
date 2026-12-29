"""Film posters from TMDB for the cinema programme (shows of kind 'film').

Needs the TMDB_API_KEY secret (a free v3 API key from themoviedb.org); without it this part does nothing.
Only TMDB's poster path is stored; the site loads the picture from image.tmdb.org and credits TMDB, as its
terms require. A title with no match is tried again after a week.
"""
import os
import re
import unicodedata
from datetime import date, datetime, timedelta, timezone

import requests

from config import HTTP_TIMEOUT, USER_AGENT

API = "https://api.themoviedb.org/3/search/movie"
RETRY_DAYS = 7


def _plain(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn").lower()


def queries(title: str) -> list[str]:
    t = re.sub(r'[“”"«»]', "", title).strip()
    out = [t, _plain(t)]
    latin = re.findall(r"[A-Za-z][A-Za-z0-9 .'&-]{3,}", t)
    if latin and re.search(r"[\u0370-\u03ff]", t):
        out.append(max(latin, key=len).strip())
    return list(dict.fromkeys(q for q in out if q))


def pick(results: list, year: int):
    """The best result with a poster: released within two years if there is one, else the first."""
    with_poster = [r for r in results if r.get("poster_path")]
    recent = [r for r in with_poster if (r.get("release_date") or "")[:4].isdigit() and int(r["release_date"][:4]) >= year - 2]
    return (recent or with_poster or [None])[0]


CINEMAS = ("cinevalia", "cine-nafplio")  # their children's shows are animated films, so TMDB has them


def wanted_titles(db, today: str) -> list:
    """Films, and children's shows at the cinemas, from today on."""
    marks = ",".join("?" * len(CINEMAS))
    return [r["title"] for r in db.query(f"SELECT DISTINCT title FROM shows WHERE date >= ? AND (kind = 'film' OR (kind = 'kids' AND venue IN ({marks})))",
                                         [today, *CINEMAS])]


def run(db) -> int:
    key = os.environ.get("TMDB_API_KEY", "").strip()
    if not key:
        print("[posters] TMDB_API_KEY not set; skipping")
        return 0
    today = date.today()
    titles = wanted_titles(db, today.isoformat())
    since = (today - timedelta(days=RETRY_DAYS)).isoformat()
    known = {r["title"] for r in db.query("SELECT title FROM posters WHERE poster_path IS NOT NULL OR fetched_at >= ?", [since])}
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    found = 0
    for title in [t for t in titles if t not in known][:30]:
        best = None
        for q in queries(title):
            r = requests.get(API, params={"api_key": key, "query": q, "language": "el-GR", "region": "GR", "include_adult": "false"},
                             headers={"User-Agent": USER_AGENT}, timeout=HTTP_TIMEOUT)
            r.raise_for_status()
            best = pick(r.json().get("results", []), today.year)
            if best:
                break
        db.query("INSERT INTO posters (title, poster_path, tmdb_id, fetched_at) VALUES (?,?,?,?) ON CONFLICT(title) DO UPDATE SET "
                 "poster_path=excluded.poster_path, tmdb_id=excluded.tmdb_id, fetched_at=excluded.fetched_at",
                 [title, best and best["poster_path"], best and best["id"], now])
        found += bool(best)
    print(f"[posters] {found} poster(s) found")
    return found
