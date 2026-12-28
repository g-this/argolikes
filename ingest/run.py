"""Entry point for the scheduled GitHub Action. Each part runs only when it is due.

Alerts for the site owner: when something needs attention the run exits with code 1, so GitHub
emails you "Run failed" (Settings -> Notifications -> Actions). This happens once when a part has
failed FAIL_ALERT_AFTER runs in a row (then once a day while it stays broken), when the Gemini
daily quota runs out, and when no article at all has been fetched for 24 hours.
"""
import sys
from datetime import datetime, timedelta, timezone

import beaches
import cleanup
import diavgeia
import photos
import posters
import timetables
import mountains
import fire
import fuel
import geo
import namedays
import news
import pharmacies
import power
import push
import venues
import quakes
import water_tests
import weather
from config import REFRESH_MINUTES
from d1 import D1

PARTS = {"quakes": quakes.run, "beaches": beaches.run, "weather": weather.run, "namedays": namedays.run,
         "pharmacies": pharmacies.run, "power": power.run, "water_tests": water_tests.run,
         "fuel": fuel.run, "venues": venues.run, "timetables": timetables.run, "mountains": mountains.run, "fire": fire.run, "diavgeia": diavgeia.run, "posters": posters.run, "photos": photos.run, "news": news.run, "geo": geo.run, "push": push.run, "cleanup": cleanup.run}
FAIL_ALERT_AFTER = 4          # consecutive failed runs of one part (about an hour for news)
FAIL_ALERT_REPEAT = 96        # then again every 96 failures (about a day at 15-minute runs)
STALE_HOURS = 24


def due(db: D1, part: str, force: bool) -> bool:
    if force:
        return True
    last = db.get_meta(f"last_run_{part}")
    if not last:
        return True
    elapsed = datetime.now(timezone.utc) - datetime.fromisoformat(last)
    return elapsed >= timedelta(minutes=REFRESH_MINUTES[part]) - timedelta(minutes=2)


def failure_alert(count: int) -> bool:
    return count == FAIL_ALERT_AFTER or (count > FAIL_ALERT_AFTER and (count - FAIL_ALERT_AFTER) % FAIL_ALERT_REPEAT == 0)


def stale_alert(db: D1, now: datetime) -> str | None:
    """No article fetched (published or skipped) for STALE_HOURS: the feeds may be silently broken."""
    rows = db.query("SELECT MAX(fetched_at) AS last FROM articles WHERE id NOT LIKE 'emsc-%'")
    last = rows[0]["last"] if rows else None
    if not last or now - datetime.fromisoformat(last.replace("Z", "+00:00")) < timedelta(hours=STALE_HOURS):
        return None
    day = now.strftime("%Y-%m-%d")
    if db.get_meta("alert_stale_day") == day:
        return None  # already alerted today
    db.set_meta("alert_stale_day", day)
    return f"No new articles fetched since {last}. Check the [news] lines of the log."


def main() -> int:
    force = "--force" in sys.argv
    only = [a for a in sys.argv[1:] if a in PARTS] or list(PARTS)
    db = D1()
    failed, alerts = [], []
    for part in only:
        if not due(db, part, force):
            print(f"[{part}] not due yet")
            continue
        try:
            result = PARTS[part](db)
            db.set_meta(f"last_run_{part}", datetime.now(timezone.utc).isoformat())
            db.set_meta(f"fail_count_{part}", "0")
            if isinstance(result, dict) and result.get("quota_exhausted"):
                alerts.append("Gemini daily quota used up: no new AI summaries until it resets "
                              "(about 10:00 Athens time). Consider another GEMINI_MODEL (e.g. gemini-3.1-flash-lite) or billing.")
        except Exception as e:
            # One source being down (e.g. a 502) must not mark the whole run failed;
            # it shows as a warning on the run page and is retried next run.
            print(f"::warning title={part} failed::{e}")
            print(f"[{part}] FAILED: {e}")
            failed.append(part)
            count = int(db.get_meta(f"fail_count_{part}") or 0) + 1
            db.set_meta(f"fail_count_{part}", str(count))
            if failure_alert(count):
                alerts.append(f"'{part}' has failed {count} runs in a row. Last error: {e}")
    try:
        if msg := stale_alert(db, datetime.now(timezone.utc)):
            alerts.append(msg)
    except Exception as e:
        print(f"[alerts] stale check failed: {e}")
    for msg in alerts:
        print(f"::error title=argolikes needs attention::{msg}")
    ran = [p for p in only if p not in failed]
    return 1 if alerts or (failed and not ran) else 0


if __name__ == "__main__":
    sys.exit(main())
