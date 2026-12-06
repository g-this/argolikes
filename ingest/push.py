"""Push notifications for new "Έκτακτο" stories (Web Push with VAPID, empty payload).

The push carries no data, so nothing has to be encrypted: the browser's service worker (public/sw.js)
fetches /api/alert/latest and shows that. Needs the GitHub secret VAPID_PRIVATE_KEY (from
dev/vapid-keys.mjs); without it this part does nothing.
"""
import base64
import json
import os
import time
from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit

import requests

from config import ALERT_CATEGORY

SENT_KEY = "push_sent_ids"
WINDOW_HOURS = 6        # only stories published in the last hours trigger a push
CONTACT = "mailto:contact@argolikes.gr"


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


def run(db) -> int:
    private = os.environ.get("VAPID_PRIVATE_KEY")
    if not private:
        print("[push] VAPID_PRIVATE_KEY not set; push notifications off")
        return 0
    since = (datetime.now(timezone.utc) - timedelta(hours=WINDOW_HOURS)).strftime("%Y-%m-%dT%H:%M:%SZ")
    alerts = db.query("SELECT id, title FROM articles WHERE status = 'published' AND category = ? AND published_at >= ? "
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
    subs = [r["endpoint"] for r in db.query("SELECT endpoint FROM push_subs")]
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
    db.set_meta(SENT_KEY, json.dumps(([a["id"] for a in new] + sent)[:200]))
    print(f"[push] {len(new)} new alert(s): '{new[0]['title']}' -> sent {ok}/{len(subs)}, removed {gone} expired")
    return ok
