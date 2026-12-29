"""Fetch RSS feeds and article text. Text is used only as AI input, never stored or shown."""
import hashlib
import os
import re
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from urllib.parse import quote, urlparse

import requests
from bs4 import BeautifulSoup

from config import HTTP_TIMEOUT, USER_AGENT

NS = {"content": "http://purl.org/rss/1.0/modules/content/"}
MAX_TEXT_CHARS = 6000


def article_id(url: str) -> str:
    return hashlib.sha1(url.encode("utf-8")).hexdigest()


# Sites that refuse connections from GitHub's servers (they answer only from Greece / not datacenters).
# Their requests go through our own Cloudflare Worker (/api/relay) when RELAY_URL and RELAY_TOKEN are set.
RELAY_HOSTS = {"www.ktelargolida.gr", "ktelargolida.gr",
               "aade.gr", "www.aade.gr", "nafplio.gr", "www.nafplio.gr"}  # these answer 403 to GitHub runners


def route(url: str) -> tuple[str, dict]:
    """(URL to request, extra headers): through the Worker relay for blocked hosts, else direct."""
    relay, token = os.environ.get("RELAY_URL"), os.environ.get("RELAY_TOKEN")
    if relay and token and urlparse(url).hostname in RELAY_HOSTS:
        return f"{relay}?url={quote(url, safe='')}", {"X-Relay-Token": token}
    return url, {}


def http_get(url: str) -> requests.Response:
    url, extra = route(url)
    r = requests.get(url, headers={"User-Agent": USER_AGENT, **extra}, timeout=HTTP_TIMEOUT)
    r.raise_for_status()
    return r


def html_to_text(html: str) -> str:
    soup = BeautifulSoup(html or "", "html.parser")
    for tag in soup(["script", "style", "figure", "figcaption", "iframe"]):
        tag.decompose()
    text = soup.get_text(" ", strip=True)
    return re.sub(r"\s+", " ", text).strip()


def parse_feed(xml_bytes: bytes) -> list[dict]:
    """Parse RSS 2.0 into dicts: url, title, published_at (ISO UTC), categories, text."""
    root = ET.fromstring(xml_bytes)
    items = []
    for it in root.iter("item"):
        url = (it.findtext("link") or "").strip()
        title = (it.findtext("title") or "").strip()
        pub = it.findtext("pubDate")
        if not url or not title or not pub:
            continue
        try:
            published = parsedate_to_datetime(pub).astimezone(timezone.utc)
        except (TypeError, ValueError):
            continue
        body = it.findtext("content:encoded", namespaces=NS) or it.findtext("description") or ""
        items.append({
            "source_name": (it.findtext("source") or "").strip() or None,  # Google News: original site
            "id": article_id(url),
            "url": url,
            "title": title,
            "published_at": published.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "categories": [c.text.strip() for c in it.findall("category") if c.text],
            "text": html_to_text(body)[:MAX_TEXT_CHARS],
        })
    return items


def parse_wp(posts: list[dict]) -> list[dict]:
    """WordPress REST API posts -> the same item shape as parse_feed."""
    import html as htmllib
    items = []
    for p in posts:
        url, date = p.get("link"), p.get("date_gmt")
        title = htmllib.unescape(re.sub(r"<[^>]+>", "", (p.get("title") or {}).get("rendered", ""))).strip()
        if not url or not date or not title:
            continue
        items.append({
            "source_name": None,
            "id": article_id(url),
            "url": url,
            "title": title,
            "published_at": date[:19] + "Z",
            "categories": [],
            "text": html_to_text((p.get("content") or {}).get("rendered", ""))[:MAX_TEXT_CHARS],
        })
    return items


