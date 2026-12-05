"""Minimal Cloudflare D1 client over the REST API (used from GitHub Actions)."""
import os

import requests

API = "https://api.cloudflare.com/client/v4/accounts/{acc}/d1/database/{db}/query"


class D1:
    def __init__(self):
        self.url = API.format(acc=os.environ["CF_ACCOUNT_ID"], db=os.environ["CF_D1_DATABASE_ID"])
        self.session = requests.Session()
        self.session.headers["Authorization"] = f"Bearer {os.environ['CF_API_TOKEN']}"

    def query(self, sql: str, params: list | None = None) -> list[dict]:
        r = self.session.post(self.url, json={"sql": sql, "params": params or []}, timeout=30)
        data = r.json()
        if not r.ok or not data.get("success"):
            raise RuntimeError(f"D1 error {r.status_code}: {data.get('errors')}")
        return data["result"][0].get("results", [])

    # --- helpers -------------------------------------------------------
    def get_meta(self, key: str) -> str | None:
        rows = self.query("SELECT value FROM meta WHERE key = ?", [key])
        return rows[0]["value"] if rows else None

    def set_meta(self, key: str, value: str) -> None:
        self.query(
            "INSERT INTO meta(key, value) VALUES(?, ?) "
            "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            [key, value],
        )

    def existing_ids(self, ids: list[str]) -> set[str]:
        """Which of these article ids are already stored (published or skipped)."""
        found: set[str] = set()
        for i in range(0, len(ids), 90):  # D1 allows max 100 bound params
            chunk = ids[i : i + 90]
            marks = ",".join("?" * len(chunk))
            rows = self.query(f"SELECT id FROM articles WHERE id IN ({marks})", chunk)
            found.update(r["id"] for r in rows)
        return found
