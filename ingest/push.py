"""Push notifications (Web Push with VAPID, empty payload), per topic the reader chose.

Topics: ektakta (each new "Έκτακτο" story, right away) and four daily ones: kairos and diakopes in the
morning, ekdiloseis late morning, nea in the evening. A browser with no row in push_topics gets ektakta only.

The push carries no data, so nothing has to be encrypted: each message is stored in push_msgs and the
browser's service worker (public/sw.js) asks /api/push/latest for the newest one for its topics.
Needs the GitHub secret VAPID_PRIVATE_KEY (from dev/vapid-keys.mjs); without it this part does nothing.
"""
import base64
import json
import os
import time
from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit

import requests

from zoneinfo import ZoneInfo

from config import ALERT_CATEGORY, OUTAGE_CATEGORY, QUIET_CATEGORIES

SENT_KEY = "push_sent_ids"
WINDOW_HOURS = 6        # only stories published in the last hours trigger a push
CONTACT = "mailto:contact@argolikes.gr"
ATHENS = ZoneInfo("Europe/Athens")
# topic -> (from, until) local time; sent once a day, on the first run inside the window
DAILY = {"kairos": ("07:30", "10:30"), "diakopes": ("07:30", "10:30"), "ekdiloseis": ("10:00", "13:00"),
         "epidomata": ("12:00", "15:00"), "nea": ("19:00", "22:00")}
BENEFITS_CATEGORY = "Επιδόματα & Προθεσμίες"
WMO = [(0, "Αίθριος"), (2, "Λίγα σύννεφα"), (3, "Συννεφιά"), (48, "Ομίχλη"), (57, "Ψιχάλες"), (67, "Βροχή"),
       (77, "Χιόνι"), (82, "Μπόρες"), (86, "Χιονόπτωση"), (99, "Καταιγίδα")]


