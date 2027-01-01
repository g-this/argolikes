"""News pipeline: feeds -> new items -> AI summary -> copy check -> D1."""
import re
from datetime import datetime, timedelta, timezone

import requests

import originality
from config import MAX_NEW_ARTICLES_PER_RUN, SOURCES, _norm, find_locality, mentions_argolida
from feeds import fetch_article_text, fetch_feed
from summarize import ARGOLIDA_WIDE, MODEL, RateLimited, summarize

MAX_AGE_DAYS = 3
MIN_TEXT_CHARS = 150
DUPLICATE_WINDOW_HOURS = 48

INSERT = """INSERT OR IGNORE INTO articles
(id, url, source, source_name, published_at, fetched_at, status, skip_reason,
 title, summary, category, municipality, place, event_date, ai_model)
VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)"""


SKIP_KINDS = ("advertisement", "other", "opinion", "obituary")
# Cheap checks on the headline before any AI request.
OPINION_RE = re.compile(r"^\s*(άρθρο (του|της)|γράφει (ο|η)|άποψη|σχόλιο|ευχές|μήνυμα (του|της)|συνέντευξη)", re.I)
# Council/committee meeting notices and agendas from the municipalities: no news value on their own.
BOARD_RE = re.compile(r"(πρόσκληση (για |σε )?(τακτική |έκτακτη |ειδική )?συνεδρίαση|πίνακας συζητηθέντων|ημερήσια διάταξη)", re.I)
# Death notices, and news that is only about a death (found dead, suicide): never published.
OBITUARY_RE = re.compile(r"(απεβίωσε|κηδεία|κηδεύεται|έφυγε από τη ζωή|πένθος|συλλυπητήρια|σαράντα ημέρες|μνημόσυνο|εξόδιος"
                         r"|βρέθηκε νεκρ|βρέθηκαν νεκρ|εντοπίστηκε νεκρ|αυτοκτον|αυτοχειρ)", re.I)


def skip_without_ai(title: str) -> str | None:
    if OPINION_RE.search(title or ""):
        return "prefilter_opinion"
    if OBITUARY_RE.search(title or ""):
        return "prefilter_obituary"
    if BOARD_RE.search(title or ""):
        return "prefilter_board"
    return None


DEEP_FETCH_HOURS = 6  # how often sources with backfill_days are read in full