def parse_strapi(data: dict, link: str) -> list[dict]:
    """Strapi CMS 'pages' (e.g. arcci.gr) -> the same item shape as parse_feed.
    `link` is the public page URL with an {id} placeholder."""
    items = []
    for p in data.get("data") or []:
        a = p.get("attributes") or {}
        shown, title = a.get("published"), (a.get("title") or "").strip()
        if not shown or not title:
            continue
        cms = a.get("publishedAt") or ""
        when = cms[:19] + "Z" if cms[:10] == shown else shown + "T08:00:00Z"
        url = link.format(id=p["id"])
        items.append({
            "source_name": None,
            "id": article_id(url),
            "url": url,
            "title": title,
            "published_at": when,
            "categories": [],
            "text": html_to_text(a.get("body") or "")[:MAX_TEXT_CHARS],
        })
    return items


GR_DATE_IN_TITLE = re.compile(r"^\s*Δελτίο\s+Τύπου\s+(\d{1,2})/(\d{1,2})/(\d{4})\s*")
DATE_IN_SLUG = re.compile(r"(\d{2})(\d{2})(\d{4})(?:-\d+)?$")


def parse_html_list(html: str, base: str, link_re: str) -> list[dict]:
    """A plain list of announcement links (e.g. ΑΑΔΕ press releases, which have no RSS).
    Title = the link text without its "Δελτίο Τύπου dd/mm/yyyy" prefix; date from that prefix or the URL slug.
    The text is fetched later from the page itself."""
    soup = BeautifulSoup(html, "html.parser")
    items, seen = [], set()
    for a in soup.find_all("a", href=True):
        href = a["href"].split("#")[0]
        if not re.fullmatch(link_re, href.replace(base, "")) or href in seen:
            continue
        title = a.get_text(" ", strip=True)
        if not title:
            continue
        seen.add(href)
        m = GR_DATE_IN_TITLE.match(title) or DATE_IN_SLUG.search(href)
        when = f"{m.group(3)}-{int(m.group(2)):02d}-{int(m.group(1)):02d}T08:00:00Z" if m else None
        if not when:
            continue
        url = href if href.startswith("http") else base + href
        items.append({"source_name": None, "id": article_id(url), "url": url,
                      "title": GR_DATE_IN_TITLE.sub("", title).strip(), "published_at": when, "categories": [], "text": ""})
    return items


WP_FIELDS = "_fields=id,date_gmt,link,title,content"


def wp_url(url: str, deep_days: int | None, now=None) -> str:
    """WordPress API URL: the latest 15 posts, or (deep) every post of the last `deep_days` days."""
    sep = "&" if "?" in url else "?"
    if not deep_days:
        return f"{url}{sep}per_page=15&{WP_FIELDS}"
    after = ((now or datetime.now(timezone.utc)) - timedelta(days=deep_days)).strftime("%Y-%m-%dT%H:%M:%S")
    return f"{url}{sep}per_page=100&after={after}&{WP_FIELDS}"


def fetch_feed(source: dict, deep: bool = False) -> list[dict]:
    """deep: for sources with backfill_days, read their whole recent history, not just the latest posts."""
    deep_days = source.get("backfill_days") if deep else None
    if source.get("strapi_api"):
        items = []
        for url in source["strapi_api"]:
            items += parse_strapi(http_get(url).json(), source["strapi_link"])
        return list({i["id"]: i for i in items}.values())  # a page can sit in several categories
    if source.get("html_list"):
        h = source["html_list"]
        return parse_html_list(http_get(h["url"]).text, h["base"], h["link_re"])
    if source.get("wp_api"):
        items = []
        for url in source["wp_api"]:
            items += parse_wp(http_get(wp_url(url, deep_days)).json())
        return items
    return parse_feed(http_get(source["feed"]).content)


def fetch_article_text(url: str) -> str:
    """Main text of an article page: the content block with the most paragraph text."""
    soup = BeautifulSoup(http_get(url).text, "html.parser")
    candidates = soup.select(".entry-content, .td-post-content, .post-content, .post-body, .field--name-body, article")
    best = max(candidates, key=lambda el: len(el.get_text(" ", strip=True)), default=None)
    if best is None:
        best = soup
    paragraphs = [p.get_text(" ", strip=True) for p in best.find_all("p")]
    text = " ".join(p for p in paragraphs if p) or best.get_text(" ", strip=True)
    return re.sub(r"\s+", " ", text).strip()[:MAX_TEXT_CHARS]
