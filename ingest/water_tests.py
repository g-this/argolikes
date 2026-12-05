"""Latest drinking-water analyses published by the water utilities (we link to them)."""
import xml.etree.ElementTree as ET
from datetime import timezone
from email.utils import parsedate_to_datetime

from config import WATER_TEST_FEEDS
from feeds import article_id, http_get


def parse(xml_bytes: bytes, category_contains: str | None = None) -> list[dict]:
    items = []
    for it in ET.fromstring(xml_bytes).iter("item"):
        cats = [c.text or "" for c in it.findall("category")]
        if category_contains and not any(category_contains in c.upper() for c in cats):
            continue
        url, title, pub = it.findtext("link"), it.findtext("title"), it.findtext("pubDate")
        if not (url and title and pub):
            continue
        published = parsedate_to_datetime(pub).astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        items.append({"id": article_id(url), "url": url.strip(), "title": title.strip(), "published_at": published})
    return items


def run(db) -> int:
    stored = 0
    for f in WATER_TEST_FEEDS:
        try:
            items = parse(http_get(f["feed"]).content, f.get("category_contains"))
        except Exception as e:
            print(f"[water_tests] {f['provider']}: {e}")
            continue
        for it in items:
            db.query(
                "INSERT OR IGNORE INTO water_tests (id, provider, municipality, title, url, published_at) "
                "VALUES (?,?,?,?,?,?)",
                [it["id"], f["provider"], f["municipality"], it["title"], it["url"], it["published_at"]],
            )
            stored += 1
    print(f"[water_tests] {stored} item(s) seen")
    return stored
