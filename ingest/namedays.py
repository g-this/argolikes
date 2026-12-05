"""Today's namedays from the eortologio.gr RSS feed (credited on the site)."""
import xml.etree.ElementTree as ET
from datetime import datetime
from zoneinfo import ZoneInfo

from config import NAMEDAY_FEED
from feeds import http_get


def parse(xml_bytes: bytes) -> str:
    """Item title looks like '►►γιορτάζουν σήμερα Σαβ 05 Δεκ 2026: Διογένης, Σάββας, ...'."""
    title = ET.fromstring(xml_bytes).findtext("channel/item/title") or ""
    names = title.split(":", 1)[1].strip() if ":" in title else ""
    return names


def run(db) -> str:
    today = datetime.now(ZoneInfo("Europe/Athens")).date().isoformat()
    names = parse(http_get(NAMEDAY_FEED).content)
    db.set_meta(f"nameday:{today}", names)  # empty string = no well-known nameday
    print(f"[namedays] {today}: {names or '-'}")
    return names
