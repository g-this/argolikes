// Which page views count as people, and which referring page we keep. Used by countView() in worker.js.

// Crawlers, SEO tools, AI scrapers, link previews and scripts.
export const BOT_RE = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|curl|wget|python|headless|lighthouse|monitor|semrush|ahrefs|mj12|dotbot|petal|yandex|baidu|bytespider|gptbot|chatgpt|claude|anthropic|perplexity|amazonbot|applebot|ccbot|dataforseo|seznam|sogou|go-http|java\/|okhttp|axios|node-fetch|scrapy|phantom|selenium|puppeteer|playwright|httpclient|libwww|feed|rss|validator|uptime|pingdom|statuscake/i;

// A browser that opens a page sends a user agent, asks for HTML and says which languages it reads; most bots skip
// one of these. A background fetch (sec-fetch-mode other than navigate) is not a page view either.
export function looksHuman(headers) {
  const ua = headers.get("user-agent") || "";
  if (!ua || BOT_RE.test(ua)) return false;
  if (!(headers.get("accept") || "").includes("text/html")) return false;
  if (!headers.get("accept-language")) return false;
  const mode = headers.get("sec-fetch-mode");
  return !mode || mode === "navigate";
}

// The page of another site that sent the visitor, without query string or fragment. Sites that send only their
// address (Google and most others) give "", since the host alone is already counted.
export function refPage(referer, siteHost) {
  let u;
  try { u = new URL(referer); } catch { return ""; }
  const host = u.hostname.replace(/^www\./, "");
  if (!/^https?:$/.test(u.protocol) || host === siteHost.replace(/^www\./, "") || u.pathname === "/") return "";
  return (host + u.pathname.replace(/\/+$/, "")).slice(0, 120);
}
