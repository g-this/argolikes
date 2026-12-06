"""News pipeline: feeds -> new items -> AI summary -> copy check -> D1."""
from datetime import datetime, timedelta, timezone

import originality
from config import MAX_NEW_ARTICLES_PER_RUN, SOURCES, mentions_argolida
from feeds import fetch_article_text, fetch_feed
from summarize import MODEL, RateLimited, summarize

MAX_AGE_DAYS = 3
MIN_TEXT_CHARS = 150
DUPLICATE_WINDOW_HOURS = 48

INSERT = """INSERT OR IGNORE INTO articles
(id, url, source, source_name, published_at, fetched_at, status, skip_reason,
 title, summary, category, municipality, place, event_date, ai_model)
VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)"""


def _now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _store(db, src: dict, item: dict, status: str, reason: str | None = None, ai: dict | None = None):
    ai = ai or {}
    db.query(INSERT, [
        item["id"], item["url"], src["key"], item.get("source_name") or src["name"], item["published_at"], _now(),
        status, reason,
        ai.get("title"), ai.get("summary"), ai.get("category"), ai.get("municipality"),
        ai.get("place") or None, ai.get("event_date") or None, MODEL if ai else None,
    ])


def duplicate_id(ai: dict, recent: list[dict]) -> str | None:
    """Article id the AI says this repeats (duplicate_of is 1-based into `recent`), else None."""
    n = ai.get("duplicate_of") or 0
    return recent[n - 1]["id"] if isinstance(n, int) and 1 <= n <= len(recent) else None


def _outage_pointer(src: dict) -> dict:
    return {
        "title": f"Ανακοίνωση {src['name']} για διακοπή νερού",
        "summary": f"Η {src['name']} ανακοίνωσε διακοπή υδροδότησης. Οι περιοχές και οι ώρες "
                   "αναφέρονται στην επίσημη ανακοίνωση.",
        "category": "Διακοπές", "municipality": src["municipality"], "place": "", "event_date": "",
    }


def run(db) -> dict:
    cutoff = (datetime.now(timezone.utc) - timedelta(days=MAX_AGE_DAYS)).strftime("%Y-%m-%dT%H:%M:%SZ")
    candidates = []  # (source, item)
    for src in SOURCES:
        try:
            items = fetch_feed(src)
        except Exception as e:  # one broken source must not stop the others
            print(f"[news] {src['key']}: feed failed: {e}")
            continue
        candidates += [(src, it) for it in items if it["published_at"] >= cutoff]
        print(f"[news] {src['key']}: {len(items)} items in feed")

    known = db.existing_ids([it["id"] for _, it in candidates])
    new = [(s, it) for s, it in candidates if it["id"] not in known]
    new.sort(key=lambda p: p[1]["published_at"], reverse=True)
    new.sort(key=lambda p: bool(p[0].get("low_priority")))  # stable: local sources first, newest first

    # Free check before any AI request: articles that never mention Argolida are skipped.
    relevant = []
    for src, item in new:
        if src.get("municipality") or mentions_argolida(f"{item['title']} {item['text']} {' '.join(item['categories'])}"):
            relevant.append((src, item))
        else:
            _store(db, src, item, "skipped", "prefilter_not_argolida")
    print(f"[news] {len(new) - len(relevant)} skipped without AI (no Argolida place mentioned)")
    new = relevant
    print(f"[news] {len(new)} new, processing up to {MAX_NEW_ARTICLES_PER_RUN}")

    # Stories already on the site, so the AI can spot the same story from another outlet.
    since = (datetime.now(timezone.utc) - timedelta(hours=DUPLICATE_WINDOW_HOURS)).strftime("%Y-%m-%dT%H:%M:%SZ")
    recent = db.query("SELECT id, title FROM articles WHERE status = 'published' AND published_at >= ? "
                      "ORDER BY published_at DESC LIMIT 40", [since])

    stats = {"published": 0, "skipped": 0}
    for src, item in new[:MAX_NEW_ARTICLES_PER_RUN]:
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

        try:
            titles = [r["title"] for r in recent]
            ai = summarize(item["title"], text, recent=titles)
            problem = originality.check(ai["title"], ai["summary"], item["title"], text)
            if problem:
                print(f"[news] copy check failed, retrying: {problem}")
                ai = summarize(item["title"], text, feedback=problem, recent=titles)
                problem = originality.check(ai["title"], ai["summary"], item["title"], text)
        except RateLimited:
            print("[news] Gemini rate limit reached; continuing next run")
            break
        except Exception as e:
            print(f"[news] AI failed for {item['url']}: {e}")
            continue  # retry next run

        if problem:
            _store(db, src, item, "skipped", f"copy_check: {problem}", ai=ai)
        elif not ai["is_argolida"]:
            _store(db, src, item, "skipped", "not_argolida", ai=ai)
        elif ai["kind"] in ("advertisement", "other"):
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
            if ai["kind"] == "obituary":
                ai["category"] = "Πένθη"
            _store(db, src, item, "published", ai=ai)
            recent.append({"id": item["id"], "title": ai["title"]})  # later items in this run see it too
            stats["published"] += 1
            continue
        stats["skipped"] += 1

    print(f"[news] done: {stats}")
    return stats
