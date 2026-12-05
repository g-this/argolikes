"""Entry point for the scheduled GitHub Action. Each part runs only when it is due."""
import sys
from datetime import datetime, timedelta, timezone

import namedays
import news
import pharmacies
import power
import quakes
import water_tests
import weather
from config import REFRESH_MINUTES
from d1 import D1

PARTS = {"quakes": quakes.run, "weather": weather.run, "namedays": namedays.run,
         "pharmacies": pharmacies.run, "power": power.run, "water_tests": water_tests.run,
         "news": news.run}


def due(db: D1, part: str, force: bool) -> bool:
    if force:
        return True
    last = db.get_meta(f"last_run_{part}")
    if not last:
        return True
    elapsed = datetime.now(timezone.utc) - datetime.fromisoformat(last)
    return elapsed >= timedelta(minutes=REFRESH_MINUTES[part]) - timedelta(minutes=2)


def main() -> int:
    force = "--force" in sys.argv
    only = [a for a in sys.argv[1:] if a in PARTS] or list(PARTS)
    db = D1()
    failed = []
    for part in only:
        if not due(db, part, force):
            print(f"[{part}] not due yet")
            continue
        try:
            PARTS[part](db)
            db.set_meta(f"last_run_{part}", datetime.now(timezone.utc).isoformat())
        except Exception as e:
            # One source being down (e.g. a 502) must not mark the whole run failed;
            # it shows as a warning on the run page and is retried next run.
            print(f"::warning title={part} failed::{e}")
            print(f"[{part}] FAILED: {e}")
            failed.append(part)
    ran = [p for p in only if p not in failed]
    return 1 if failed and not ran else 0  # fail only if nothing worked (e.g. D1 unreachable)


if __name__ == "__main__":
    sys.exit(main())
