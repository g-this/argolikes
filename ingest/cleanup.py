"""Privacy housekeeping, once a day: reader messages, business requests and event submissions are deleted after 12 months,
as the privacy notice on /oroi says."""
from datetime import datetime, timedelta, timezone

KEEP_DAYS = 365


def run(db, now: datetime | None = None) -> int:
    cutoff = ((now or datetime.now(timezone.utc)) - timedelta(days=KEEP_DAYS)).strftime("%Y-%m-%dT%H:%M:%SZ")
    for table in ("tips", "business_leads", "event_submissions"):
        db.query(f"DELETE FROM {table} WHERE created_at < ?", [cutoff])
    print(f"[cleanup] removed form messages older than {cutoff[:10]}")
    return 0
