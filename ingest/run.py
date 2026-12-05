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
            print(f"[{part}] FAILED: {e}")
            failed.append(part)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