def _b64u(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def _b64u_decode(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def _keys(private_b64: str):
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.hazmat.primitives import serialization
    key = ec.derive_private_key(int.from_bytes(_b64u_decode(private_b64), "big"), ec.SECP256R1())
    public = key.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
    return key, _b64u(public)


def vapid_header(endpoint: str, private_b64: str, now: int | None = None) -> str:
    """Authorization header value: 'vapid t=<ES256 JWT>, k=<public key>'."""
    from cryptography.hazmat.primitives import hashes
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature
    key, public = _keys(private_b64)
    parts = urlsplit(endpoint)
    claims = {"aud": f"{parts.scheme}://{parts.netloc}", "exp": int(now or time.time()) + 12 * 3600, "sub": CONTACT}
    signing_input = (_b64u(json.dumps({"typ": "JWT", "alg": "ES256"}, separators=(",", ":")).encode()) + "." +
                     _b64u(json.dumps(claims, separators=(",", ":")).encode()))
    r, s = decode_dss_signature(key.sign(signing_input.encode(), ec.ECDSA(hashes.SHA256())))
    jwt = signing_input + "." + _b64u(r.to_bytes(32, "big") + s.to_bytes(32, "big"))
    return f"vapid t={jwt}, k={public}"


def send(endpoint: str, private_b64: str) -> int:
    r = requests.post(endpoint, data=b"", timeout=15, headers={
        "Authorization": vapid_header(endpoint, private_b64), "TTL": "21600", "Urgency": "high"})
    return r.status_code


def weather_label(code) -> str:
    return next((label for top, label in WMO if code is not None and code <= top), "")


def _short(text: str, n: int = 140) -> str:
    text = " ".join((text or "").split())
    return text if len(text) <= n else text[: n - 1].rsplit(" ", 1)[0] + "…"


def subscribers(db, topic: str) -> list[str]:
    return [r["endpoint"] for r in db.query(
        "SELECT s.endpoint FROM push_subs s LEFT JOIN push_topics t ON t.endpoint = s.endpoint "
        "WHERE ',' || COALESCE(t.topics, 'ektakta') || ',' LIKE ?", [f"%,{topic},%"])]


def deliver(db, private: str, topic: str, title: str, body: str, url: str) -> tuple[int, int, int]:
    """Store the message for the service worker, then wake every browser subscribed to the topic."""
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    db.query("INSERT INTO push_msgs (topic, title, body, url, created_at) VALUES (?, ?, ?, ?, ?)",
             [topic, title, _short(body), url, now])
    subs = subscribers(db, topic)
    ok = gone = 0
    for endpoint in subs:
        try:
            status = send(endpoint, private)
        except requests.RequestException as e:
            print(f"[push] send failed: {e}")
            continue
        if status in (404, 410):  # browser unsubscribed or expired
            db.query("DELETE FROM push_subs WHERE endpoint = ?", [endpoint])
            gone += 1
        elif status < 300:
            ok += 1
        else:
            print(f"[push] {urlsplit(endpoint).netloc} answered {status}")
    return ok, len(subs), gone


def daily_message(db, topic: str, today: str):
    """(title, body, url) for a daily topic, or None when there is nothing worth a notification."""
    if topic == "kairos":
        rows = db.query("/*weather*/ SELECT place, temp_max, temp_min, code FROM weather WHERE place IN ('Άργος', 'Ναύπλιο', 'Κρανίδι')")
        order = ["Άργος", "Ναύπλιο", "Κρανίδι"]
        rows = sorted((r for r in rows if r.get("temp_max") is not None), key=lambda r: order.index(r["place"]))
        if not rows:
            return None
        body = " · ".join(f"{r['place']} {round(r['temp_max'])}°/{round(r['temp_min'])}° {weather_label(r['code'])}".rstrip()
                          for r in rows)
        return "Καιρός σήμερα", body, "/kairos"
    if topic == "diakopes":
        rows = db.query("/*outages*/ SELECT muni_label AS label FROM power_outages WHERE substr(start_iso, 1, 10) <= ? "
                        "AND substr(end_iso, 1, 10) >= ? UNION ALL SELECT COALESCE(place, 'Αργολίδα') AS label FROM articles "
                        "WHERE status = 'published' AND category = ? AND substr(published_at, 1, 10) = ?",
                        [today, today, OUTAGE_CATEGORY, today])
        if not rows:
            return None
        places = list(dict.fromkeys(r["label"] for r in rows))
        return f"Σήμερα: {len(rows)} διακοπές νερού ή ρεύματος", " · ".join(places), "/diakopes"
    if topic == "ekdiloseis":
        # Paid featured events first (see featured_events).
        events = [r["title"] for r in db.query("/*events*/ SELECT a.title FROM articles a LEFT JOIN featured_events f "
                                               "ON f.article_id = a.id AND f.until >= ? WHERE a.status = 'published' "
                                               "AND a.event_date = ? ORDER BY f.article_id IS NULL, a.published_at", [today, today])]
        shows = list(dict.fromkeys(r["title"] for r in db.query("/*shows*/ SELECT title FROM shows WHERE date = ? ORDER BY time", [today])))
        if not events and not shows:
            return None
        parts = []
        if events:
            parts.append(f"{len(events)} εκδήλωση" if len(events) == 1 else f"{len(events)} εκδηλώσεις")
        if shows:
            parts.append(f"{len(shows)} σε σινεμά/θέατρο")
        return f"Σήμερα: {', '.join(parts)}", " · ".join((events + shows)[:3]), "/ekdiloseis"
    if topic == "epidomata":
        since = (datetime.fromisoformat(today).replace(tzinfo=ATHENS) - timedelta(days=1)).astimezone(timezone.utc)
        rows = db.query("/*benefits*/ SELECT a.title, d.deadline FROM articles a LEFT JOIN deadlines d ON d.article_id = a.id "
                        "WHERE a.status = 'published' AND a.category = ? AND a.fetched_at >= ? ORDER BY a.published_at DESC",
                        [BENEFITS_CATEGORY, since.strftime("%Y-%m-%dT%H:%M:%SZ")])
        if not rows:
            return None
        def line(r):
            d = r.get("deadline")
            return f"{r['title']} (έως {int(d[8:10])}/{int(d[5:7])})" if d else r["title"]
        return f"Επιδόματα & προθεσμίες: {len(rows)} νέ{'ο' if len(rows) == 1 else 'α'}", " · ".join(line(r) for r in rows[:2]), "/epidomata"
    if topic == "nea":
        hidden = [ALERT_CATEGORY, OUTAGE_CATEGORY, *QUIET_CATEGORIES]
        start = datetime.fromisoformat(today).replace(tzinfo=ATHENS).astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        rows = db.query(f"/*news*/ SELECT title FROM articles WHERE status = 'published' AND published_at >= ? "
                        f"AND category NOT IN ({','.join('?' * len(hidden))}) ORDER BY published_at DESC", [start, *hidden])
        if len(rows) < 3:
            return None
        return f"Η μέρα στην Αργολίδα: {len(rows)} ειδήσεις", " · ".join(r["title"] for r in rows[:3]), "/nea"
    return None


def daily(db, private: str, now_local: datetime | None = None) -> int:
    """Send each daily topic once a day, on the first run inside its time window."""
    now_local = now_local or datetime.now(ATHENS)
    today, hhmm = now_local.date().isoformat(), now_local.strftime("%H:%M")
    delivered = 0
    for topic, (start, end) in DAILY.items():
        key = f"push_daily:{topic}"
        if not (start <= hhmm < end) or db.get_meta(key) == today:
            continue
        db.set_meta(key, today)  # mark first: a failed send must not repeat all day
        msg = daily_message(db, topic, today)
        if not msg:
            continue
        ok, total, gone = deliver(db, private, topic, *msg)
        delivered += ok
        print(f"[push] {topic}: '{msg[0]}' -> sent {ok}/{total}, removed {gone} expired")
    return delivered


def run(db) -> int:
    private = os.environ.get("VAPID_PRIVATE_KEY")
    if not private:
        print("[push] VAPID_PRIVATE_KEY not set; push notifications off")
        return 0
    old = (datetime.now(timezone.utc) - timedelta(days=2)).strftime("%Y-%m-%dT%H:%M:%SZ")
    db.query("DELETE FROM push_msgs WHERE created_at < ?", [old])
    return alerts(db, private) + daily(db, private)


def alerts(db, private: str) -> int:
    since = (datetime.now(timezone.utc) - timedelta(hours=WINDOW_HOURS)).strftime("%Y-%m-%dT%H:%M:%SZ")
    alerts = db.query("SELECT id, title, summary FROM articles WHERE status = 'published' AND category = ? AND published_at >= ? "
                      "ORDER BY published_at DESC", [ALERT_CATEGORY, since])
    stored = db.get_meta(SENT_KEY)
    sent = json.loads(stored) if stored else []
    new = [a for a in alerts if a["id"] not in sent]
    if stored is None:  # first run: don't notify about alerts that existed before push was switched on
        db.set_meta(SENT_KEY, json.dumps([a["id"] for a in alerts]))
        print(f"[push] initialised with {len(alerts)} existing alert(s)")
        return 0
    if not new:
        return 0
    a = new[0]
    ok, total, gone = deliver(db, private, "ektakta", f"Έκτακτο: {a['title']}", a.get("summary") or "", f"/a/{a['id']}")
    db.set_meta(SENT_KEY, json.dumps(([x["id"] for x in new] + sent)[:200]))
    print(f"[push] {len(new)} new alert(s): '{a['title']}' -> sent {ok}/{total}, removed {gone} expired")
    return ok