def source_cutoff(src: dict, now: datetime) -> str:
    """Oldest publication time still taken from a source: official announcements (applications,
    vouchers, hirings) stay valid for weeks, so they keep backfill_days; news sites keep MAX_AGE_DAYS."""
    days = src.get("backfill_days") or MAX_AGE_DAYS
    return (now - timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")


PAUSE_KEY = f"gemini_pause_until:{MODEL}"  # per model: switching GEMINI_MODEL resumes at once


def next_quota_reset(now: datetime) -> str:
    """Gemini daily quotas reset at midnight Pacific time; returned as UTC ISO."""
    from zoneinfo import ZoneInfo
    pt = now.astimezone(ZoneInfo("America/Los_Angeles"))
    reset = (pt + timedelta(days=1)).replace(hour=0, minute=5, second=0, microsecond=0)
    return reset.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def save_calendar(db, article_id: str, date: str, title: str):
    """Announced dates for the year calendar (elections, school closures...), when the AI found one."""
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", date or "") and (title or "").strip():
        db.query("INSERT OR REPLACE INTO calendar_items (article_id, date, title) VALUES (?, ?, ?)",
                 [article_id, date, title.strip()[:80]])


def save_payment(db, article_id: str, pay_date: str):
    """Pensions & benefits: the day the money is paid, when the AI found one (YYYY-MM-DD)."""
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", pay_date or ""):
        db.query("INSERT OR REPLACE INTO payments (article_id, pay_date) VALUES (?, ?)", [article_id, pay_date])


def save_deadline(db, article_id: str, deadline: str, kind: str = ""):
    """Benefits & applications: the last day to apply, when the AI found one (YYYY-MM-DD).
    An event's date (a race, a festival) is not a deadline."""
    if kind != "event" and re.fullmatch(r"\d{4}-\d{2}-\d{2}", deadline or ""):
        db.query("INSERT OR REPLACE INTO deadlines (article_id, deadline) VALUES (?, ?)", [article_id, deadline])


def _store(db, src: dict, item: dict, status: str, reason: str | None = None, ai: dict | None = None):
    ai = ai or {}
    db.query(INSERT, [
        item["id"], item["url"], src["key"], item.get("source_name") or src["name"], item["published_at"], _now(),
        status, reason,
        ai.get("title"), ai.get("summary"), ai.get("category"), ai.get("municipality"),
        ai.get("place") or None, ai.get("event_date") or None, MODEL if ai else None,
    ])


STOPWORDS = {"στην", "στον", "στις", "στους", "στα", "απο", "για", "και", "μετα", "προς", "οπου", "την",
             "του", "των", "τον", "της", "τις", "τους", "που", "ενα", "ενας", "μια", "μια", "οπως", "ειναι",
             "σημερα", "αυριο", "μεχρι", "κατα", "λογω"}
STOPWORDS = {_norm(w) for w in STOPWORDS}  # _norm turns final ς into σ


def _stems(title: str) -> set[str]:
    """4-letter stems of the meaningful words ('Αγίου Νικολάου' and 'Άγιο Νικόλαο' -> αγιο, νικο)."""
    words = re.findall(r"\w+", _norm(title))
    return {w[:4] for w in words if len(w) >= 4 and w not in STOPWORDS}


def similar_title(a: str, b: str) -> bool:
    """Same story worded differently: at least 3 shared stems, covering 75% of the shorter title,
    and not two different towns (a feast in Κρανίδι and one in Ναύπλιο are two stories)."""
    pa, pb = find_locality(a), find_locality(b)
    if pa and pb and pa != pb:
        return False
    sa, sb = _stems(a), _stems(b)
    shared = len(sa & sb)
    return shared >= 3 and shared >= 0.75 * min(len(sa), len(sb))


def duplicate_id(ai: dict, recent: list[dict]) -> str | None:
    """Article id this repeats: the AI's duplicate_of (1-based into `recent`), else a near-identical title."""
    n = ai.get("duplicate_of") or 0
    if isinstance(n, int) and 1 <= n <= len(recent):
        return recent[n - 1]["id"]
    return next((r["id"] for r in recent if similar_title(ai.get("title", ""), r["title"])), None)


def _outage_pointer(src: dict) -> dict:
    return {
        "title": f"Ανακοίνωση {src['name']} για διακοπή νερού",
        "summary": f"Η {src['name']} ανακοίνωσε διακοπή υδροδότησης. Οι περιοχές και οι ώρες "
                   "αναφέρονται στην επίσημη ανακοίνωση.",
        "category": "Διακοπές", "municipality": src["municipality"], "place": "", "event_date": "",
    }


def run(db) -> dict:
    now = datetime.now(timezone.utc)
    last_deep = db.get_meta("news_deep_fetch_at")
    deep = not last_deep or now - datetime.fromisoformat(last_deep) > timedelta(hours=DEEP_FETCH_HOURS)
    candidates = []  # (source, item)
    for src in SOURCES:
        try:
            items = fetch_feed(src, deep=deep)
        except Exception as e:  # one broken source must not stop the others
            print(f"[news] {src['key']}: feed failed: {e}")
            continue
        cutoff = source_cutoff(src, now)
        candidates += [(src, it) for it in items if it["published_at"] >= cutoff]
        print(f"[news] {src['key']}: {len(items)} items in feed")

    known = db.existing_ids([it["id"] for _, it in candidates])
    new = [(s, it) for s, it in candidates if it["id"] not in known]
    new.sort(key=lambda p: p[1]["published_at"], reverse=True)
    new.sort(key=lambda p: bool(p[0].get("low_priority")))  # stable: local sources first, newest first

    # Free check before any AI request: articles that never mention Argolida are skipped.
    relevant = []
    for src, item in new:
        if reason := skip_without_ai(item["title"]):
            _store(db, src, item, "skipped", reason)
            continue
        if src.get("municipality") or src.get("national") or mentions_argolida(f"{item['title']} {item['text']} {' '.join(item['categories'])}"):
            relevant.append((src, item))
        else:
            _store(db, src, item, "skipped", "prefilter_not_argolida")
    print(f"[news] {len(new) - len(relevant)} skipped without AI (no Argolida place mentioned)")
    new = relevant
    print(f"[news] {len(new)} new, processing up to {MAX_NEW_ARTICLES_PER_RUN} with {MODEL}")
    if deep:
        # Keep reading in full every run until the backlog of older official posts is through.
        if len(new) <= MAX_NEW_ARTICLES_PER_RUN:
            db.set_meta("news_deep_fetch_at", now.isoformat())
        print(f"[news] full read of official sources ({len(new)} waiting)")

    # Stories already on the site, so the AI can spot the same story from another outlet.
    since = (datetime.now(timezone.utc) - timedelta(hours=DUPLICATE_WINDOW_HOURS)).strftime("%Y-%m-%dT%H:%M:%SZ")
    # Upcoming events count too, even if they were announced days ago (feasts get announced repeatedly).
    recent = db.query("SELECT id, title FROM articles WHERE status = 'published' AND "
                      "(published_at >= ? OR event_date >= date('now')) "
                      "ORDER BY published_at DESC LIMIT 60", [since])

    paused = db.get_meta(PAUSE_KEY)
    paused = paused if paused and paused > _now() else None
    if paused:
        print(f"[news] Gemini daily quota used up; AI paused until {paused} UTC")

    stats = {"published": 0, "skipped": 0}
    outages = 0  # consecutive Gemini timeouts / 5xx
    for src, item in new[:MAX_NEW_ARTICLES_PER_RUN]:
        if paused and not src.get("outage_feed_category"):
            continue  # needs AI; wait for the quota reset (utility notices may still be image-only pointers)
        text = item["text"]
        if src.get("allow_short_text"):
            text = f"{item['title']}. {text}"  # headline + snippet is all we get
        elif not src["full_text_in_feed"] or len(text) < MIN_TEXT_CHARS:
            try:
                text = fetch_article_text(item["url"])
            except Exception as e:
                print(f"[news] page fetch failed {item['url']}: {e}")
                continue  # retry next run
        if len(text) < MIN_TEXT_CHARS and not src.get("allow_short_text"):
            if src.get("outage_feed_category") in item["categories"]:
                # Utility outage notice posted as an image/PDF: publish a plain pointer to it.
                _store(db, src, item, "published", ai=_outage_pointer(src))
                stats["published"] += 1
            else:
                _store(db, src, item, "skipped", "too_short")
                stats["skipped"] += 1
            continue

        if paused:
            continue
        try:
            titles = [r["title"] for r in recent]
            ai = summarize(item["title"], text, recent=titles)
            problem = originality.check(ai["title"], ai["summary"], item["title"], text)
            if problem:
                print(f"[news] copy check failed, retrying: {problem}")
                ai = summarize(item["title"], text, feedback=problem, recent=titles)
                problem = originality.check(ai["title"], ai["summary"], item["title"], text)
        except RateLimited as e:
            print(f"[news] Gemini rate limit reached ({e}); continuing next run")
            if e.daily:
                paused = next_quota_reset(datetime.now(timezone.utc))
                db.set_meta(PAUSE_KEY, paused)
                stats["quota_exhausted"] = True  # run.py turns this into an alert email
                print(f"[news] daily quota: AI paused until {paused} UTC")
            break
        except Exception as e:
            print(f"[news] AI failed for {item['url']}: {e}")
            transient = isinstance(e, (requests.Timeout, requests.ConnectionError)) or (
                isinstance(e, requests.HTTPError) and e.response is not None and e.response.status_code >= 500)
            outages = outages + 1 if transient else 0
            if outages >= 2:
                print("[news] Gemini is not responding; stopping this run, retrying next run")
                break
            continue  # retry next run
        outages = 0

        if problem:
            _store(db, src, item, "skipped", f"copy_check: {problem}", ai=ai)
            continue
        if ai.get("kind") not in SKIP_KINDS:
            save_calendar(db, item["id"], ai.get("calendar_date", ""), ai.get("calendar_title", ""))
        if src.get("calendar_only"):
            _store(db, src, item, "skipped", "calendar_only", ai=ai)  # only feeds the year calendar
        elif not ai["is_argolida"] and not src.get("national"):
            _store(db, src, item, "skipped", "not_argolida", ai=ai)
        elif ai["kind"] in SKIP_KINDS:
            _store(db, src, item, "skipped", f"kind_{ai['kind']}", ai=ai)
        elif src.get("only_categories") and ai["category"] not in src["only_categories"]:
            _store(db, src, item, "skipped", f"category_{ai['category']}", ai=ai)
        elif dup := duplicate_id(ai, recent):
            print(f"[news] duplicate of {dup}: {ai['title']}")
            _store(db, src, item, "skipped", f"duplicate_of:{dup}", ai=ai)
        else:
            if ai["kind"] == "event":
                ai["category"] = "Εκδηλώσεις"
            else:
                ai["event_date"] = ""
            if src.get("national"):
                ai["municipality"], ai["place"] = ARGOLIDA_WIDE, ""
            _store(db, src, item, "published", ai=ai)
            save_deadline(db, item["id"], ai.get("deadline", ""), ai.get("kind", ""))
            save_payment(db, item["id"], ai.get("pay_date", ""))
            recent.append({"id": item["id"], "title": ai["title"]})  # later items in this run see it too
            stats["published"] += 1
            continue
        stats["skipped"] += 1

    print(f"[news] done: {stats}")
    return stats
