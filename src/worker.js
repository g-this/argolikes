// Cloudflare Worker: renders the pages from D1. No dependencies.
import { glassify, glassTile, GI_DEFS } from "./glassicons.js";
import { MUNICIPALITIES, SITE, SOURCES, VENUES, WEATHER_ORDER, WEATHER_POINTS } from "./config.js";
import { BOT_RE, looksHuman, refPage } from "./visits.js";
import { CAMS, suggestions } from "./today.js";
import { hoursText, openState, parseHours, dutyHours } from "./business.js";
import { dayType, nextDepartures } from "./bus.js";
import { pickStories } from "./stories.js";
import { WX_DEFS, wxIcon } from "./wxicons.js";
import { CENTER, MIN_MAG, coastAlerts } from "./quakewatch.js";
import { ISSUE_CATS, POST_KINDS, cleanPost, fold as foldText, matches, snippet } from "./community.js";
import { calendarEntries, namedaysOn, schoolClosed } from "./calendar.js";
import { EXCURSIONS, FARM_WORDS, GAME, HUNTING, HUNT_WORDS, MOUNTAIN_INFO, clearingSeason, daysLeft, fireSeason, gameToday } from "./outdoors.js";
import { EMERGENCY, HEALTH } from "./health.js";
import { FERRIES, HOLIDAY_HOURS, MARKETS, PHONES, SITES, SITES_URL, TRANSPORT, freeEntry, nextFreeEntry, upcomingDeadlines } from "./useful.js";

const TZ = "Europe/Athens";
const DAYS = ["Κυριακή", "Δευτέρα", "Τρίτη", "Τετάρτη", "Πέμπτη", "Παρασκευή", "Σάββατο"];
const MONTHS = ["Ιανουαρίου", "Φεβρουαρίου", "Μαρτίου", "Απριλίου", "Μαΐου", "Ιουνίου",
  "Ιουλίου", "Αυγούστου", "Σεπτεμβρίου", "Οκτωβρίου", "Νοεμβρίου", "Δεκεμβρίου"];
const MONTHS_SHORT = ["ΙΑΝ", "ΦΕΒ", "ΜΑΡ", "ΑΠΡ", "ΜΑΪ", "ΙΟΥΝ", "ΙΟΥΛ", "ΑΥΓ", "ΣΕΠ", "ΟΚΤ", "ΝΟΕ", "ΔΕΚ"];
const MUN_BY_SLUG = Object.fromEntries(MUNICIPALITIES.map((m) => [m.slug, m]));

// One colour per category (pill + card accent).
const CAT_COLOR = {
  "Κοινωνία": "blue", "Αυτοδιοίκηση & Πολιτική": "indigo", "Οικονομία & Αγροτικά": "green",
  "Πολιτισμός & Τουρισμός": "purple", "Υγεία & Παιδεία": "teal", "Καιρός & Περιβάλλον": "blue",
  "Αθλητικά": "orange", "Εκδηλώσεις": "pink", "Εγγραφές & Voucher": "purple", "Αιτήσεις & Προσλήψεις": "brown",
  "Έκτακτο": "red", "Διακοπές": "orange", "Αστυνομικά & Ατυχήματα": "gray", "Επιδόματα & Προθεσμίες": "teal",
};
// Category archive URLs: /kat/<slug>
const CAT_SLUG = {
  "Κοινωνία": "koinonia", "Αυτοδιοίκηση & Πολιτική": "aftodioikisi-politiki", "Οικονομία & Αγροτικά": "oikonomia-agrotika",
  "Πολιτισμός & Τουρισμός": "politismos-tourismos", "Υγεία & Παιδεία": "ygeia-paideia",
  "Καιρός & Περιβάλλον": "kairos-perivallon", "Αθλητικά": "athlitika", "Εκδηλώσεις": "ekdiloseis",
  "Εγγραφές & Voucher": "eggrafes-voucher", "Αιτήσεις & Προσλήψεις": "aitiseis-proslipseis", "Έκτακτο": "ektakto",
  "Διακοπές": "diakopes", "Αστυνομικά & Ατυχήματα": "astynomika-atyximata", "Επιδόματα & Προθεσμίες": "epidomata-prothesmies",
};
const BENEFITS = "Επιδόματα & Προθεσμίες";
// Icon per category for the chips (turned into glass icons by glassify).
const CAT_ICON = { "Κοινωνία": "👨‍👩‍👧", "Αυτοδιοίκηση & Πολιτική": "🏛️", "Οικονομία & Αγροτικά": "🌾", "Πολιτισμός & Τουρισμός": "🎭",
  "Υγεία & Παιδεία": "💊", "Καιρός & Περιβάλλον": "🌦️", "Αθλητικά": "⚽", "Εκδηλώσεις": "📅", "Εγγραφές & Voucher": "🏷️",
  "Αιτήσεις & Προσλήψεις": "💼", "Έκτακτο": "⚠️", "Διακοπές": "⚡", "Αστυνομικά & Ατυχήματα": "🛡️", "Επιδόματα & Προθεσμίες": "💶" };
// Old category links (before the merge) keep working.
const OLD_SLUG = {
  aftodioikisi: "aftodioikisi-politiki", politiki: "aftodioikisi-politiki", oikonomia: "oikonomia-agrotika",
  agrotika: "oikonomia-agrotika", politismos: "politismos-tourismos", istoria: "politismos-tourismos",
  tourismos: "politismos-tourismos", ygeia: "ygeia-paideia", paideia: "ygeia-paideia", kairos: "kairos-perivallon",
  perivallon: "kairos-perivallon", astynomika: "astynomika-atyximata", atyximata: "astynomika-atyximata",
};
const CAT_BY_SLUG = Object.fromEntries(Object.entries(CAT_SLUG).map(([c, s]) => [s, c]));
const PAGE_SIZE = 20;
// Push services browsers use; subscriptions to any other host are refused.
// Push services browsers use. Newer Chrome sends through jmtNN.google.com instead of fcm.googleapis.com.
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^jmt\d+\.google\.com$/, /\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/,
  /\.notify\.windows\.com$/, /^android\.googleapis\.com$/];
let BEACON = ""; // Cloudflare Web Analytics token (wrangler var CF_BEACON_TOKEN), set per request
const ALERT = "Έκτακτο";
const QUIET = ["Αστυνομικά & Ατυχήματα"]; // own low-key section, not in the main feed
const OUTAGE = "Διακοπές"; // own page (/diakopes), not in the main feed

export default {
  async fetch(request, env, ctx) {
    const res = await handle(request, env);
    // Count the page view (no cookies, no personal data): only real pages, only people.
    if (request.method === "GET" && res.status === 200 && (res.headers.get("content-type") || "").startsWith("text/html")) {
      const p = countView(env.DB, request).catch(() => {});
      ctx?.waitUntil ? ctx.waitUntil(p) : await p;
    }
    return res;
  },

  // Cloudflare cron (wrangler.jsonc "triggers"): start the ingest job on GitHub.
  async scheduled(event, env, ctx) {
    ctx.waitUntil(quakeWatch(env));
    if (new Date(event.scheduledTime).getUTCMinutes() % 15 === 0) ctx.waitUntil(Promise.all([startIngest(env), indexNowPing(env.DB)]));
  },
};

// Every minute: strong shallow quake near Argolida -> precautionary coast alert (Έκτακτο) and an immediate push run.
async function quakeWatch(env) {
  const since = new Date(Date.now() - 30 * 60e3).toISOString().slice(0, 19);
  const r = await fetch(`https://www.seismicportal.eu/fdsnws/event/1/query?format=json&minmag=${MIN_MAG}&starttime=${since}`
    + `&lat=${CENTER[0]}&lon=${CENTER[1]}&maxradius=2.8&limit=20`, { headers: { "User-Agent": "argolikes.gr quake watch" } });
  if (r.status === 204) return;  // no events
  if (!r.ok) { console.log(`quakewatch: EMSC ${r.status}`); return; }
  const { results: [m] } = await env.DB.prepare("SELECT value FROM meta WHERE key = 'coast_alert_ids'").all();
  const sent = new Set(safeJson(m?.value) || []);
  const alerts = coastAlerts((await r.json()).features, sent);
  if (!alerts.length) return;
  const now = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  for (const a of alerts) {
    await env.DB.prepare(`INSERT OR IGNORE INTO articles (id, url, source, source_name, published_at, fetched_at, status, title, summary, category, municipality)
      VALUES (?, ?, 'emsc', 'EMSC', ?, ?, 'published', ?, ?, ?, 'argolida')`)
      .bind(a.id, `https://www.seismicportal.eu/eventdetails.html?unid=${encodeURIComponent(a.unid)}`, now, now, a.title, a.summary, ALERT).run();
    sent.add(a.id);
  }
  await env.DB.prepare("INSERT INTO meta (key, value) VALUES ('coast_alert_ids', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .bind(JSON.stringify([...sent].slice(-50))).run();
  if (env.GH_DISPATCH_TOKEN) {
    const g = await fetch("https://api.github.com/repos/g-this/argolikes/actions/workflows/alert-push.yml/dispatches", {
      method: "POST", body: JSON.stringify({ ref: "main" }),
      headers: { Authorization: `Bearer ${env.GH_DISPATCH_TOKEN}`, Accept: "application/vnd.github+json", "User-Agent": "argolikes.gr-quakewatch",
        "X-GitHub-Api-Version": "2022-11-28", "content-type": "application/json" } });
    if (g.status !== 204) console.log(`quakewatch: GitHub answered ${g.status}`);
  }
}

async function startIngest(env) {
  if (!env.GH_DISPATCH_TOKEN) { console.log("ingest: GH_DISPATCH_TOKEN not set"); return 0; }
  const r = await fetch("https://api.github.com/repos/g-this/argolikes/actions/workflows/ingest.yml/dispatches", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.GH_DISPATCH_TOKEN}`, Accept: "application/vnd.github+json",
      "User-Agent": "argolikes.gr-cron", "X-GitHub-Api-Version": "2022-11-28", "content-type": "application/json" },
    body: JSON.stringify({ ref: "main" }),
  });
  if (r.status !== 204) console.log(`ingest: GitHub answered ${r.status} ${await r.text()}`);
  return r.status;
}


async function countView(db, request) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const ua = request.headers.get("user-agent") || "";
  if (!db || !looksHuman(request.headers) || path.startsWith("/admin")) return;
  const day = todayAthens();
  let ref = "";
  try { ref = new URL(request.headers.get("referer") || "").hostname.replace(/^www\./, ""); } catch { /* none */ }
  const internal = ref === url.hostname.replace(/^www\./, "");
  const rows = [["page", path.slice(0, 120)]];
  if (!internal) {  // a visit that starts here
    rows.push(["entry", "all"], ["device", /Mobi|Android|iPhone|iPad/i.test(ua) ? "mobile" : "desktop"],
      ["ref", ref ? ref.slice(0, 80) : "(απευθείας)"]);
    const page = refPage(request.headers.get("referer") || "", url.hostname);
    if (page) rows.push(["refpage", page]);
    rows.push(["hour", new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" }).format(new Date())]);
  }
  const sql = "INSERT INTO page_stats (day, kind, key, views) VALUES (?, ?, ?, 1) ON CONFLICT (day, kind, key) DO UPDATE SET views = views + 1";
  await Promise.all(rows.map(([kind, key]) => db.prepare(sql).bind(day, kind, key).run()));
}

async function handle(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  BEACON = env.CF_BEACON_TOKEN || "";
  try {
    if (path === "/img") return await imgProxy(url);
    if (path === "/api/next-bus") return await nextBusApi(env.DB, url);
    if (path.startsWith("/api/")) return await api(request, env, path);
    if (path === "/") return html(await homePage(env.DB));
    if (path.startsWith("/a/")) {
      const page = await articlePage(env.DB, decodeURIComponent(path.slice(3)));
      return page ? html(page) : html(notFoundPage(), 404);
    }
    if (path === "/kairos") return html(await weatherPage(env.DB, url.searchParams.get("p")));
    if (path.startsWith("/kairos/")) {
      const place = WEATHER_ORDER.find((p) => slugGr(p) === path.slice(8));
      return place ? html(await weatherPage(env.DB, place, true)) : html(notFoundPage(), 404);
    }
    if (path.startsWith("/efimeries/")) {
      const town = DUTY_TOWNS.find(([name]) => slugGr(name) === path.slice(11));
      return town ? html(await townDutiesPage(env.DB, town)) : html(notFoundPage(), 404);
    }
    if (path === "/rss.xml") return await rssFeed(env.DB);
    if (path === "/ypaithros") return html(await ruralPage(env.DB));
    if (path === "/evdomada") return html(await weekPage(env.DB));
    if (path === "/sinema/t") {
      const page = await showPage(env.DB, url.searchParams.get("v"), url.searchParams.get("t"));
      return page ? html(page) : Response.redirect(`${url.origin}/sinema`, 302);  // ended or unknown: back to the programme
    }
    if (path === "/sinema") return html(await showsPage(env.DB, url.searchParams.get("k")));
    if (path === "/vouna") return html(await mountainsPage(env.DB));
    if (path === "/ekdromes") return html(await excursionsPage(env.DB));
    if (path === "/dromologia") return html(await timetablesPage(env.DB, url.searchParams));
    if (path.startsWith("/paralies/")) {
      const page = await beachPage(env.DB, decodeURIComponent(path.slice(10)));
      return page ? html(page) : html(notFoundPage(), 404);
    }
    if (path === "/paralies") return html(await beachesPage(env.DB, url.searchParams.get("dimos"), url.searchParams.get("f")));
    if (path === "/dimos") return html(municipalitiesPage());
    if (path.startsWith("/dimos/")) {
      const mun = MUN_BY_SLUG[path.slice(7)];
      return mun ? html(await municipalityPage(env.DB, mun)) : html(notFoundPage(), 404);
    }
    if (path === "/en") return html(await englishPage(env.DB));
    if (path === "/admin" || path.startsWith("/admin/")) return await admin(request, env, url, path);
    if (path === "/xrisima") return html(await usefulPage(env.DB));
    if (path === "/xartis") return html(await mapPage(env.DB));
    if (path === "/odigos") return html(await guidePage(env.DB, url.searchParams));
    if (path === "/odigos/prosthiki") return Response.redirect(`${url.origin}/odigos/epikoinonia`, 301);
    if (path === "/odigos/epikoinonia") {
      if (request.method === "POST") return html(await submitLead(request, env));
      return html(leadForm());
    }
    if (path === "/imerologio") return html(await yearCalendarPage(env.DB));
    if (path === "/ekdiloseis") return html(await eventsPage(env.DB, MUN_BY_SLUG[url.searchParams.get("dimos")] || null));
    if (path === "/ektakta") return html(await alertsPage(env.DB));
    if (path === "/epidomata") return html(await benefitsPage(env.DB));
    if (path === "/nea") return html(await newsPage(env.DB));
    if (path.startsWith("/ics/")) return await eventIcs(env.DB, decodeURIComponent(path.slice(5)));
    if (path === "/kat") return html(categoriesPage());
    if (path === "/kat/ola" || path.startsWith("/kat/")) {
      const slug = path.slice(5);
      if (OLD_SLUG[slug]) return Response.redirect(`${url.origin}/kat/${OLD_SLUG[slug]}${url.search}`, 301);
      const cat = slug === "ola" ? null : CAT_BY_SLUG[slug];
      if (slug !== "ola" && !cat) return html(notFoundPage(), 404);
      return html(await categoryPage(env.DB, cat, slug, Math.max(1, parseInt(url.searchParams.get("p")) || 1)));
    }
    if (path === "/sitemap.xml") return await sitemap(env.DB);
    if (path === "/news-sitemap.xml") return await newsSitemap(env.DB);
    if (path === "/llms.txt") return await llmsTxt(env.DB);
    if (path === "/eidopoiiseis") return html(notifyPage(env.VAPID_PUBLIC_KEY || ""));
    if (path === "/steile-ekdilosi") {
      return html(request.method === "POST" ? await submitEvent(request, env) : eventFormPage());
    }
    if (path === "/xamena" || path === "/provlima") {
      const kinds = path === "/xamena" ? ["lost", "found"] : ["issue"];
      if (request.method === "POST") { const r = await submitPost(request, env, kinds); return r instanceof Response ? r : html(r); }
      return html(await postsPage(env.DB, kinds, url.searchParams.get("neo") === "1"));
    }
    if (path === "/simera") return html(await todayPage(env.DB));
    if (path === "/douleies") return html(await jobsPage(env.DB));
    if (path === "/ekloges") return html(await electionsPage(env.DB));
    if (path === "/anazitisi") return html(await searchPage(env.DB, url.searchParams.get("q") || ""));
    if (path === "/steile") {
      if (request.method === "POST") return html(await submitTip(request, env));
      return html(tipPage());
    }
    if (path === "/efimeries") return html(await dutiesPage(env.DB, MUN_BY_SLUG[url.searchParams.get("dimos")] || null));
    if (path === "/diakopes") return html(await outagesPage(env.DB));
    if (path === "/sxetika") return html(aboutPage());
    if (path === "/oroi") return html(termsPage());
    return html(notFoundPage(), 404);
  } catch (e) {
    console.error(e);
    return html(layout({ title: "Σφάλμα", body: `<p class="empty">Προσωρινό σφάλμα. Δοκιμάστε ξανά σε λίγο.</p>` }), 500);
  }
}

const RELAY_HOSTS = ["www.ktelargolida.gr", "ktelargolida.gr"];

// ---------- mountains (winter) & excursions ----------
function mountainSeason(d = new Date()) {
  const m = Number(todayAthens(d).slice(5, 7));
  return m >= 11 || m <= 4;
}

async function mountainsPage(db) {
  const [{ results }, { results: reports }] = await Promise.all([
    db.prepare("SELECT * FROM mountains").all(), db.prepare("SELECT * FROM snow_reports").all()]);
  const live = Object.fromEntries(results.map((r) => [r.key, { ...safeJson(r.data), updated: r.updated }]));
  const reported = Object.fromEntries(reports.map((r) => [r.key, safeJson(r.data)]));
  const cm = (n) => String(Math.round(n * 10) / 10).replace(".", ",");
  const today = todayAthens();
  const cards = MOUNTAIN_INFO.map((m) => {
    const w = live[m.key], rep = reported[m.key];
    // Reported by the ski centre first; the model's snow depth is often 0 on real slopes, so a 0 is never
    // shown as "no snow": we show last week's snowfall instead and point to the camera.
    const repSnow = rep && (rep.snow_base_cm != null || rep.snow_top_cm != null)
      ? `❄️ Χιόνι ${[rep.snow_base_cm != null && `βάση ${rep.snow_base_cm} εκ.`, rep.snow_top_cm != null && `κορυφή ${rep.snow_top_cm} εκ.`].filter(Boolean).join(" · ")}` : "";
    const repLine = rep ? [rep.lifts && `🚡 Λειτουργούν: ${rep.lifts}`, rep.status && rep.status, rep.last_snowfall && `τελευταία χιονόπτωση ${rep.last_snowfall}`]
      .filter(Boolean).join(" · ") : "";
    const snow = repSnow || (rep?.lifts ? "❄️ Έχει χιόνι · λειτουργούν αναβατήρες" : "") || (w ? (w.snow_cm > 0 ? `❄️ ${w.snow_cm} εκ. χιόνι (εκτίμηση)`
      : w.snowfall_past_cm >= 1 ? `🌨️ Έπεσαν ${cm(w.snowfall_past_cm)} εκ. χιόνι την τελευταία εβδομάδα`
      : m.cams?.length ? "Δείτε την κάμερα για το χιόνι" : "Δεν έχει χιονίσει την τελευταία εβδομάδα") : "");
    const coming = w && w.snowfall_3d_cm >= 1 ? `🌨️ ${String(w.snowfall_3d_cm).replace(".", ",")} εκ. χιονόπτωση έως μεθαύριο` : "";
    const now = w && w.temp != null ? `${weatherOf(w.code, w.is_day ?? 1)[1]} ${r0(w.temp)}°${w.wind_bft != null ? ` · 🌬️ ${w.wind_bft} Bf` : ""}` : "";
    const days = (w?.days || []).map((x, i) => {
      const [y, mo, dd] = x.date.split("-").map(Number);
      const name = x.date === today ? "Σήμερα" : i === 1 ? "Αύριο" : DAYS[new Date(Date.UTC(y, mo - 1, dd)).getUTCDay()];
      return `<div class="wx-d"><span class="wx-dn">${name}</span><span class="snow">${x.snow >= 0.5 ? `🌨️ ${String(Math.round(x.snow * 10) / 10).replace(".", ",")}εκ` : ""}</span>
        <span></span><span class="muted">${r0(x.min)}°</span><b>${r0(x.max)}°</b></div>`;
    }).join("");
    const maps = `https://www.google.com/maps/search/?api=1&query=${m.lat},${m.lon}`;
    // Snow gauge: depth reported by the centre (else the model's estimate), weather now, snowfall in the next days.
    const depth = rep?.snow_top_cm ?? rep?.snow_base_cm ?? (w?.snow_cm > 0 ? w.snow_cm : null);
    const gauge = w ? `<div class="snow-card glass">
        <div class="snow-tube" title="Χιόνι"><i style="height:${Math.min(100, ((depth || 0) / 150) * 100).toFixed(0)}%"></i></div>
        <div class="snow-depth"><b>${depth != null ? depth : "—"}</b><small>${depth != null ? `εκ. χιόνι${rep?.snow_top_cm != null || rep?.snow_base_cm != null ? "" : " (εκτίμηση)"}` : "χωρίς μέτρηση"}</small>
          ${rep?.lifts ? `<span class="snow-lifts">🚡 ${esc(rep.lifts)}</span>` : ""}</div>
        <div class="snow-now">${wxIcon(w.code, w.is_day ?? 1, 54)}<b>${r0(w.temp)}°</b>${w.wind_bft != null ? `<small>🌬️ ${w.wind_bft} Bf</small>` : ""}</div>
        <div class="snow-bars" aria-label="Χιονόπτωση επόμενων ημερών">${(w.days || []).slice(0, 4).map((x, i) => `<span class="snow-bar">
          <i style="height:${Math.min(100, x.snow * 5).toFixed(0)}%"></i><b>${x.snow >= 0.5 ? Math.round(x.snow) : ""}</b>
          <small>${i === 0 ? "Σήμ" : i === 1 ? "Αύρ" : DAYS[new Date(`${x.date}T12:00:00Z`).getUTCDay()].slice(0, 3)}</small></span>`).join("")}</div>
      </div>` : "";
    const camRail = (m.cams || []).length ? `<div class="cam-rail">${m.cams.map((c) => `<a class="cam-card" href="${safeUrl(c.url)}" rel="noopener" target="_blank">
        ${c.img ? `<img src="${safeUrl(c.img)}" alt="Κάμερα: ${esc(c.label)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}
        <span class="cam-ph"><span class="strip-icon">📹</span></span>
        <b class="cam-live"><i></i>LIVE</b><span class="cam-label">${esc(c.label)}<small>${c.img ? "τελευταίο στιγμιότυπο · πατήστε για live" : "live στη σελίδα του παρόχου"} ↗</small></span></a>`).join("")}</div>` : "";
    return `<h2 class="section-head" id="v-${m.key}">${esc(m.name)}</h2>
      ${gauge}${camRail}
      <div class="group">
        <div class="row"><span class="row-main"><span class="row-kicker">${esc([m.place, m.distance].filter(Boolean).join(" · "))}</span>
          ${snow ? `<span class="row-title">${esc(snow)}</span>` : `<span class="row-title">Τα στοιχεία χιονιού ενημερώνονται σύντομα</span>`}
          ${repLine ? `<span class="row-sub">${esc(repLine)}</span>` : ""}
          ${rep ? `<span class="row-sub">Αναφορά: <a href="${safeUrl(rep.source)}" rel="noopener" target="_blank">snowreport.gr</a>${rep.updated ? ` · ${esc(rep.updated)}` : ""}</span>` : ""}
          ${coming ? `<span class="row-sub">${esc(coming)}</span>` : ""}${now ? `<span class="row-sub">${esc(now)}</span>` : ""}</span></div>
        <details class="more"><summary>Πρόγνωση 7 ημερών &amp; συμβουλές</summary>
          ${days ? `<div class="wx-days">${days}</div>` : ""}
          <ul class="todo">${m.todo.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></details>
        <a class="row row-link" href="${esc(maps)}" rel="noopener" target="_blank"><span class="row-main"><span class="row-title">Οδηγίες στον χάρτη</span></span><span class="chev">↗</span></a>
      </div>`;
  }).join("");
  const body = `${WX_DEFS}
    <p class="banner">Χιόνι και καιρός στα βουνά της Πελοποννήσου. Πριν ξεκινήσετε, ελέγξτε αν λειτουργεί το κέντρο και αν χρειάζονται αλυσίδες.</p>
    <nav class="chips wrap" aria-label="Βουνά">${MOUNTAIN_INFO.map((m) => `<a class="chip" href="#v-${m.key}">${esc(m.name.replace("Χιονοδρομικό Κέντρο ", ""))}${m.cams?.length ? " 📹" : ""}</a>`).join("")}</nav>
    ${cards}
    <p class="note">Χιόνι &amp; πρόγνωση: <a href="https://open-meteo.com/" rel="noopener">Open-Meteo</a> (μοντέλο, όχι μέτρηση στο κέντρο), ανανέωση κάθε ώρα.
      Κάμερες: <a href="https://www.snowreport.gr/" rel="noopener">snowreport.gr</a> (στιγμιότυπα και live), meteology.gr, Windy· το live παίζει στη σελίδα του παρόχου.
      Οδικές συνθήκες και αλυσίδες: ανακοινώσεις της Αστυνομίας, που δείχνουμε στις ειδήσεις. <a href="/ekdromes">Περισσότερες εκδρομές ›</a></p>`;
  return layout({ title: "Βουνό & χιόνι", heading: "Βουνό & χιόνι", sub: "Χιονοδρομικά Πελοποννήσου", body, path: "/vouna", active: "events",
    description: "Χιόνι, καιρός και live κάμερες στα χιονοδρομικά Μαινάλου, Καλαβρύτων και Ζήρειας και στα βουνά της Πελοποννήσου." });
}

async function excursionsPage(db) {
  const today = todayAthens();
  const { results: photoRows } = await db.prepare("SELECT * FROM photos").all();
  const photoOf = Object.fromEntries(photoRows.map((p) => [p.name, p]));
  const credit = (p, e) => `<a class="photo-credit" href="${safeUrl(p.page)}" rel="noopener">${e?.illustrative ? "Ενδεικτική φωτ." : "Φωτ."}: ${esc(p.artist)}${p.license ? ` · ${esc(p.license)}` : ""}</a>`;
  const month = Number(today.slice(5, 7));
  const now = month >= 11 || month <= 3 ? "winter" : month >= 6 && month <= 9 ? "summer" : null;
  const order = now === "winter" ? ["winter", "all", "summer"] : now === "summer" ? ["summer", "all", "winter"] : ["all", "winter", "summer"];
  const heads = { winter: "❄️ Για τον χειμώνα", summer: "☀️ Για το καλοκαίρι", all: "Όλο τον χρόνο" };
  const row = (e) => {
    const link = e.href || e.url;
    const ph = photoOf[e.name];
    return `<div class="row trip-row">${ph ? `<figure class="trip-photo"><img src="${esc(photoSrc(ph.url))}" alt="${esc(e.name)}" loading="lazy" ${IMG_RETRY}>${credit(ph, e)}</figure>` : ""}<span class="row-main">
      <span class="row-kicker">${esc(e.place)}</span>
      <span class="row-title">${esc(e.name)}</span>
      <span class="row-sub">${esc(e.text)}</span>
      <span class="trip-foot"><span class="row-sub muted">${e.tags.map(esc).join(" · ")}</span>
        ${link ? `<a class="row-action" href="${e.href ? esc(e.href) : safeUrl(e.url)}"${e.href ? "" : ' rel="noopener" target="_blank"'}>${e.href ? "Δείτε ›" : "Περισσότερα ↗"}</a>` : ""}
        ${e.phone ? `<a class="row-action call" href="tel:${esc(e.phone)}" aria-label="Κλήση ${esc(e.name)}">${ICON.phone}Κλήση</a>` : ""}</span>
    </span></div>`;
  };
  const sections = order.map((season) => {
    const list = EXCURSIONS.filter((e) => e.season === season);
    return list.length ? `<h2 class="section-head">${heads[season]}</h2><div class="group">${list.map(row).join("")}</div>` : "";
  }).join("");
  const feature = EXCURSIONS.find((e) => e.season === order[0] && photoOf[e.name]);
  const free = freeEntry(today), next = nextFreeEntry(addDays(today, 1));
  const fmt = (iso) => iso.split("-").reverse().slice(0, 2).join("/");
  const body = `
    ${feature ? `<a class="trip-hero" href="${feature.href ? esc(feature.href) : safeUrl(feature.url || "#")}"${feature.href ? "" : ' rel="noopener" target="_blank"'}>
      <img src="${esc(photoSrc(photoOf[feature.name].url))}" alt="${esc(feature.name)}" ${IMG_RETRY}>
      <span class="trip-hero-txt"><small>${esc(heads[order[0]].replace(/^\S+\s/, ""))} · ${esc(feature.place)}</small><b>${esc(feature.name)}</b><span>${esc(feature.text)}</span></span></a>
    <p class="note">${credit(photoOf[feature.name], feature)}</p>` : ""}
    <p class="note">Ιδέες για εκδρομές στην Πελοπόννησο, και με παιδιά. Πριν πάτε, επιβεβαιώστε ωράριο και πρόσβαση.</p>
    ${sections}
    <h2 class="section-head" id="mouseia">🏛️ Μουσεία &amp; αρχαιολογικοί χώροι Αργολίδας</h2>
    <div class="sec-hero ${free ? "cb-hunt" : "cb-museum"}"><span class="sec-hero-icon">🏛️</span>
      <span class="sec-hero-txt"><small>Ελεύθερη είσοδος σε μουσεία &amp; αρχαιολογικούς χώρους</small>
        ${free ? `<b>Σήμερα, δωρεάν</b><span>Σε όλους τους κρατικούς χώρους και μουσεία</span>`
          : `<b>${next ? `${DAYS[new Date(next + "T12:00:00Z").getUTCDay()]} ${fmt(next)}` : "—"}</b><span>Η επόμενη ημέρα με δωρεάν είσοδο</span>`}</span></div>
    <div class="trip-rail">${SITES.map((x) => { const ph = photoOf[x.name];
      return `<a class="trip-card" href="${SITES_URL}" rel="noopener" target="_blank"><span class="trip-none" aria-hidden="true">🏛️</span>${ph ? `<img src="${esc(photoSrc(ph.url))}" alt="${esc(x.name)}" loading="lazy" ${IMG_RETRY}>` : ""}
      <span class="trip-label"><b>${esc(x.name)}</b><small>${esc(x.place)}</small></span></a>`; }).join("")}</div>
    ${SITES.some((x) => photoOf[x.name]) ? `<p class="note">Φωτογραφίες: ${SITES.filter((x) => photoOf[x.name]).map((x) => credit(photoOf[x.name])).join(" · ")} (Wikimedia Commons).</p>` : ""}
    <p class="note">Ελεύθερη είσοδος: 1η και 3η Κυριακή Νοεμβρίου–Μαρτίου, 6/3, 25/3, 18/4, 18/5, 28/10 και το τελευταίο
      Σαββατοκύριακο του Σεπτεμβρίου. Ωράρια και εισιτήρια: <a href="${SITES_URL}" rel="noopener">odysseus.culture.gr</a>.</p>
    <p class="note">Ξέρετε μια ωραία εκδρομή στην Πελοπόννησο; <a href="/steile">Στείλτε μας</a>.</p>`;
  return layout({ title: "Εκδρομές", heading: "Εκδρομές", sub: "Πελοπόννησος · μουσεία Αργολίδας", body, path: "/ekdromes", active: "events",
    description: "Εκδρομές στην Πελοπόννησο: χιονοδρομικά, σπήλαια, οδοντωτός, φάρμες, railbiking, και τα μουσεία της Αργολίδας." });
}

// ---------- KTEL timetables ----------
const DAY_TABS = [["weekdays", "Καθημερινές"], ["saturday", "Σάββατο"], ["sunday", "Κυριακή & αργίες"]];
const DAY_MATCH = { weekdays: ["weekdays", "mon_sat", "daily"], saturday: ["saturday", "mon_sat", "weekend", "daily"],
  sunday: ["sunday_holidays", "weekend", "daily"] };

// Public holidays run KTEL's Sunday timetable.
function todayDayType(iso) {
  return dayType(iso, calendarEntries(iso, iso).some((e) => e.kind === "argia"));
}

// Today's rows as {origin, destination, times[]} for nextDepartures().
async function todayBusRows(db) {
  const now = nowAthensIso(), today = now.slice(0, 10);
  const { results } = await db.prepare(`SELECT origin, destination, days, times FROM timetables
      WHERE (valid_to IS NULL OR valid_to = '' OR valid_to >= ?) AND (valid_from IS NULL OR valid_from = '' OR valid_from <= ?)`).bind(today, today).all();
  const day = todayDayType(today);
  return { hhmm: now.slice(11, 16), rows: results.filter((r) => DAY_MATCH[day].includes(r.days)).map((r) => ({ ...r, times: safeJson(r.times) || [] })) };
}

// JSON for the front-page "next bus" line (the route the visitor saved on /dromologia).
async function nextBusApi(db, url) {
  const origin = (url.searchParams.get("apo") || "").slice(0, 60), destination = (url.searchParams.get("pros") || "").slice(0, 60);
  if (!origin) return new Response("[]", { headers: { "content-type": "application/json" } });
  const { rows, hhmm } = await todayBusRows(db);
  return new Response(JSON.stringify(nextDepartures(rows, hhmm, { origin, destination }, 2)),
    { headers: { "content-type": "application/json", "cache-control": "public, max-age=60" } });
}

async function timetablesPage(db, params) {
  const now = nowAthensIso();
  const today = now.slice(0, 10), hhmm = now.slice(11, 16);
  const { results } = await db.prepare(`SELECT * FROM timetables
      WHERE (valid_to IS NULL OR valid_to = '' OR valid_to >= ?) AND (valid_from IS NULL OR valid_from = '' OR valid_from <= ?)
      ORDER BY origin, destination, idx`).bind(today, today).all();
  const todayType = todayDayType(today);
  const day = DAY_MATCH[params.get("mera")] ? params.get("mera") : todayType;
  const apo = params.get("apo") || "", pros = params.get("pros") || "";
  const origins = [...new Set(results.map((r) => r.origin))].sort((a, b) => a.localeCompare(b, "el"));
  const dests = [...new Set(results.filter((r) => !apo || r.origin === apo).map((r) => r.destination))].sort((a, b) => a.localeCompare(b, "el"));
  const rows = results.filter((r) => DAY_MATCH[day].includes(r.days) && (!apo || r.origin === apo) && (!pros || r.destination === pros));

  // One card per origin → destination; several pages may describe the same pair, so merge their times.
  const pairs = new Map();
  for (const r of rows) {
    const key = `${r.origin}→${r.destination}`;
    const p = pairs.get(key) || { origin: r.origin, destination: r.destination, via: r.via, notes: new Set(), times: new Set(), link: r.link };
    (safeJson(r.times) || []).forEach((t) => p.times.add(t));
    if (r.notes) p.notes.add(r.notes);
    pairs.set(key, p);
  }
  const isToday = day === todayType;
  const card = (p) => {
    const times = [...p.times].sort();
    const next = isToday ? times.find((t) => t >= hhmm) : null;
    return `<div class="tb-route"><div class="tb-dest"><b>${esc(upperGr(p.destination))}</b>${p.via ? `<small>μέσω ${esc(p.via)}</small>` : ""}</div>
      <div class="tb-times">${times.map((t) => `<span class="tb-t${isToday && t < hhmm ? " past" : ""}${t === next ? " next" : ""}">${t}</span>`).join("")}</div>
      ${p.notes.size ? `<small class="tb-note">${esc([...p.notes].join(" · "))}</small>` : ""}</div>`;
  };
  const byOrigin = new Map();
  for (const p of pairs.values()) byOrigin.set(p.origin, [...(byOrigin.get(p.origin) || []), p]);
  // Main hubs first, then the rest alphabetically.
  const HUBS = ["Ναύπλιο", "Άργος", "Κρανίδι", "Λυγουριό"];
  const rank = (o) => (HUBS.indexOf(o) + 1) || 99;
  const groups = [...byOrigin.entries()].sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b, "el")).map(([o, list], i) =>
    `<details class="tb"${apo || i < 2 ? " open" : ""}><summary class="tb-head"><span class="db-title">ΑΠΟ<small>${esc(upperGr(o))}</small></span>
      <span class="tb-count">${list.length} ${list.length === 1 ? "ΠΡΟΟΡΙΣΜΟΣ" : "ΠΡΟΟΡΙΣΜΟΙ"}</span></summary>
      ${list.map(card).join("")}</details>`).join("")
    || `<p class="empty">${results.length ? "Δεν βρέθηκαν δρομολόγια για αυτή την επιλογή." : "Τα δρομολόγια ενημερώνονται σύντομα."}</p>`;
  const qs = (o) => { const u = new URLSearchParams({ apo, pros, mera: day, ...o }); [...u].forEach(([k, v]) => !v && u.delete(k)); return `?${u}`; };
  const opt = (v, cur, label) => `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(label)}</option>`;
  const body = `
    ${isToday ? departuresBoard(rows, hhmm, origins, apo, pros) : ""}
    <form class="tb tb-form" method="get" action="/dromologia">
      <div class="tb-head"><span class="db-title">ΑΝΑΖΗΤΗΣΗ<small>ΔΡΟΜΟΛΟΓΙΟΥ</small></span></div>
      <div class="tb-fields">
        <label><small>ΑΠΟ</small><select name="apo" onchange="this.form.pros.value='';this.form.submit()">${opt("", apo, "Όλες")}${origins.map((o) => opt(o, apo, o)).join("")}</select></label>
        ${apo && pros ? `<a class="tb-swap" href="/dromologia${qs({ apo: pros, pros: apo })}" aria-label="Αντίστροφη διαδρομή">⇄</a>` : `<span class="tb-swap off" aria-hidden="true">→</span>`}
        <label><small>ΠΡΟΣ</small><select name="pros" onchange="this.form.submit()">${opt("", pros, "Όλοι")}${dests.map((d) => opt(d, pros, d)).join("")}</select></label>
      </div>
      <input type="hidden" name="mera" value="${esc(day)}"><noscript><button>Εμφάνιση</button></noscript>
      <nav class="db-tabs tb-days" aria-label="Ημέρα">${DAY_TABS.map(([k, label]) =>
        `<a href="/dromologia${qs({ mera: k })}"${k === day ? ' aria-current="page"' : ""}>${label}${k === todayType ? " · σήμερα" : ""}</a>`).join("")}</nav>
    </form>
    ${groups}
    <p class="note">Ώρες αναχώρησης από την αφετηρία, όπως τις δημοσιεύει η <a href="https://www.ktelargolida.gr/" rel="noopener">ΚΤΕΛ Αργολίδας</a>.
      Τις αργίες και σε έκτακτες αλλαγές ισχύουν οι ανακοινώσεις της ΚΤΕΛ (τις δείχνουμε στις ειδήσεις και στις Διακοπές).
      Γραφείο κίνησης: <a href="tel:2752027423">27520 27423</a> · <a href="https://ktelbus.gr/arg/ticketweb/#/" rel="noopener">εισιτήρια online</a>.</p>`;
  return layout({ title: "Δρομολόγια ΚΤΕΛ", heading: "Δρομολόγια ΚΤΕΛ", sub: "Λεωφορεία Αργολίδας", body, path: "/dromologia", active: "home",
    description: "Δρομολόγια ΚΤΕΛ Αργολίδας: ώρες αναχώρησης από Ναύπλιο, Άργος, Κρανίδι, Επίδαυρο και όλα τα χωριά." });
}

// Airport-style departures board for today: one origin (the chosen one, else the main hub), next departures
// with a live clock and minutes that count down in the page; "ΕΠΙΒΙΒΑΣΗ" in the last two minutes.
// Greek capitals carry no accent marks (diaeresis stays).
const upperGr = (t) => (t || "").normalize("NFD").replace(/\u0301/g, "").toUpperCase().normalize("NFC");

function departuresBoard(rows, hhmm, origins, apo, pros) {
  const HUBS = ["Ναύπλιο", "Άργος", "Κρανίδι", "Λυγουριό"];
  const hub = apo || HUBS.find((h) => origins.includes(h)) || origins[0];
  if (!hub) return "";
  const next = nextDepartures(rows.map((r) => ({ ...r, times: safeJson(r.times) || [] })), hhmm, { origin: hub, destination: apo ? pros : "" }, 10);
  const status = (m) => (m <= 2 ? `<b class="db-st go">ΕΠΙΒΙΒΑΣΗ</b>` : `<b class="db-st${m <= 15 ? " soon" : ""}">${m < 60 ? `σε ${m}′` : `σε ${Math.floor(m / 60)}ω ${m % 60}′`}</b>`);
  const tabs = [...new Set([...HUBS.filter((h) => origins.includes(h)), ...(apo && !HUBS.includes(apo) ? [apo] : [])])];
  return `<section class="db" aria-label="Αναχωρήσεις από ${esc(hub)}">
    <div class="db-head"><span class="db-title"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16M8 21l1-3M16 21l-1-3"/><circle cx="8" cy="14.5" r=".8" fill="currentColor"/><circle cx="16" cy="14.5" r=".8" fill="currentColor"/></svg>
      ΑΝΑΧΩΡΗΣΕΙΣ<small>${esc(upperGr(hub))}${apo && pros ? ` → ${esc(upperGr(pros))}` : ""}</small></span><time class="db-clock" id="db-clock">${hhmm}</time></div>
    <nav class="db-tabs" aria-label="Αφετηρία">${tabs.map((h) => `<a href="/dromologia?apo=${encodeURIComponent(h)}"${h === hub ? ' aria-current="page"' : ""}>${esc(h)}</a>`).join("")}</nav>
    <div class="db-row db-cols" aria-hidden="true"><span>ΩΡΑ</span><span>ΠΡΟΣ</span><span>ΚΑΤΑΣΤΑΣΗ</span></div>
    ${next.length ? next.map((d, i) => `<div class="db-row" data-t="${d.time}" style="--i:${i}"><span class="db-time" aria-label="${d.time}">${[...d.time].map((ch, j) => `<i style="--j:${j}" aria-hidden="true">${ch}</i>`).join("")}</span>
      <span class="db-dest">${esc(upperGr(d.destination))}</span>${status(d.minutes)}</div>`).join("")
      : `<div class="db-row db-empty"><span>ΔΕΝ ΥΠΑΡΧΕΙ ΑΛΛΟ ΔΡΟΜΟΛΟΓΙΟ ΣΗΜΕΡΑ</span></div>`}
    ${next.length ? `<button type="button" class="db-save" id="bus-save" data-apo="${esc(hub)}" data-pros="${esc(apo ? pros : "")}">⭐ Να φαίνεται στην αρχική</button>` : ""}
  </section>
  <script>(function(){var c=document.getElementById("db-clock"),s=document.getElementById("bus-save");
    if(s)s.onclick=function(){try{localStorage.setItem("busRoute",JSON.stringify({apo:this.dataset.apo,pros:this.dataset.pros}))}catch(e){}this.textContent="✓ Αποθηκεύτηκε"};
    function tick(){var n=new Date(new Date().toLocaleString("en-US",{timeZone:"Europe/Athens"})),now=n.getHours()*60+n.getMinutes();
      c.textContent=("0"+n.getHours()).slice(-2)+":"+("0"+n.getMinutes()).slice(-2);
      document.querySelectorAll(".db-row[data-t]").forEach(function(r){var t=r.dataset.t,m=t.slice(0,2)*60+ +t.slice(3)-now,b=r.querySelector(".db-st");
        if(m<0){r.classList.add("gone");b.textContent="ΑΝΑΧΩΡΗΣΕ";b.className="db-st";return}
        b.className="db-st"+(m<=2?" go":m<=15?" soon":"");b.textContent=m<=2?"ΕΠΙΒΙΒΑΣΗ":m<60?"σε "+m+"′":"σε "+Math.floor(m/60)+"ω "+m%60+"′"})}
    tick();setInterval(tick,20000)})()</script>`;
}

// Emergency numbers as big glowing call buttons (112 first and wider).
function callGrid(items) {
  return `<div class="call-grid">${items.map((e, i) => `<a class="call-tile${i === 0 ? " main" : ""}${e.phone.length > 5 ? " long" : ""}" href="tel:${e.phone}">
    <span class="call-num">${esc(e.phone.length > 5 ? fmtPhone(e.phone) : e.phone)}</span><span class="call-label">${esc(e.label)}</span>
    <span class="call-btn" aria-hidden="true">${ICON.phone}</span></a>`).join("")}</div>`;
}

// ---------- beaches ----------
// March–October: the beaches tile shows on the front page and sea weather is kept fresh.
function beachSeason(d = new Date()) {
  const m = Number(todayAthens(d).slice(5, 7));
  return m >= 3 && m <= 10;
}

const RATING_STARS = { "Εξαιρετική": "★★★", "Καλή": "★★", "Επαρκής": "★", "Ανεπαρκής": "✖" };
const ddmm = (iso) => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "";

function beachRow(b, season) {
  const samples = safeJson(b.samples) || [];
  const info = safeJson(b.info) || {};
  const w = season ? safeJson(b.weather) : null;
  const last = samples[0];
  const stars = RATING_STARS[b.rating];
  const kicker = [stars && `${stars} ${b.rating}${b.rating_year ? ` (${b.rating_year})` : ""}`, info.type].filter(Boolean).join(" · ");
  const water = last
    ? `${last.ok ? "✅ Εντός ορίων" : "⚠️ Εκτός ορίων"} · δείγμα ${ddmm(last.date)}${last.date.slice(0, 4) !== todayAthens().slice(0, 4) ? `/${last.date.slice(2, 4)}` : ""}`
    : "Χωρίς πρόσφατο δείγμα";
  const wx = w && w.sea != null ? [
    `🌊 ${r0(w.sea)}°${w.wave != null ? ` · κύμα ${w.wave.toFixed(1).replace(".", ",")} μ.` : ""}`,
    w.wind_bft != null && `🌬️ ${w.wind_bft} Bf ${WIND_DIR[Math.round((w.wind_dir || 0) / 45) % 8]}`,
    w.air != null && `${weatherOf(w.code, w.is_day ?? 1)[1]} ${r0(w.air)}°`,
  ].filter(Boolean).join(" · ") : "";
  // Facilities as pictures (the word stays as tooltip and for screen readers).
  const fac = (emoji, label) => `<span class="fac" title="${label}" role="img" aria-label="${label}">${emoji}</span>`;
  const has = (re) => (info.facilities || []).some((f) => re.test(f));
  const extras = [has(/WC/i) && fac("🚻", "WC"), has(/Ντους/i) && fac("🚿", "Ντους"), has(/Ναυαγοσ/i) && fac("🛟", "Ναυαγοσώστης"),
    info.shade && /Ομπρ|Δέντρ/i.test(info.shade) && fac("⛱", "Σκιά"), info.amea && fac("♿", "Πρόσβαση ΑμεΑ")].filter(Boolean).join("");
  return `<a class="row row-link" id="${esc(b.code)}" href="/paralies/${esc(b.code)}">
    <span class="row-main">
      ${kicker ? `<span class="row-kicker">${esc(kicker)}</span>` : ""}
      <span class="row-title">${esc(b.name)}${b.blue_flag ? ` <span class="pill c-blue">Γαλάζια Σημαία</span>` : ""}</span>
      <span class="row-sub${last && !last.ok ? " warn" : ""}">${esc(water)}</span>
      ${wx ? `<span class="row-sub">${esc(wx)}</span>` : ""}
      ${extras ? `<span class="facs">${extras}</span>` : ""}
    </span>
    <span class="chev">›</span>
  </a>`;
}

const dmy = (iso) => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "";

// Shorter labels for the Ministry's sample record fields.
const SAMPLE_LABELS = { "Κατάσταση Υδάτινης Επιφάνειας": "Θάλασσα", "Καιρικά φαινόμενα κατά τη δειγματοληψία": "Καιρός",
  "Βροχόπτωση την προηγούμενη μέρα της δειγματοληψίας": "Βροχή την προηγούμενη μέρα", "Διεύθυνση ανέμου": "Άνεμος",
  "Κατάλοιπα πίσσας": "Πίσσα", "Άλλα απορρίματα": "Άλλα απορρίμματα" };
const sampleValue = (v) => (/^ό?ο?χι$/i.test(v.replace(/Ό/g, "Ο")) ? "Όχι" : /^ναι$/i.test(v) ? "Ναι" : v);

function sampleRecord(smp) {
  const d = smp.details || {};
  const rows = [["E. coli / 100 ml", smp.ecoli], ["Εντερόκοκκοι / 100 ml", smp.entero],
    ...(d.fields || []).filter(([label]) => !/Escherichia|Enterococci/i.test(label))
      .map(([label, v]) => [SAMPLE_LABELS[label] || label, sampleValue(v)])];
  return `<dl class="kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(String(v))}</dd>`).join("")}</dl>`;
}

async function beachPage(db, code) {
  const b = (await db.prepare("SELECT * FROM beaches WHERE code = ?").bind(code).all()).results[0];
  if (!b) return null;
  const season = beachSeason();
  const samples = safeJson(b.samples) || [];
  const info = safeJson(b.info) || {};
  const w = season ? safeJson(b.weather) : null;
  const mun = MUNICIPALITIES.find((m) => m.slug === b.municipality);
  const last = samples[0];
  const status = (smp) => smp.ok ? "✅ Εντός ορίων" : "⚠️ Εκτός ορίων";
  const point = samples.map((x) => x.details?.point).find(Boolean);
  const maps = `https://www.google.com/maps/search/?api=1&query=${b.lat},${b.lon}`;
  const now = w && w.sea != null ? `<h2 class="section-head">Τώρα</h2><div class="group"><dl class="kv">
      <dt>Θάλασσα</dt><dd>${r0(w.sea)}°C</dd>
      ${w.wave != null ? `<dt>Κύμα</dt><dd>${w.wave.toFixed(1).replace(".", ",")} μ.</dd>` : ""}
      ${w.wind_bft != null ? `<dt>Άνεμος</dt><dd>${w.wind_bft} Bf ${WIND_DIR[Math.round((w.wind_dir || 0) / 45) % 8]}</dd>` : ""}
      ${w.air != null ? `<dt>Καιρός</dt><dd>${weatherOf(w.code, w.is_day ?? 1)[1]} ${r0(w.air)}°C</dd>` : ""}
    </dl></div>` : "";
  const lastBlock = last ? `<h2 class="section-head">Τελευταίος έλεγχος νερού</h2>
    <div class="group"><div class="row"><span class="row-main">
      <span class="row-title${last.ok ? "" : " warn"}">${status(last)}</span>
      <span class="row-sub">${dmy(last.date)}${last.details?.time ? ` · ${esc(last.details.time)}` : ""}</span>
    </span></div>${sampleRecord(last)}</div>` : `<p class="empty">Δεν υπάρχουν ακόμη δειγματοληψίες.</p>`;
  const history = samples.length > 1 ? `<h2 class="section-head">Προηγούμενοι έλεγχοι</h2><div class="group">
    ${samples.slice(1).map((smp) => `<details class="sample"><summary><span>${dmy(smp.date)}</span>
      <span class="${smp.ok ? "" : "warn"}">${status(smp)}</span><span class="muted">E. coli ${smp.ecoli} · Εντ. ${smp.entero}</span></summary>
      ${sampleRecord(smp)}</details>`).join("")}</div>` : "";
  const beachInfo = [["Είδος ακτής", info.type], ["Υποδομές", (info.facilities || []).join(", ")], ["Σκίαση", info.shade],
    ["Πρόσβαση ΑμεΑ", info.amea ? "Ναι" : "Όχι"], ["Σημείο δειγματοληψίας", point]].filter(([, v]) => v);
  const body = `
    <p class="banner">${[b.blue_flag ? "🔵 Γαλάζια Σημαία" : "", b.rating ? `${RATING_STARS[b.rating] || ""} ${esc(b.rating)}${b.rating_year ? ` (αξιολόγηση ${b.rating_year})` : ""}` : ""].filter(Boolean).join(" · ") || "Επίσημη ακτή κολύμβησης"}</p>
    ${now}
    ${lastBlock}
    ${history}
    <h2 class="section-head">Η παραλία</h2>
    <div class="group"><dl class="kv">${beachInfo.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
      <a class="row row-link" href="${esc(maps)}" rel="noopener" target="_blank"><span class="row-main"><span class="row-title">Οδηγίες στον χάρτη</span></span><span class="chev">↗</span></a></div>
    <p class="note">Στοιχεία δειγματοληψιών: <a href="https://bathingwaterprofiles.gr/el/monresrv/${esc(b.code)}" rel="noopener">Υπουργείο Περιβάλλοντος (bathingwaterprofiles.gr)</a>.
      «Εντός ορίων»: E. coli έως 500 και εντερόκοκκοι έως 200 ανά 100 ml. <a href="/paralies">Όλες οι παραλίες</a></p>`;
  return layout({ title: `${b.name} — Παραλία`, heading: b.name, sub: mun ? mun.name : "Παραλία", body, path: `/paralies/${b.code}`, active: "home",
    description: `Παραλία ${b.name}: ποιότητα νερού, τελευταίες δειγματοληψίες, θάλασσα και υποδομές.` });
}

async function beachesPage(db, dimos, filter) {
  const season = beachSeason();
  const { results } = await db.prepare("SELECT * FROM beaches ORDER BY municipality, lat DESC").all();
  const mun = MUNICIPALITIES.find((m) => m.slug === dimos);
  const blueOnly = filter === "blue";
  const rows = results.filter((b) => (!mun || b.municipality === mun.slug) && (!blueOnly || b.blue_flag));
  const groups = MUNICIPALITIES.map((m) => [m, rows.filter((b) => b.municipality === m.slug)])
    .filter(([, list]) => list.length)
    .map(([m, list]) => `<h2 class="section-head">${esc(m.name)}</h2><div class="group">${list.slice(0, 4).map((b) => beachRow(b, season)).join("")}</div>
      ${list.length > 4 ? `<details class="more"><summary>Δείτε άλλες ${list.length - 4} παραλίες</summary><div class="group">${list.slice(4).map((b) => beachRow(b, season)).join("")}</div></details>` : ""}`)
    .join("") || `<p class="empty">Δεν υπάρχουν ακόμη στοιχεία.</p>`;
  const flags = results.filter((b) => b.blue_flag).length;
  const lastDate = results.map((b) => (safeJson(b.samples) || [])[0]?.date).filter(Boolean).sort().pop();
  const chipItems = [["", "Όλες"], ...MUNICIPALITIES.map((m) => [m.slug, m.short])];
  const seas = results.map((b) => safeJson(b.weather)?.sea).filter((v) => typeof v === "number");
  const seaAvg = seas.length ? Math.round(seas.reduce((x, y) => x + y, 0) / seas.length) : null;
  const body = `
    <nav class="chips" aria-label="Δήμοι">${chipItems.map(([slug, label]) =>
      `<a class="chip" href="/paralies${slug ? `?dimos=${slug}` : ""}"${(mun?.slug || "") === slug && !blueOnly ? ' aria-current="page"' : ""}>${esc(label)}</a>`).join("")}
      ${flags ? `<a class="chip" href="/paralies?f=blue"${blueOnly ? ' aria-current="page"' : ""}>🔵 Γαλάζιες Σημαίες</a>` : ""}</nav>
    <div class="stat-hero">
      <span class="stat"><span class="strip-icon">🏖️</span><b>${results.length}</b><small>επίσημες ακτές</small></span>
      <span class="stat"><span class="strip-icon">🛡️</span><b>${flags}</b><small>Γαλάζιες Σημαίες</small></span>
      <span class="stat"><span class="strip-icon">🌊</span><b>${seaAvg != null ? `${seaAvg}°` : "—"}</b><small>θάλασσα τώρα</small></span>
    </div>
    <p class="banner">${lastDate ? `Τελευταίος έλεγχος νερού ${ddmm(lastDate)}/${lastDate.slice(2, 4)}. ` : ""}${season ? "Κολυμβητική περίοδος." : "Εκτός κολυμβητικής περιόδου: εμφανίζονται τα αποτελέσματα της τελευταίας περιόδου."}</p>
    ${groups}
    <p class="note">Ποιότητα νερού: δειγματοληψίες του <a href="https://bathingwaterprofiles.gr/" rel="noopener">Υπουργείου Περιβάλλοντος</a>
      (περίπου μία τον μήνα, Μάιο–Οκτώβριο). «Εντός ορίων» σημαίνει E. coli έως 500 και εντερόκοκκοι έως 200 ανά 100 ml.
      Τα αστέρια είναι η ετήσια αξιολόγηση της ακτής. Γαλάζιες Σημαίες: <a href="https://www.blueflag.gr/" rel="noopener">ΕΕΠΦ</a>.
      Θάλασσα &amp; καιρός: Open-Meteo. Ακολουθείτε πάντα τη σήμανση στην παραλία.</p>`;
  return layout({ title: "Παραλίες", heading: "Παραλίες", sub: "Νερό, Γαλάζιες Σημαίες, θάλασσα", body, path: "/paralies", active: "home",
    description: "Οι παραλίες της Αργολίδας: ποιότητα νερού, Γαλάζιες Σημαίες, θερμοκρασία θάλασσας και κύμα." });
}

// ---------- data ----------
function todayAthens(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d); // YYYY-MM-DD
}

// Pharmacy duties run 08:00 -> 08:00, so before 08:00 show the previous day's duty.
function dutyDayAthens() {
  return todayAthens(new Date(Date.now() - 8 * 3600e3));
}

async function loadCommon(db) {
  const [pharmacies, weather, detail, fire] = await Promise.all([
    db.prepare("SELECT * FROM pharmacies WHERE date = ? ORDER BY municipality, area, name").bind(dutyDayAthens()).all(),
    db.prepare("SELECT * FROM weather").all(),
    db.prepare("SELECT place, data FROM weather_detail").all(),
    db.prepare("SELECT day, level, image FROM fire_risk WHERE day >= ? ORDER BY day LIMIT 2").bind(todayAthens()).all(),
  ]);
  const details = Object.fromEntries(detail.results.map((r) => [r.place, safeJson(r.data)]));
  const pos = (p) => (WEATHER_ORDER.indexOf(p) + 1) || 99;
  const rows = weather.results.map((w) => ({ ...w, d: details[w.place] || null }))
    .sort((a, b) => pos(a.place) - pos(b.place));
  return { pharmacies: pharmacies.results, weather: rows, fire: fire.results };
}

function safeJson(s) {
  try { return JSON.parse(s); } catch { return null; }
}

// ---------- pages ----------
async function homePage(db) {
  const today = todayAthens();
  const hidden = [...QUIET, OUTAGE];
  const hiddenMarks = hidden.map(() => "?").join(",");
  const nowLocal = nowAthensIso();
  const since = new Date(Date.now() - 24 * 3600e3).toISOString().replace(/\.\d+Z$/, "Z");
  const [articles, events, alerts, nameday, outageCount, common, shows, announced, mountains, snowReports, photos, art] = await Promise.all([
    db.prepare(`SELECT * FROM articles WHERE status = 'published' AND category NOT IN (${hiddenMarks}) AND event_date IS NULL
                ORDER BY published_at DESC LIMIT 40`).bind(...hidden).all(),
    db.prepare(`SELECT *, (SELECT 1 FROM featured_events f WHERE f.article_id = articles.id AND f.until >= ?) AS featured FROM articles WHERE status = 'published' AND event_date >= ? AND event_date <= ?
                ORDER BY event_date, featured DESC, published_at LIMIT 80`).bind(today, today, addDays(today, 13)).all(),
    db.prepare(`SELECT * FROM articles WHERE status = 'published' AND category = ? AND published_at >= ?
                ORDER BY published_at DESC LIMIT 3`).bind(ALERT, since).all(),
    db.prepare("SELECT value FROM meta WHERE key = ?").bind(`nameday:${today}`).all(),
    db.prepare(`SELECT
        (SELECT COUNT(*) FROM power_outages WHERE end_iso >= ? AND substr(start_iso, 1, 10) <= ?) +
        (SELECT COUNT(*) FROM articles WHERE status = 'published' AND category = ? AND published_at >= ?) AS n`)
      .bind(nowLocal, today, OUTAGE, since).all(),
    loadCommon(db),
    db.prepare("SELECT * FROM shows WHERE date >= ? AND date <= ? ORDER BY date, time").bind(today, addDays(today, 13)).all(),
    db.prepare(`SELECT a.title, d.deadline, 'προθεσμία' AS kind FROM deadlines d JOIN articles a ON a.id = d.article_id
                WHERE a.status = 'published' AND a.category <> 'Εκδηλώσεις' AND d.deadline >= ?
                UNION ALL
                SELECT a.title, p.pay_date AS deadline, 'πληρωμή' AS kind FROM payments p JOIN articles a ON a.id = p.article_id
                WHERE a.status = 'published' AND p.pay_date >= ?
                ORDER BY deadline LIMIT 8`).bind(today, today).all(),
    mountainSeason() ? db.prepare("SELECT key, data FROM mountains").all() : { results: [] },
    mountainSeason() ? db.prepare("SELECT key, data FROM snow_reports").all() : { results: [] },
    db.prepare("SELECT name, url, artist, license FROM photos").all(), loadArt(db),
  ]);
  const alertIds = new Set(alerts.results.map((a) => a.id));
  // Front page news: the latest stories from every source (alerts and benefits have their own places).
  const latest = articles.results.filter((a) => !alertIds.has(a.id) && a.category !== BENEFITS).slice(0, 6);

  // A short overview: everything important on the first screen, the full list in the Ειδήσεις tab.
  const body = `<h1 class="sr-only">argolikes.gr — η Αργολίδα σήμερα</h1>
    ${WX_DEFS}${weatherHero(common.weather)}
    ${storiesRow(homeStories(common.weather, latest, alerts.results, deadlineItems(today, announced.results), mountains.results, snowReports.results, today, shows.results, photos.results, art))}
    ${alertBanner(alerts.results, true)}
    ${dashCards(common.pharmacies, outageCount.results[0]?.n || 0, deadlineItems(today, announced.results), today)}
    ${ruralStrip(today)}
    ${fireStrip(common.fire)}
    ${airStrip(common.weather)}
    ${eventsCalendar(events.results, today, shows.results, nameday.results[0]?.value)}
    <nav class="tiles tiles-4" aria-label="Περισσότερα">
      <a class="tile" href="/nea"><span>📰</span>Ειδήσεις</a>
      ${beachSeason() ? `<a class="tile" href="/paralies"><span>🏖️</span>Παραλίες</a>` : ""}
      ${mountainSeason() ? `<a class="tile" href="/vouna"><span>⛷️</span>Βουνό</a>` : ""}
      <a class="tile" href="/ekdromes"><span>🧭</span>Εκδρομές</a>
      <a class="tile" href="/sinema"><span>🎬</span>Σινεμά</a>
      <a class="tile" href="/xartis"><span>🗺️</span>Χάρτης</a>
      <a class="tile" href="/xrisima"><span>☎️</span>Χρήσιμα</a>
      <a class="tile" href="/odigos"><span>🏪</span>Οδηγός</a>
      <a class="tile" href="/douleies"><span>💼</span>Δουλειές</a>
      <a class="tile" href="https://asfales.gr" rel="noopener" target="_blank"><span>🛡️</span>Ανακλήσεις</a>
    </nav>
    <h2 class="section-head"><a href="/nea">Ειδήσεις ›</a></h2>
    ${latest.length ? `<div class="group headlines">${latest.map(headlineRow).join("")}
      <a class="row row-link more-row" href="/nea"><span class="row-main"><span class="row-title">Όλες οι ειδήσεις</span></span><span class="chev">›</span></a></div>
      <p class="note">Δικοί μας τίτλοι και περιλήψεις, με τη βοήθεια τεχνητής νοημοσύνης, και σύνδεσμος στην πηγή. <a href="/oroi">Πώς δουλεύουμε</a></p>`
      : `<p class="empty">Δεν υπάρχουν νέες ειδήσεις.</p>`}`;
  return layout({ body, active: "home", path: "/", head: jsonLd([
    { "@context": "https://schema.org", "@type": "WebSite", name: SITE.name, url: `${SITE.url}/`, inLanguage: "el" },
    { "@context": "https://schema.org", "@type": "NewsMediaOrganization", name: SITE.name, url: `${SITE.url}/`,
      logo: `${SITE.url}/icon-512.png`, email: SITE.contactEmail, areaServed: "Αργολίδα" }]) });
}

// Front-page stories (see stories.js): shapes the data the page already has.
function homeStories(weather, latest, alerts, deadlines, mountainRows, reportRows, today, shows = [], photoRows = [], art = { tmdb: {}, src: {} }) {
  const photoOf = Object.fromEntries(photoRows.map((p) => [p.name, p]));
  const photo = (name) => { if (!name) return {}; const p = photoOf[name]; return p ? { img: photoSrc(p.url), credit: `Φωτ.: ${p.artist || "Wikimedia Commons"}${p.license ? ` · ${p.license}` : ""}` } : {}; };
  // A news story gets the photo of its town (Commons, credited), else of its municipality's seat.
  const townPic = (a) => { const t = photo(a.place); return t.img ? t : photo(MUNICIPALITIES.find((m) => m.slug === a.municipality)?.town); };
  const seats = MUNICIPALITIES.map((m) => m.town);
  const w = weather.find((x) => seats.includes(x.place));
  const d = w?.d || {};
  const wx = w && { place: w.place, temp: r0(w.temp_c), label: weatherOf(w.code, d.is_day ?? 1, d.precip || 0)[0],
    max: r0(w.temp_max), min: r0(w.temp_min), code: w.code, precip: d.precip || 0, svg: wxIcon(w.code, d.is_day ?? 1, 220, d.precip || 0) };
  const live = Object.fromEntries(mountainRows.map((r) => [r.key, safeJson(r.data)]));
  const rep = Object.fromEntries(reportRows.map((r) => [r.key, safeJson(r.data)]));
  const snow = MOUNTAIN_INFO.map((m) => {
    const x = live[m.key] || {}, r = rep[m.key] || {};
    const coming = x.snowfall_3d_cm >= 1 ? Math.round(x.snowfall_3d_cm * 10) / 10 : 0;
    const has = r.lifts || r.snow_top_cm > 0 || r.snow_base_cm > 0 || x.snow_cm > 0;
    return (coming || has) && { name: m.name, coming, now: r.lifts ? `Λειτουργούν: ${r.lifts}` : "", ...photo(m.name) };
  }).filter(Boolean);
  const month = Number(today.slice(5, 7));
  const season = month >= 11 || month <= 3 ? "winter" : month >= 6 && month <= 9 ? "summer" : "all";
  const trips = EXCURSIONS.filter((e) => e.season === season || e.season === "all").map((e) => ({ ...e, ...photo(e.name) }))
    .sort((a, b) => (b.img ? 1 : 0) - (a.img ? 1 : 0));
  const shown = shows.filter((x) => x.date === today).map((x) => {
    const tm = art.tmdb[x.title], src = art.src[`${x.venue}\u0001${x.title}`];
    return { title: x.title, time: x.time, venue: VENUES.find((v) => v.key === x.venue)?.name || x.venue,
      ...(tm ? { img: `https://image.tmdb.org/t/p/w342${tm}`, credit: "Αφίσα: TMDB" } : src ? { img: src, credit: "Αφίσα: σελίδα της αίθουσας" } : {}) };
  });
  return pickStories({ wx, today, snow, trips, deadlines, shows: shown,
    news: latest.map((a) => ({ title: a.title, href: storyHref(a), sub: [a.place, timeAgo(a.published_at)].filter(Boolean).join(" · "), ...townPic(a) })),
    alerts: alerts.map((a) => ({ title: a.title, href: storyHref(a), sub: timeAgo(a.published_at), ...townPic(a) })) });
}

// Stories row under the weather, and a full-screen viewer (tap right/left, auto-advance, Esc to close).
function storiesRow(stories) {
  if (!stories.length) return "";
  return `<div class="stories" role="list" aria-label="Η μέρα σου">${stories.map((s, i) => `<button type="button" class="story-b sc-${s.color}" role="listitem" data-i="${i}">
      <span class="story-ring"><span class="story-ic">${s.slides[0].img ? `<img src="${esc(s.slides[0].img)}" alt="" loading="lazy">` : s.icon}</span></span><span class="story-l">${esc(s.label)}</span></button>`).join("")}</div>
  <div class="sv" id="sv" hidden role="dialog" aria-modal="true" aria-label="Η μέρα σου"><div class="sv-media"></div><div class="sv-bars"></div>
    <button type="button" class="sv-x" aria-label="Κλείσιμο">✕</button><div class="sv-body"></div>
    <button type="button" class="sv-tap sv-prev" aria-label="Προηγούμενο"></button><button type="button" class="sv-tap sv-next" aria-label="Επόμενο"></button></div>
  <script>(function(){var S=${JSON.stringify(stories).replace(/</g, "\\u003c")},v=document.getElementById("sv"),si=0,li=0,t;
    function e(x){return String(x).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
    function show(){var s=S[si],l=s.slides[li];v.className="sv sc-"+s.color;
      v.querySelector(".sv-bars").innerHTML=s.slides.map(function(_,k){return '<i class="'+(k<li?"done":k===li?"cur":"")+'"><b></b></i>'}).join("");
      var m=v.querySelector(".sv-media");m.innerHTML=l.img?'<img src="'+e(l.img)+'" alt="">'+(l.credit?'<small class="sv-cr">'+e(l.credit)+"</small>":""):l.svg?'<span class="sv-svg">'+l.svg+"</span>":l.glyph?'<span class="sv-blob b1"></span><span class="sv-blob b2"></span><span class="sv-blob b3"></span><span class="sv-glyph">'+l.glyph+"</span>":"";v.classList.toggle("has-img",!!l.img);
      v.querySelector(".sv-body").innerHTML='<span class="sv-tag">'+s.icon+" "+e(s.label)+"</span>"+(l.big?'<b class="sv-big">'+e(l.big)+"</b>":"")+
        '<h2 class="sv-h">'+e(l.title).split(" ").map(function(w,k){return '<span style="--k:'+k+'">'+w+"</span>"}).join(" ")+'</h2><p class="sv-s">'+e(l.sub||"")+"</p>"+
        (l.href?'<a class="sv-go" href="'+e(l.href)+'">Δείτε ›</a>':"");clearTimeout(t);t=setTimeout(next,5000)}
    function next(){var s=S[si];if(li<s.slides.length-1)li++;else if(si<S.length-1){si++;li=0}else return close();show()}
    function prev(){if(li>0)li--;else if(si>0){si--;li=S[si].slides.length-1}show()}
    function close(){clearTimeout(t);v.hidden=true;document.body.style.overflow=""}
    document.querySelectorAll(".story-b").forEach(function(b){b.onclick=function(){si=+b.dataset.i;li=0;v.hidden=false;document.body.style.overflow="hidden";show();b.classList.add("seen")}});
    v.querySelector(".sv-next").onclick=next;v.querySelector(".sv-prev").onclick=prev;v.querySelector(".sv-x").onclick=close;
    addEventListener("keydown",function(k){if(v.hidden)return;if(k.key==="Escape")close();if(k.key==="ArrowRight")next();if(k.key==="ArrowLeft")prev()})})()</script>`;
}

// One headline: category, title, place and time. Used on the front page.
function headlineRow(a) {
  const c = `c-${CAT_COLOR[a.category] || "gray"}`;
  return `<a class="row row-link" href="${storyHref(a)}"${linkAttrs(a)}>
    <span class="row-main"><span class="row-kicker hl-cat ${c}">${esc(a.category || "Νέα")}</span>
      <span class="row-title">${esc(a.title)}</span>
      <span class="row-sub">${esc([a.place, timeAgo(a.published_at)].filter(Boolean).join(" · "))}</span></span>
    <span class="chev">›</span></a>`;
}

// The Ειδήσεις tab: the full latest-news list (what the front page used to show).
async function newsPage(db) {
  const quiet = QUIET.map(() => "?").join(",");
  const hidden = [...QUIET, OUTAGE];
  const hiddenMarks = hidden.map(() => "?").join(",");
  const [articles, quietRows] = await Promise.all([
    db.prepare(`SELECT * FROM articles WHERE status = 'published' AND category NOT IN (${hiddenMarks})
                ORDER BY published_at DESC LIMIT 40`).bind(...hidden).all(),
    db.prepare(`SELECT * FROM articles WHERE status = 'published' AND category IN (${quiet})
                ORDER BY published_at DESC LIMIT 12`).bind(...QUIET).all(),
  ]);
  const [lead, ...rest] = articles.results;
  const body = `
    ${catChips(null, true)}
    <a class="strip" href="/evdomada"><span class="strip-icon">🗞️</span>
      <span class="strip-text">Η εβδομάδα στην Αργολίδα<small>Τα σημαντικότερα 7 ημερών</small></span><span class="chev">›</span></a>
    ${lead ? leadCard(lead) : `<p class="empty">Δεν υπάρχουν ακόμη ειδήσεις. Η πρώτη ενημέρωση έρχεται σύντομα.</p>`}
    ${rest.length ? `<div class="feed">${rest.map(card).join("")}</div>` : ""}
    <a class="more-link" href="/kat/ola">Όλες οι ειδήσεις, με τις παλαιότερες ›</a>
    ${quietSection(quietRows.results)}`;
  return layout({ title: "Ειδήσεις", heading: "Ειδήσεις", sub: "Αργολίδα", body, path: "/nea", active: "news",
    description: "Οι τελευταίες ειδήσεις από όλη την Αργολίδα, ανά κατηγορία." });
}

async function dutiesPage(db, mun) {
  const today = todayAthens();
  const nextDay = addDays(dutyDayAthens(), 1);
  const [{ pharmacies }, geo, tomorrowRows] = await Promise.all([loadCommon(db), db.prepare("SELECT name, lat, lon FROM geo WHERE lat IS NOT NULL").all(),
    db.prepare("SELECT * FROM pharmacies WHERE date = ? ORDER BY municipality, area, name").bind(nextDay).all()]);
  // Tomorrow's duty (from 08:00), so people see who opens in the morning before the night ends.
  const tomorrow = tomorrowRows.results.filter((p) => !mun || p.municipality === mun.slug);
  const tomorrowHtml = tomorrow.length ? `<h2 class="section-head">Αύριο · ${esc(longDate(nextDay))}</h2>
    <p class="note">Εφημερεύουν από τις 08:00 το πρωί.</p>
    ${MUNICIPALITIES.filter((m) => tomorrow.some((p) => p.municipality === m.slug)).map((m) => `<h3 class="sub-head">${esc(m.name)}</h3>
      <div class="group">${tomorrow.filter((p) => p.municipality === m.slug).map((p) => pharmacyRow({ ...p, later: true })).join("")}</div>`).join("")}` : "";
  const at = Object.fromEntries(geo.results.map((g) => [g.name, [g.lat, g.lon]]));
  const located = pharmacies.map((p) => ({ p, c: at[`${p.address}|${p.area}`] || at[p.area] })).filter((x) => x.c);
  // Only municipalities with a pharmacy on duty today are listed; empty ones are left out.
  const withDuty = MUNICIPALITIES.filter((m) => pharmacies.some((p) => p.municipality === m.slug));
  const shown = mun ? withDuty.filter((m) => m.slug === mun.slug) : withDuty;
  const groups = shown.map((m) => `<h2 class="section-head">${esc(m.name)}</h2>
      <div class="group">${pharmacies.filter((p) => p.municipality === m.slug).map(pharmacyRow).join("")}</div>`).join("")
    || `<div class="group"><p class="row muted">Δεν υπάρχουν στοιχεία για σήμερα.</p></div>`;
  const hero = pharmacies.length ? `<div class="duty-hero glass"><span class="duty-icon"><span class="strip-icon">💊</span></span>
      <span class="duty-txt"><b>${pharmacies.length}</b><span>φαρμακεία εφημερεύουν σήμερα</span></span>
      <span class="duty-muns">${withDuty.map((m) => `<span>${esc(m.short || m.name)} <b>${pharmacies.filter((p) => p.municipality === m.slug).length}</b></span>`).join("")}</span></div>` : "";
  const body = `
    ${hero}
    ${chips(mun?.slug ?? "all", withDuty)}
    <p class="banner">Στοιχεία από τον <a href="https://fsargolidas.gr/efimeries-farmakeion/" rel="noopener">Φαρμακευτικό Σύλλογο Αργολίδας</a>.
      Επιβεβαιώστε τηλεφωνικά πριν μετακινηθείτε.</p>
    ${located.length ? `<button type="button" class="primary-btn near-btn" id="near-btn">📍 Τα πιο κοντινά σε μένα</button>
    <div id="near" hidden><h2 class="section-head">Πιο κοντά σας</h2><div class="group" id="near-list">
      ${located.map(({ p, c }) => pharmacyRow(p).replace('<div class="row">', `<div class="row" data-lat="${c[0]}" data-lon="${c[1]}">`)).join("")}</div>
      <p class="note">Απόσταση σε ευθεία γραμμή. Η τοποθεσία σας χρησιμοποιείται μόνο στη συσκευή σας και δεν αποστέλλεται.</p></div>
    <script>
    document.getElementById("near-btn").onclick=function(){var b=this;
      if(!navigator.geolocation){b.textContent="Η τοποθεσία δεν υποστηρίζεται";return}
      b.textContent="Εντοπισμός…";
      navigator.geolocation.getCurrentPosition(function(pos){
        var la=pos.coords.latitude,lo=pos.coords.longitude,list=document.getElementById("near-list"),R=Math.PI/180;
        var rows=[].slice.call(list.children).map(function(r){var a=+r.dataset.lat,o=+r.dataset.lon;
          var x=(o-lo)*R*Math.cos((a+la)/2*R),y=(a-la)*R;return {r:r,d:Math.sqrt(x*x+y*y)*6371}});
        rows.sort(function(p,q){return p.d-q.d}).forEach(function(x,i){x.r.hidden=i>4;
          var k=x.r.querySelector(".row-kicker");if(k&&!k.dataset.d){k.dataset.d=1;k.textContent=x.d.toFixed(1).replace(".",",")+" χλμ · "+k.textContent}
          list.appendChild(x.r)});
        document.getElementById("near").hidden=false;b.hidden=true;
        document.getElementById("near").scrollIntoView({behavior:"smooth"});
      },function(){b.textContent="Δεν δόθηκε άδεια τοποθεσίας"},{timeout:10000,maximumAge:300000});
    };
    </script>` : ""}
    ${groups}
    ${tomorrowHtml}
    ${dutyTownLinks()}
    <p class="note">Νοσοκομεία, κέντρα υγείας και τηλέφωνα ανάγκης: <a href="/ektakta#nosokomeia">Έκτακτα ›</a></p>`;
  return layout({ title: "Εφημερεύοντα φαρμακεία Αργολίδας", heading: "Εφημερίες", sub: longDate(today), body, active: "duties",
    path: "/efimeries", description: "Εφημερεύοντα φαρμακεία σήμερα σε όλη την Αργολίδα, με διεύθυνση, ωράριο και τηλέφωνο." });
}

// Towns with their own pharmacy page (/efimeries/<slug>): name, municipality.
const DUTY_TOWNS = [["Άργος", "argous-mykinon"], ["Ναύπλιο", "nafplieon"], ["Κρανίδι", "ermionidas"], ["Πόρτο Χέλι", "ermionidas"],
  ["Ερμιόνη", "ermionidas"], ["Λυγουριό", "epidavrou"], ["Αρχαία Επίδαυρος", "epidavrou"], ["Νέα Επίδαυρος", "epidavrou"],
  ["Τολό", "nafplieon"], ["Νέα Κίος", "argous-mykinon"], ["Κουτσοπόδι", "argous-mykinon"], ["Κιβέρι", "argous-mykinon"],
  ["Δρέπανο", "nafplieon"], ["Ίρια", "nafplieon"], ["Μύλοι", "argous-mykinon"], ["Αχλαδόκαμπος", "argous-mykinon"]];

function dutyTownLinks(current = "") {
  return `<h2 class="section-head">Εφημερίες ανά περιοχή</h2>
    <nav class="chips wrap" aria-label="Εφημερίες ανά περιοχή">${DUTY_TOWNS.map(([n]) => `<a class="chip" href="/efimeries/${slugGr(n)}"${n === current ? ' aria-current="page"' : ""}>${esc(n)}</a>`).join("")}</nav>`;
}

async function townDutiesPage(db, [town, munSlug]) {
  const today = todayAthens();
  const { pharmacies } = await loadCommon(db);
  const here = pharmacies.filter((p) => p.area === town);
  const near = pharmacies.filter((p) => p.municipality === munSlug && p.area !== town);
  const mun = MUN_BY_SLUG[munSlug];
  const body = `
    <p class="banner">Στοιχεία από τον <a href="https://fsargolidas.gr/efimeries-farmakeion/" rel="noopener">Φαρμακευτικό Σύλλογο Αργολίδας</a>.
      Επιβεβαιώστε τηλεφωνικά πριν μετακινηθείτε.</p>
    <h2 class="section-head">${esc(town)} — σήμερα</h2>
    <div class="group">${here.map(pharmacyRow).join("") || `<p class="row muted">Σήμερα δεν εφημερεύει φαρμακείο στην περιοχή ${esc(town)}.</p>`}</div>
    ${near.length ? `<h2 class="section-head">Κοντά: ${esc(mun?.name || "")}</h2><div class="group">${near.map(pharmacyRow).join("")}</div>` : ""}
    <a class="more-link" href="/efimeries">Όλη η Αργολίδα ›</a>
    ${dutyTownLinks(town)}
    <p class="note">Νοσοκομεία, κέντρα υγείας και τηλέφωνα ανάγκης: <a href="/ektakta#nosokomeia">Έκτακτα ›</a></p>`;
  return layout({ title: `Εφημερεύοντα φαρμακεία ${town} σήμερα`, heading: `Εφημερίες ${town}`, sub: longDate(today), body,
    active: "duties", path: `/efimeries/${slugGr(town)}`,
    description: `Ποιο φαρμακείο εφημερεύει σήμερα στο ${town} Αργολίδας: διεύθυνση, ωράριο και τηλέφωνο, ενημερωμένα κάθε μέρα.` });
}

async function outagesPage(db) {
  const today = todayAthens();
  const since = new Date(Date.now() - 14 * 86400e3).toISOString().replace(/\.\d+Z$/, "Z");
  const [power, notices, tests] = await Promise.all([
    db.prepare("SELECT * FROM power_outages WHERE end_iso >= ? ORDER BY start_iso LIMIT 60").bind(nowAthensIso()).all(),
    db.prepare(`SELECT * FROM articles WHERE status = 'published' AND category = ? AND published_at >= ?
                ORDER BY published_at DESC LIMIT 30`).bind(OUTAGE, since).all(),
    db.prepare(`SELECT * FROM water_tests t WHERE id IN (
                  SELECT id FROM water_tests WHERE provider = t.provider ORDER BY published_at DESC LIMIT 4)
                ORDER BY provider, published_at DESC`).all(),
  ]);
  const byProvider = {};
  for (const t of tests.results) (byProvider[t.provider] ||= []).push(t);
  const body = `
    <h2 class="section-head">Ρεύμα — προγραμματισμένες διακοπές</h2>
    <div class="group">${power.results.length ? power.results.map(powerRow).join("") :
      `<p class="row muted">Δεν υπάρχουν προγραμματισμένες διακοπές ρεύματος στην Αργολίδα.</p>`}</div>
    <p class="note">Πηγή: <a href="https://siteapps.deddie.gr/Outages2Public/" rel="noopener">ΔΕΔΔΗΕ</a>. Για βλάβη ρεύματος: <a href="tel:11500">11500</a>.</p>

    <h2 class="section-head">Νερό &amp; ρεύμα — ανακοινώσεις</h2>
    <div class="group">${notices.results.length ? notices.results.map(noticeRow).join("") :
      `<p class="row muted">Καμία ανακοίνωση διακοπής τις τελευταίες 14 ημέρες.</p>`}</div>
    <p class="note">Από ΔΕΥΑ Άργους-Μυκηνών, ΔΕΥΑ Ναυπλιέων, ΔΕΥΑ Ερμιονίδας, Δήμο Ερμιονίδας, τοπικά και πανελλαδικά ειδησεογραφικά sites (μέσω Google News). Η πηγή κάθε ανακοίνωσης αναφέρεται δίπλα της.</p>

    <h2 class="section-head">Ποιότητα νερού — τελευταίες αναλύσεις</h2>
    ${Object.keys(byProvider).length ? Object.entries(byProvider).map(([provider, rows]) => `
      <p class="sub-head">${esc(provider)}</p>
      <div class="group">${rows.map((t) => `<a class="row row-link" href="${safeUrl(t.url)}" rel="noopener" target="_blank">
        <span class="row-main"><span class="row-title">${esc(t.title)}</span>
        <span class="row-sub">${esc(shortDateTime(t.published_at))}</span></span><span class="chev">↗</span></a>`).join("")}</div>`).join("") :
      `<div class="group"><p class="row muted">Δεν έχουν βρεθεί ακόμη αναλύσεις.</p></div>`}
    <p class="note">Οι αναλύσεις είναι έγγραφα των ΔΕΥΑ. Για ερμηνεία των αποτελεσμάτων απευθυνθείτε στην ΔΕΥΑ της περιοχής σας.</p>`;
  return layout({ title: "Νερό & ρεύμα", heading: "Έκτακτα", sub: longDate(today), body: alertsSwitch("diakopes") + body, active: "alerts" });
}

function termsPage() {
  const body = `
    <div class="group prose">
      <h3>Πώς γράφονται οι ειδήσεις</h3>
      <p>Παρακολουθούμε δημόσιες ανακοινώσεις των δήμων και φορέων της Αργολίδας και ειδήσεις τοπικών μέσων.
      Για κάθε είδηση γράφουμε <strong>δικό μας τίτλο και μια σύντομη περίληψη μίας ή δύο προτάσεων</strong>,
      με τη βοήθεια τεχνητής νοημοσύνης (Google Gemini), και ο σύνδεσμος οδηγεί στο πρωτότυπο άρθρο με το όνομα της πηγής.
      Δεν αναδημοσιεύουμε κείμενα ή φωτογραφίες. Κάθε περίληψη ελέγχεται αυτόματα ώστε να μην επαναλαμβάνει φράσεις της πηγής.
      Δεν δημοσιεύουμε άρθρα γνώμης, πολιτικές δηλώσεις ή αγγελίες θανάτου.</p>
      <p>Οι περιλήψεις μπορεί να περιέχουν λάθη. Για πλήρη ενημέρωση διαβάστε το πρωτότυπο.
      Δεν δημοσιεύουμε ονόματα ιδιωτών σε αστυνομικές ειδήσεις, ατυχήματα ή θέματα υγείας.</p>
    </div>
    <h2 class="section-head">Πηγές ειδήσεων &amp; ανακοινώσεων</h2>
    <div class="group">${SOURCES.map((s) => `<a class="row row-link" href="${esc(s.url)}" rel="noopener">
      <span class="row-main"><span class="row-title">${esc(s.name)}</span></span><span class="chev">›</span></a>`).join("")}</div>
    <h2 class="section-head">Άλλα δεδομένα</h2>
    <div class="group">
      <a class="row row-link" href="https://fsargolidas.gr/" rel="noopener"><span class="row-main"><span class="row-title">Εφημερίες φαρμακείων</span><span class="row-sub">Φαρμακευτικός Σύλλογος Αργολίδας</span></span><span class="chev">›</span></a>
      <a class="row row-link" href="https://open-meteo.com/" rel="noopener"><span class="row-main"><span class="row-title">Καιρός</span><span class="row-sub">Open-Meteo (CC BY 4.0)</span></span><span class="chev">›</span></a>
      <a class="row row-link" href="https://siteapps.deddie.gr/Outages2Public/" rel="noopener"><span class="row-main"><span class="row-title">Διακοπές ρεύματος</span><span class="row-sub">ΔΕΔΔΗΕ</span></span><span class="chev">›</span></a>
      <a class="row row-link" href="https://www.seismicportal.eu/" rel="noopener"><span class="row-main"><span class="row-title">Σεισμοί</span><span class="row-sub">EMSC</span></span><span class="chev">›</span></a>
      <a class="row row-link" href="https://civilprotection.gov.gr/xartis" rel="noopener"><span class="row-main"><span class="row-title">Κίνδυνος πυρκαγιάς &amp; 112</span><span class="row-sub">Πολιτική Προστασία, μέσω ειδήσεων</span></span><span class="chev">›</span></a>
      <a class="row row-link" href="https://www.eortologio.gr/" rel="noopener"><span class="row-main"><span class="row-title">Εορτολόγιο</span><span class="row-sub">eortologio.gr</span></span><span class="chev">›</span></a>
    </div>
    <div class="group prose">
      <h3>Διορθώσεις &amp; αφαίρεση</h3>
      <p>Αν είστε εκδότης ή αναφέρεστε σε κάποια είδηση και θέλετε διόρθωση ή αφαίρεση, γράψτε στο
      <a href="mailto:${esc(SITE.contactEmail)}">${esc(SITE.contactEmail)}</a>.</p>
      <h3>Στοιχεία παρόχου</h3>
      <p>${[SITE.owner, SITE.address, SITE.vat && `ΑΦΜ ${SITE.vat}`, SITE.taxOffice && `ΔΟΥ ${SITE.taxOffice}`]
        .filter(Boolean).map(esc).join(" · ") || esc(SITE.name)}<br>
      Email: <a href="mailto:${esc(SITE.contactEmail)}">${esc(SITE.contactEmail)}</a>${SITE.phone ? ` · Τηλ. ${esc(SITE.phone)}` : ""}</p>
      <h3>Απόρρητο</h3>
      <p><b>Υπεύθυνος επεξεργασίας</b> είναι ο πάροχος παραπάνω. Για ό,τι αφορά τα δεδομένα σας γράψτε στο
      <a href="mailto:${esc(SITE.contactEmail)}">${esc(SITE.contactEmail)}</a>.</p>
      <p>Δεν χρησιμοποιούμε cookies ούτε διαφημιστικούς ιχνηλάτες. Μετράμε μόνο συνολικά νούμερα ανά ημέρα
      (πόσες φορές άνοιξε κάθε σελίδα, από ποιο site ήρθαν οι επισκέπτες, κινητό ή υπολογιστής, και πόσες φορές πατήθηκαν σύνδεσμοι προς άλλα sites ή προς επιχειρήσεις του οδηγού), χωρίς cookies,
      χωρίς διεύθυνση IP και χωρίς τρόπο να αναγνωριστεί κάποιος. Στη συσκευή σας
      (και μόνο εκεί) κρατάμε τις επιλογές σας: φωτεινό/σκούρο θέμα, περιοχή καιρού, θέματα ειδοποιήσεων και, αν πατήσετε «📍 Η περιοχή μου»,
      την κατά προσέγγιση θέση σας. Η θέση δεν στέλνεται σε εμάς.</p>
      <p><b>Ειδοποιήσεις:</b> αν τις ενεργοποιήσετε, κρατάμε μόνο τη διεύθυνση ειδοποίησης του browser σας, ώστε να σας
      στέλνουμε τα θέματα που επιλέξατε. Τη διαγράφουμε όταν τις απενεργοποιήσετε. Βάση: η συγκατάθεσή σας.</p>
      <p><b>Φόρμες:</b> ό,τι στέλνετε από το «Στείλτε μας είδηση», το «Στείλτε μας εκδήλωση» ή τη φόρμα του Οδηγού επιχειρήσεων το βλέπει μόνο η ομάδα
      του site, για να σας απαντήσει. Τα στοιχεία επικοινωνίας δεν δημοσιεύονται. Για να μη γίνεται κατάχρηση κρατάμε
      ένα μη αναστρέψιμο αποτύπωμα (hash) της διεύθυνσης IP, όχι την ίδια τη διεύθυνση. Βάση: το αίτημά σας και το
      έννομο συμφέρον μας για την προστασία από spam. Διαγράφονται αυτόματα από τη βάση μας μετά από 12 μήνες.
      Αντίγραφο έρχεται και στο email μας (Google Gmail).</p>
      <p><b>Πού φυλάσσονται:</b> στην Cloudflare (φιλοξενία και βάση δεδομένων), που μπορεί να επεξεργάζεται δεδομένα
      και εκτός ΕΕ με τις εγγυήσεις του GDPR (πλαίσιο ΕΕ-ΗΠΑ και τυποποιημένες ρήτρες). Η τεχνητή νοημοσύνη (Google Gemini)
      λαμβάνει μόνο δημόσια κείμενα ανακοινώσεων, ποτέ δεδομένα αναγνωστών.</p>
      <p><b>Τα δικαιώματά σας:</b> πρόσβαση, διόρθωση, διαγραφή, περιορισμός, εναντίωση και ανάκληση συγκατάθεσης,
      με ένα email στη διεύθυνση παραπάνω. Μπορείτε επίσης να υποβάλετε καταγγελία στην
      <a href="https://www.dpa.gr/" rel="noopener">Αρχή Προστασίας Δεδομένων Προσωπικού Χαρακτήρα</a>.</p>
      <h3>Πνευματικά δικαιώματα</h3>
      <p>Οι ειδήσεις ανήκουν στις πηγές τους· εδώ υπάρχουν μόνο δικοί μας τίτλοι, σύντομες περιλήψεις και σύνδεσμος.
      Τα κείμενα, το όνομα και το λογότυπο του argolikes.gr δεν επιτρέπεται να αναδημοσιεύονται χωρίς άδεια.
      Το ίδιο ισχύει και για τον κώδικα του site.</p>
    </div>`;
  return layout({ title: "Πληροφορίες", heading: "Πληροφορίες", sub: "Πηγές, όροι & απόρρητο", body, path: "/oroi", active: "info" });
}

function notFoundPage() {
  return layout({ title: "Δεν βρέθηκε", heading: "Δεν βρέθηκε", body: `<p class="empty">Η σελίδα δεν υπάρχει. <a href="/">Αρχική ›</a></p>` });
}

// One story: our title + summary, with the source named and linked. No text or photos from the source.
async function articlePage(db, id) {
  const { results } = await db.prepare("SELECT * FROM articles WHERE id = ? AND status = 'published'").bind(id).all();
  const a = results[0];
  if (!a) return null;
  const more = await db.prepare(`SELECT * FROM articles WHERE status = 'published' AND category = ? AND id <> ?
                                 ORDER BY published_at DESC LIMIT 5`).bind(a.category, a.id).all();
  const slug = CAT_SLUG[a.category];
  const body = `
    <article class="story">
      <div class="card-top">${pill(a)}${meta(a)}</div>
      <h1 class="story-title">${esc(a.title)}</h1>
      <p class="story-date">${esc(shortDateTime(a.published_at))}${a.event_date ? ` · Εκδήλωση: ${esc(a.event_date.split("-").reverse().join("/"))}` : ""}</p>
      <p class="story-text">${esc(abstract(a.summary))}</p>
      <a class="source-btn" href="${safeUrl(a.url)}" rel="noopener nofollow" target="_blank">
        <span><span class="source-k">Πηγή</span><b>${esc(a.source_name)}</b></span><span class="nowrap">Πρωτότυπο ↗</span></a>
      <p class="note">Ο τίτλος και η περίληψη είναι δικά μας, γραμμένα με τη βοήθεια τεχνητής νοημοσύνης από την είδηση της πηγής.
        Για πλήρη ενημέρωση διαβάστε το πρωτότυπο. <a href="/oroi">Πώς δουλεύουμε</a></p>
      <div class="story-actions">
        <button type="button" class="share-btn" onclick="shareStory(this)" data-title="${esc(a.title)}">Κοινοποίηση</button>
        <a class="report-link" href="mailto:${esc(SITE.contactEmail)}?subject=${encodeURIComponent(`Λάθος στην είδηση: ${a.title}`)}&body=${encodeURIComponent(`${SITE.url}${storyUrl(a)}\n\nΤι είναι λάθος:\n`)}">Αναφορά λάθους</a>
      </div>
      ${MUN_BY_SLUG[a.municipality] ? `<p class="note">Περισσότερα για <a href="/dimos/${a.municipality}">${esc(MUN_BY_SLUG[a.municipality].name)} ›</a></p>` : ""}
    </article>
    ${more.results.length ? `<h2 class="section-head">Περισσότερα: ${esc(a.category)}</h2>
      <div class="feed">${more.results.map(card).join("")}</div>
      ${slug ? `<a class="more-link" href="/kat/${slug}">Όλες οι ειδήσεις: ${esc(a.category)} ›</a>` : ""}` : ""}
    <script>function shareStory(b){var u=location.href,t=b.dataset.title;if(navigator.share){navigator.share({title:t,url:u}).catch(function(){})}
      else if(navigator.clipboard){navigator.clipboard.writeText(u).then(function(){b.textContent="Ο σύνδεσμος αντιγράφηκε"})}}</script>`;
  const ld = indexable(a) ? jsonLd([
    { "@context": "https://schema.org", "@type": "NewsArticle", headline: a.title.slice(0, 110), description: abstract(a.summary),
      datePublished: a.published_at, dateModified: a.published_at, inLanguage: "el", mainEntityOfPage: `${SITE.url}${storyUrl(a)}`,
      image: [`${SITE.url}/og-image.png`], isBasedOn: a.url,
      author: { "@type": "Organization", name: SITE.name, url: SITE.url },
      publisher: { "@type": "Organization", name: SITE.name, logo: { "@type": "ImageObject", url: `${SITE.url}/icon-512.png` } } },
    ...(a.event_date ? [{ "@context": "https://schema.org", "@type": "Event", name: a.title, startDate: a.event_date,
      description: abstract(a.summary), eventStatus: "https://schema.org/EventScheduled", eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      location: { "@type": "Place", name: a.place || MUN_BY_SLUG[a.municipality]?.short || "Αργολίδα",
        address: { "@type": "PostalAddress", addressLocality: a.place || MUN_BY_SLUG[a.municipality]?.short || "Αργολίδα", addressRegion: "Αργολίδα", addressCountry: "GR" } },
      organizer: { "@type": "Organization", name: a.source_name, url: a.url } }] : []),
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Αρχική", item: `${SITE.url}/` },
      ...(slug ? [{ "@type": "ListItem", position: 2, name: a.category, item: `${SITE.url}/kat/${slug}` }] : []),
      { "@type": "ListItem", position: slug ? 3 : 2, name: a.title } ] },
  ]) : "";
  return layout({ title: a.title, description: a.summary, path: storyUrl(a), ogType: "article", body, active: "news",
    head: ld, noindex: !indexable(a) });
}

// ---------- Εκδηλώσεις ----------
function addDays(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

async function eventsPage(db, mun) {
  const today = todayAthens();
  const { results } = await db.prepare(`SELECT *, (SELECT 1 FROM featured_events f WHERE f.article_id = articles.id AND f.until >= ?) AS featured FROM articles WHERE status = 'published' AND event_date >= ?
                                        ${mun ? "AND municipality = ?" : ""} ORDER BY event_date, featured DESC, published_at LIMIT 100`)
    .bind(...(mun ? [today, today, mun.slug] : [today, today])).all();
  const tomorrow = addDays(today, 1), week = addDays(today, 7);
  const groups = [["Σήμερα", (d) => d === today], ["Αύριο", (d) => d === tomorrow],
    ["Επόμενες 7 ημέρες", (d) => d > tomorrow && d <= week], ["Αργότερα", (d) => d > week]];
  const sections = groups.map(([label, test]) => {
    const rows = results.filter((e) => test(e.event_date));
    // Today and tomorrow as a timeline (articles carry a date, not a time); further ahead with the date card.
    const near = label === "Σήμερα" || label === "Αύριο";
    return rows.length ? `<h2 class="section-head">${label}</h2><div class="group${near ? " ev-timeline" : ""}">${rows.map((e) => eventRow(e, near)).join("")}</div>` : "";
  }).join("");
  const items = [["all", "/ekdiloseis", "Όλοι οι δήμοι"], ...MUNICIPALITIES.map((m) => [m.slug, `/ekdiloseis?dimos=${m.slug}`, m.short])];
  const body = `
    <a class="strip strip-teal" href="/imerologio"><span class="strip-icon">📅</span>
      <span class="strip-text">Ημερολόγιο χρονιάς<small>Αργίες, γιορτές, πότε κλείνουν και ανοίγουν τα σχολεία</small></span><span class="chev">›</span></a>
    <a class="strip strip-pink" href="/sinema"><span class="strip-icon">🎬</span>
      <span class="strip-text">Σινεμά &amp; θέατρο<small>Ταινίες και παραστάσεις σε Άργος, Ναύπλιο, Επίδαυρο</small></span><span class="chev">›</span></a>
    <a class="strip" href="/ekdromes"><span class="strip-icon">🧭</span>
      <span class="strip-text">Εκδρομές<small>Ιδέες κοντά στην Αργολίδα, και με παιδιά</small></span><span class="chev">›</span></a>
    <nav class="chips" aria-label="Δήμοι">${items.map(([key, href, label]) =>
      `<a href="${href}" class="chip"${key === (mun?.slug ?? "all") ? ' aria-current="page"' : ""}>${esc(label)}</a>`).join("")}</nav>
    ${sections || `<p class="empty">Δεν υπάρχουν προγραμματισμένες εκδηλώσεις${mun ? " σε αυτόν τον δήμο" : ""}.</p>`}
    <a class="strip" href="/steile-ekdilosi"><span class="strip-icon">📣</span>
      <span class="strip-text">Οργανώνετε εκδήλωση;<small>Στείλτε τη μας, τη δημοσιεύουμε δωρεάν</small></span><span class="chev">›</span></a>
    <a class="more-link" href="/kat/ekdiloseis">Παλαιότερες εκδηλώσεις ›</a>`;
  return layout({ title: "Εκδηλώσεις", heading: "Εκδηλώσεις", sub: "Τι γίνεται στην Αργολίδα", body,
    path: mun ? `/ekdiloseis?dimos=${mun.slug}` : "/ekdiloseis", active: "events" });
}

// ---------- Ημερολόγιο χρονιάς ----------
// Twelve months from the current one: public holidays, feasts with namedays, school dates and our events.
const CAL_ICON = { argia: "🔴", sxoleio: "🎒", topiki: "📍", magazia: "🛍️", giorti: "⛪", allo: "🕐", news: "📢" };
async function yearCalendarPage(db) {
  const today = todayAthens();
  const [y0, m0] = today.split("-").map(Number);
  const end = new Date(Date.UTC(y0 + 1, m0 - 1, 0)).toISOString().slice(0, 10); // last day of the 12th month
  const start = today.slice(0, 8) + "01";
  const { results: events } = await db.prepare(`SELECT * FROM articles WHERE status = 'published' AND event_date >= ? AND event_date <= ?
                                                 ORDER BY event_date, published_at LIMIT 300`).bind(today, end).all();
  // Plays, films, concerts, festival performances up to a year ahead: one row per title + venue + day.
  const { results: showRows } = await db.prepare("SELECT * FROM shows WHERE date >= ? AND date <= ? ORDER BY date, time")
    .bind(today, end).all();
  const shows = [];
  for (const x of showRows) {
    const g = shows.find((y) => y.date === x.date && y.title === x.title && y.venue === x.venue);
    g ? g.times.push(x.time) : shows.push({ ...x, times: [x.time] });
  }
  const venueBy = Object.fromEntries(VENUES.map((v) => [v.key, v]));
  // Dates announced in the news (elections, school closures...): one row per date and label.
  const { results: announced } = await db.prepare(`SELECT c.date, c.title, a.url, a.source_name FROM calendar_items c
                                                    JOIN articles a ON a.id = c.article_id
                                                    WHERE c.date >= ? AND c.date <= ? ORDER BY c.date, a.published_at`).bind(today, end).all();
  const seenNews = new Set();
  // Shop Sundays: use the hours announced for the season (Χρήσιμα › Ωράριο εορτών) when we have them.
  const hours = Object.fromEntries(HOLIDAY_HOURS.days.map(([d, , h]) => [d, h]));
  const fixedEntries = calendarEntries(start, end).map((e) => e.kind === "magazia" && hours[e.date]
    ? { ...e, sub: e.sub.replace(/συνήθως [\d:–]+/, hours[e.date]) } : e);
  const entries = [...fixedEntries, ...announced.filter((c) => {
    const k = c.date + plainGreek(c.title);
    return !seenNews.has(k) && seenNews.add(k);
  }).map((c) => ({ date: c.date, kind: "news", title: c.title, sub: `Ανακοίνωση · ${c.source_name}`, url: c.url }))]
    .sort((a, b) => a.date.localeCompare(b.date));
  const months = Array.from({ length: 12 }, (_, i) => {
    const dt = new Date(Date.UTC(y0, m0 - 1 + i, 1));
    return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1 };
  });
  const pad = (n) => String(n).padStart(2, "0");
  const MONTH_NAME = ["Ιανουάριος", "Φεβρουάριος", "Μάρτιος", "Απρίλιος", "Μάιος", "Ιούνιος", "Ιούλιος", "Αύγουστος",
    "Σεπτέμβριος", "Οκτώβριος", "Νοέμβριος", "Δεκέμβριος"];
  const MONTH_CHIP = ["Ιαν", "Φεβ", "Μάρ", "Απρ", "Μάι", "Ιούν", "Ιούλ", "Αύγ", "Σεπ", "Οκτ", "Νοέ", "Δεκ"];
  const monthHtml = ({ y, m }, idx) => {
    const prefix = `${y}-${pad(m)}-`;
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Monday first
    const mine = entries.filter((e) => e.date.startsWith(prefix));
    const evs = events.filter((e) => e.event_date.startsWith(prefix));
    const shs = shows.filter((x) => x.date.startsWith(prefix));
    const cells = Array.from({ length: days }, (_, i) => {
      const d = prefix + pad(i + 1);
      const argia = mine.some((e) => e.date === d && e.kind === "argia");
      const wd = new Date(d + "T12:00:00Z").getUTCDay();
      const off = !argia && wd > 0 && wd < 6 && schoolClosed(d);
      const ev = evs.some((e) => e.event_date === d) || shs.some((x) => x.date === d);
      const has = mine.some((e) => e.date === d && e.date >= today) || ev;
      const dot = !ev && !argia && mine.some((e) => e.date === d && e.kind !== "argia");
      const cls = ["yc-d", argia && "argia", off && "off", (wd === 0 || wd === 6) && "we", d === today && "today", d < today && "past",
        ev && "ev", dot && "gd"].filter(Boolean).join(" ");
      const inner = `${i + 1}`;
      return has ? `<a class="${cls}" href="#d-${d}">${inner}</a>` : `<span class="${cls}">${inner}</span>`;
    });
    const rows = [
      ...mine.filter((e) => e.date >= today).map((e) => ({ date: e.date, html: e.url ? `<a class="row row-link yc-row news" id="d-${e.date}" href="${safeUrl(e.url)}" rel="noopener nofollow" target="_blank">
        <span class="cal"><span class="cal-m">${DAYS[new Date(e.date + "T12:00:00Z").getUTCDay()].slice(0, 3)}</span><span class="cal-d">${Number(e.date.slice(8))}</span></span>
        <span class="row-main"><span class="row-title"><span aria-hidden="true">${CAL_ICON.news}</span> ${esc(e.title)}</span>
          <span class="row-sub">${esc(e.sub)}</span></span><span class="chev">↗</span></a>` : `<div class="row yc-row ${e.kind}" id="d-${e.date}">
        <span class="cal"><span class="cal-m">${DAYS[new Date(e.date + "T12:00:00Z").getUTCDay()].slice(0, 3)}</span><span class="cal-d">${Number(e.date.slice(8))}</span></span>
        <span class="row-main"><span class="row-title"><span aria-hidden="true">${CAL_ICON[e.kind]}</span> ${esc(e.title)}</span>
          ${e.names ? `<span class="row-sub">Γιορτάζουν: ${esc(e.names)}</span>` : ""}${e.sub ? `<span class="row-sub">${esc(e.sub)}</span>` : ""}</span></div>` })),
      ...evs.map((e) => ({ date: e.event_date, html: `<a class="row row-link yc-row" id="d-${e.event_date}" href="${storyHref(e)}"${linkAttrs(e)}>
        <span class="cal"><span class="cal-m">${DAYS[new Date(e.event_date + "T12:00:00Z").getUTCDay()].slice(0, 3)}</span><span class="cal-d">${Number(e.event_date.slice(8))}</span></span>
        <span class="row-main"><span class="row-title"><span aria-hidden="true">${eventIcon(e)}</span> ${esc(e.title)}</span>
          <span class="row-sub">${esc(e.place || MUN_BY_SLUG[e.municipality]?.short || "Αργολίδα")}</span></span><span class="chev">›</span></a>` })),
      ...shs.map((g) => {
        const v = venueBy[g.venue] || { name: g.venue };
        const [icon, kind] = SHOW_KINDS[g.kind] || SHOW_KINDS.other;
        return { date: g.date, html: `<a class="row row-link yc-row" id="d-${g.date}" href="${showHref(g.venue, g.title)}">
        <span class="cal"><span class="cal-m">${DAYS[new Date(g.date + "T12:00:00Z").getUTCDay()].slice(0, 3)}</span><span class="cal-d">${Number(g.date.slice(8))}</span></span>
        <span class="row-main"><span class="row-title"><span aria-hidden="true">${icon}</span> ${esc(g.title)}</span>
          <span class="row-sub">${esc(kind)} · ${esc(g.times.join(", "))} · ${esc(v.name)}</span></span><span class="chev">›</span></a>` };
      }),
    ].sort((a, b) => a.date.localeCompare(b.date));
    // Only the first row of a day keeps the anchor id.
    const seen = new Set();
    const list = rows.map((r) => seen.has(r.date) ? r.html.replace(` id="d-${r.date}"`, "") : (seen.add(r.date), r.html)).join("");
    const names = Array.from({ length: days }, (_, i) => prefix + pad(i + 1)).filter((d) => d >= today)
      .map((d) => [d, namedaysOn(d)]).filter(([, n]) => n.length)
      .map(([d, n]) => `<li${d === today ? ' class="today"' : ""}><b>${Number(d.slice(8))}</b> ${esc(n.join(", "))}</li>`).join("");
    return `<section class="yc-month" id="m-${y}-${pad(m)}">
      <h2 class="section-head">${MONTH_NAME[m - 1]} ${y}</h2>
      <div class="yc-grid" aria-hidden="true">${["Δ", "Τ", "Τ", "Π", "Π", "Σ", "Κ"].map((x) => `<span class="yc-h">${x}</span>`).join("")}
        ${"<span></span>".repeat(lead)}${cells.join("")}</div>
      ${list ? (idx === 0 ? `<div class="group">${list}</div>`
        : `<details class="more yc-more"><summary>${rows.length === 1 ? "Δείτε την 1 ημερομηνία" : `Δείτε τις ${rows.length} ημερομηνίες`}</summary><div class="group">${list}</div></details>`) : ""}
      ${names ? `<details class="yc-names"><summary>🎂 Εορτολόγιο ${MONTHS[m - 1]}</summary><ul>${names}</ul></details>` : ""}
    </section>`;
  };
  const body = `
    <nav class="chips wrap" aria-label="Μήνες">${months.map(({ y, m }) => `<a class="chip" href="#m-${y}-${pad(m)}">${MONTH_CHIP[m - 1]}${m === 1 ? ` ${y}` : ""}</a>`).join("")}</nav>
    ${(() => { const h = calendarEntries(today, addDays(today, 370)).find((e) => e.kind === "argia" && e.date >= today); if (!h) return "";
      const n = Math.round((Date.parse(`${h.date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400e3);
      return `<div class="count-hero glass"><span class="count-num">${n}</span><span class="count-txt"><small>${n === 0 ? "σήμερα" : n === 1 ? "ημέρα μέχρι την αργία" : "ημέρες μέχρι την αργία"}</small>
        <b>${esc(h.title)}</b><small>${esc(longDate(h.date))}</small></span></div>`; })()}
    ${namedaysOn(today).length ? `<div class="nameday glass"><span class="strip-icon">🎂</span><span><small>Σήμερα γιορτάζουν</small><b>${esc(namedaysOn(today).join(", "))}</b></span></div>` : ""}
    <p class="yc-legend"><span><i class="argia"></i>Αργία</span><span><i class="off"></i>Σχολεία κλειστά</span><span><i class="ev"></i>Εκδήλωση, θέατρο, σινεμά</span><span><i class="gd"></i>Γιορτή, σχολεία, ανακοίνωση</span></p>
    ${months.map(monthHtml).join("")}
    <script>(function(){function op(){var t=location.hash&&document.getElementById(location.hash.slice(1));var d=t&&t.closest("details");if(d){d.open=true;t.scrollIntoView()}}
      addEventListener("hashchange",op);op()})()</script>
    <p class="note">Αργίες, γιορτές και σχολικές διακοπές με βάση τους γενικούς κανόνες· οι ακριβείς μέρες για τα σχολεία
      επιβεβαιώνονται κάθε χρονιά από το υπουργείο Παιδείας. Ημερομηνίες που ανακοινώνονται (εκλογές, κλειστά σχολεία) μπαίνουν
      αυτόματα με σύνδεσμο στην ανακοίνωση. Εορτολόγιο: <a href="https://github.com/alexstyl/Greek-namedays" rel="noopener">Greek-namedays</a>.
      Εκδηλώσεις: όσες έχουμε δημοσιεύσει. <a href="/ekdiloseis">Όλες οι εκδηλώσεις ›</a></p>`;
  return layout({ title: "Ημερολόγιο: αργίες, γιορτές, σχολεία", heading: "Ημερολόγιο", sub: "Αργίες, γιορτές, σχολεία, εκδηλώσεις", body,
    path: "/imerologio", active: "events",
    description: "Όλη η χρονιά: αργίες, γιορτές και ποιοι γιορτάζουν, πότε κλείνουν και ανοίγουν τα σχολεία, εκδηλώσεις στην Αργολίδα." });
}

// Icon from the event's own words (works for old events too, no AI needed). First match wins.
const EVENT_ICONS = [
  [/χριστουγενν|δεντρ|αγιος βασιλ|πρωτοχρονι|ρεβεγιον|πρωτοχρονια|φωταγωγ/, "🎄"],
  [/καρναβαλ|αποκρι|τσικνοπεμπτ|καθαρα δευτερα|χαρταετ/, "🎉"],
  [/πανηγυρι(?!κ)|γλεντ|παραδοσιακ.{0,12}χορ|χορευτικ/, "💃"],
  [/λιτανε|εσπεριν|λειτουργι|ιερ.{0,3} ναο|εκκλησ|μητροπολ|αγιασμ|θρησκευτ|μοναστηρ/, "⛪"],
  [/θεατρ|παρασταση|κουκλοθεατρ|θεατρικ/, "🎭"],
  [/παιδι|παιδικ|μικρους|οικογενει|κατασκην|εργαστηρι/, "🧸"],
  [/συναυλι|μουσικ|χορωδι|φιλαρμονικ|τραγουδ|ρεσιταλ|jazz|τζαζ|μπαντα/, "🎵"],
  [/κινηματογρ|σινεμα|ταινι|προβολη/, "🎬"],
  [/εκθεση|ζωγραφ|φωτογραφ|γλυπτ|εικαστικ|(^|[^α-ω])μουσει/, "🖼️"],
  [/ομιλια|ημεριδα|διαλεξ|συνεδρι|παρουσιαση βιβλι|βιβλι|ενημερωτικ|εκδηλωση μνημ|επετει/, "🎤"],
  [/(^|[^α-ω])αγων|τουρνουα|μαραθων|δρομο[σς]? |ποδηλατ|αθλητ|κολυμβ|ιστιοπλο|ποδοσφ|μπασκετ|πεζοπορ/, "⚽"],
  [/γευσ|φαγητ|κρασ|(^|[^α-ω])οινο|γαστρονομ|μπαζαρ|bazaar|(^|[^α-ω])αγορα|παζαρ|πορτοκαλ|ελαιολαδ/, "🍷"],
];
function eventIcon(e) {
  const t = `${e.title} ${e.summary}`.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/ς/g, "σ");
  return (EVENT_ICONS.find(([re]) => re.test(t)) || [, "📅"])[1];
}

function eventRow(e, timeline = false) {
  const [, m, d] = e.event_date.split("-").map(Number);
  return `<div class="row ev-row">
    ${timeline ? `<span class="tl-dot" aria-hidden="true"></span>`
      : `<span class="cal"><span class="cal-m">${MONTHS_SHORT[m - 1]}</span><span class="cal-d">${d}</span></span>`}
    <span class="row-main">
      <a class="row-title story-link" href="${storyHref(e)}"${linkAttrs(e)}><span class="ev-icon" aria-hidden="true">${eventIcon(e)}</span>${e.featured ? `<span class="feat" title="Προβεβλημένη">★</span> ` : ""}${esc(e.title)}</a>
      <span class="row-sub">${esc(e.place || MUN_BY_SLUG[e.municipality]?.short || "Αργολίδα")} · ${esc(e.source_name)}${e.featured ? " · Προβεβλημένη" : ""}</span>
      <a class="row-action" href="/ics/${encodeURIComponent(e.id)}">＋ Στο ημερολόγιο</a>
    </span>
  </div>`;
}

// iCalendar lines must stay under 75 bytes: continue on the next line after a space (Greek = 2 bytes/letter).
function fold(line) {
  const parts = [];
  for (let i = 0; i < line.length; i += 36) parts.push(line.slice(i, i + 36));
  return parts.join("\r\n ");
}

// All-day calendar entry; iPhone and Android open .ics files in their calendar app.
async function eventIcs(db, id) {
  const { results } = await db.prepare("SELECT * FROM articles WHERE id = ? AND status = 'published' AND event_date IS NOT NULL AND event_date <> ''")
    .bind(id).all();
  const e = results[0];
  if (!e) return html(notFoundPage(), 404);
  const t = (x) => String(x || "").replace(/\\/g, "\\\\").replace(/[,;]/g, (c) => `\\${c}`).replace(/\r?\n/g, "\\n");
  const day = (iso) => iso.replace(/-/g, "");
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//argolikes.gr//el", "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
    `UID:${e.id}@argolikes.gr`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "")}`,
    `DTSTART;VALUE=DATE:${day(e.event_date)}`, `DTEND;VALUE=DATE:${day(addDays(e.event_date, 1))}`,
    `SUMMARY:${t(e.title)}`, `DESCRIPTION:${t(`${e.summary}\n\n${SITE.url}${storyUrl(e)}`)}`,
    e.place ? `LOCATION:${t(e.place)}` : "", `URL:${SITE.url}${storyUrl(e)}`, "END:VEVENT", "END:VCALENDAR"]
    .filter(Boolean).map(fold).join("\r\n");
  return new Response(ics, { headers: { "content-type": "text/calendar; charset=utf-8",
    "content-disposition": `attachment; filename="ekdilosi-${e.event_date}.ics"`, "cache-control": "public, max-age=3600" } });
}

// ---------- Έκτακτα ----------
// Έκτακτα tab: two views, alerts and water & power cuts.
function alertsSwitch(current) {
  return `<nav class="chips seg" aria-label="Έκτακτα">
    <a class="chip" href="/ektakta"${current === "ektakta" ? ' aria-current="page"' : ""}>⚠️ Έκτακτα &amp; σεισμοί</a>
    <a class="chip" href="/diakopes"${current === "diakopes" ? ' aria-current="page"' : ""}>⚡ Νερό &amp; ρεύμα</a>
    <a class="chip" href="/epidomata"${current === "epidomata" ? ' aria-current="page"' : ""}>📋 Επιδόματα</a>
    <a class="chip" href="https://asfales.gr" rel="noopener" target="_blank">🛡️ Ανακλήσεις ↗</a></nav>`;
}

async function alertsPage(db) {
  const since24 = new Date(Date.now() - 24 * 3600e3).toISOString().replace(/\.\d+Z$/, "Z");
  const since30 = new Date(Date.now() - 30 * 86400e3).toISOString().replace(/\.\d+Z$/, "Z");
  const since7 = new Date(Date.now() - 7 * 86400e3).toISOString().replace(/\.\d+Z$/, "Z");
  const today = todayAthens();
  const [active, earlier, quakes] = await Promise.all([
    db.prepare(`SELECT * FROM articles WHERE status = 'published' AND category = ? AND published_at >= ?
                ORDER BY published_at DESC`).bind(ALERT, since24).all(),
    db.prepare(`SELECT * FROM articles WHERE status = 'published' AND category = ? AND published_at >= ? AND published_at < ?
                ORDER BY published_at DESC LIMIT 20`).bind(ALERT, since30, since24).all(),
    db.prepare("SELECT * FROM quakes WHERE time >= ? ORDER BY time DESC LIMIT 20").bind(since7).all(),
  ]);
  const body = `
    ${alertsSwitch("ektakta")}
    ${active.results.length ? alertBanner(active.results) : `<p class="banner ok">Κανένα έκτακτο στην Αργολίδα το τελευταίο 24ωρο.</p>`}
    <a class="strip" href="/eidopoiiseis"><span class="strip-icon">🔔</span>
      <span class="strip-text">Ειδοποιήσεις στο κινητό για έκτακτα</span><span class="chev">›</span></a>

    <h2 class="section-head">Σεισμοί — τελευταίες 7 ημέρες</h2>
    <div class="group">${quakes.results.length ? quakes.results.map((q) => `<a class="row row-link" href="${safeUrl(q.url)}" rel="noopener" target="_blank">
      <span class="mag ${q.mag >= 4.5 ? "hi" : q.mag >= 3.5 ? "mid" : ""}">${q.mag.toFixed(1).replace(".", ",")}</span>
      <span class="row-main"><span class="row-title">${esc(q.title)}</span>
      <span class="row-sub">${esc(timeAgo(q.time))} · βάθος ${r0(q.depth || 0)} χλμ.</span></span><span class="chev">↗</span></a>`).join("")
      : `<p class="row muted">Κανένας σεισμός μεγέθους 2,5+ σε απόσταση έως 150 χλμ.</p>`}</div>
    <p class="note">Πηγή: <a href="https://www.seismicportal.eu/" rel="noopener">EMSC</a>. Αυτόματα, αρχικά στοιχεία.</p>

    <a class="strip strip-teal" id="epidomata" href="/epidomata"><span class="strip-icon">📋</span>
      <span class="strip-text">Επιδόματα, συντάξεις &amp; προθεσμίες<small>Πληρωμές, πλατφόρμες που ανοίγουν, προθεσμίες</small></span><span class="chev">›</span></a>

    <h2 class="section-head" id="seismos-tsounami">Σεισμός &amp; τσουνάμι: ειδοποιήσεις στο κινητό</h2>
    <div class="group prose">
      <p><b>Android — προειδοποίηση δευτερόλεπτα πριν το κούνημα:</b> Ρυθμίσεις → <i>Ασφάλεια &amp; έκτακτη ανάγκη</i> → <i>Ειδοποιήσεις σεισμού</i> → Ενεργό
        (σε κάποια κινητά: Ρυθμίσεις → Τοποθεσία → Ειδοποιήσεις σεισμού· ή γράψτε «σεισμ» στην αναζήτηση των Ρυθμίσεων). Θέλει ανοιχτή την τοποθεσία.
        Είναι το Android Earthquake Alerts της Google, που λειτουργεί στην Ελλάδα από το 2021.</p>
      <p><b>Μηνύματα 112 (και για τσουνάμι), σε Android και iPhone:</b> στις Ρυθμίσεις → <i>Ειδοποιήσεις</i> (iPhone: στο κάτω μέρος, «Ειδοποιήσεις έκτακτης ανάγκης»)
        κρατήστε ενεργές όλες τις ειδοποιήσεις έκτακτης ανάγκης. Η επίσημη προειδοποίηση για τσουνάμι έρχεται από την Πολιτική Προστασία με το 112.</p>
      <p><b>argolikes.gr:</b> με τις <a href="/eidopoiiseis">ειδοποιήσεις</a> ενεργές, ελέγχουμε κάθε λεπτό τον κατάλογο σεισμών του EMSC και για σεισμό 6+ κοντά στην Αργολίδα
        στέλνουμε προληπτικό μήνυμα για όσους είναι στην ακτή. Δεν αντικαθιστά το 112.</p>
    </div>
    <div class="group prose">
      <p><b>Στον σεισμό:</b> Σκύψε – Κάλυψε – Κρατήσου, μακριά από τζάμια. Έξω, μακριά από κτίρια, κολόνες και καλώδια.</p>
      <p><b>Στην ακτή:</b> αν νιώσετε δυνατό ή παρατεταμένο σεισμό ή δείτε τη θάλασσα να αποτραβιέται απότομα, απομακρυνθείτε αμέσως προς ψηλότερο σημείο ή προς τα μέσα,
        χωρίς να περιμένετε μήνυμα. Μην επιστρέψετε πριν το επιτρέψουν οι αρχές: τα κύματα μπορεί να έρθουν ξανά.</p>
    </div>

    ${earlier.results.length ? `<h2 class="section-head">Προηγούμενα έκτακτα (30 ημέρες)</h2>
      <div class="feed">${earlier.results.map(card).join("")}</div>` : ""}

    <h2 class="section-head" id="nosokomeia">Νοσοκομεία &amp; Κέντρα Υγείας</h2>
    <p class="banner">Για επείγον καλέστε το <a href="tel:166"><b>166</b></a>. Η γενική εφημερία μοιράζεται μεταξύ
      των μονάδων Άργους και Ναυπλίου· τηλεφωνήστε πριν μετακινηθείτε.</p>
    <div class="group">${HEALTH.map(healthRow).join("")}</div>

    <h2 class="section-head">Τηλέφωνα ανάγκης</h2>
    ${callGrid(EMERGENCY)}`;
  return layout({ title: "Έκτακτα", heading: "Έκτακτα", sub: "Σεισμοί, πυρκαγιές, 112, κλειστοί δρόμοι", body,
    path: "/ektakta", active: "alerts" });
}

// ---------- Επιδόματα ----------
async function benefitsPage(db) {
  const today = todayAthens();
  const since60 = new Date(Date.now() - 60 * 86400e3).toISOString().replace(/\.\d+Z$/, "Z");
  // Open deadlines first (nearest on top), then recent announcements without one; past deadlines drop out.
  const { results } = await db.prepare(`SELECT a.*, d.deadline FROM articles a LEFT JOIN deadlines d ON d.article_id = a.id
                WHERE a.status = 'published' AND a.category = ? AND a.published_at >= ? AND (d.deadline IS NULL OR d.deadline >= ?)
                ORDER BY d.deadline IS NULL, d.deadline, a.published_at DESC LIMIT 30`).bind(BENEFITS, since60, today).all();
  const { results: paid } = await db.prepare(`SELECT a.*, p.pay_date FROM payments p JOIN articles a ON a.id = p.article_id
                WHERE a.status = 'published' AND p.pay_date >= ? ORDER BY p.pay_date LIMIT 20`).bind(today).all();
  const fixed = upcomingDeadlines(today);
  const due = (date, kind) => `<b class="due${date <= addDays(today, 3) ? " soon" : ""}">${kind === "πληρωμή" ? "" : "έως "}${esc(longDate(date))}</b>`;
  const left = (date) => Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400e3);
  const ring = (date) => { const n = left(date); return `<span class="cd-ring${n <= 3 ? " soon" : ""}" style="--p:${Math.max(4, 100 - Math.min(n, 60) * 100 / 60)}"><b>${n}</b><small>${n === 1 ? "ημέρα" : "ημέρες"}</small></span>`; };
  const fixedRow = (d) => `<a class="row row-link" href="${safeUrl(d.url)}" rel="noopener" target="_blank">
      ${ring(d.date)}<span class="row-main"><span class="row-kicker">${due(d.date, d.kind)}</span>
        <span class="row-title">${esc(d.title)}</span><span class="row-sub">${esc(d.sub)}</span></span><span class="chev">↗</span></a>`;
  const autoRow = (a) => `<a class="row row-link" href="${storyHref(a)}"${linkAttrs(a)}>
      <span class="row-main"><span class="row-kicker">${due(a.pay_date, "πληρωμή")} · ${esc(a.source_name)}</span>
        <span class="row-title">${esc(a.title)}</span><span class="row-sub">${esc(abstract(a.summary))}</span></span><span class="chev">›</span></a>`;
  const payments = [
    ...fixed.filter((d) => d.kind === "πληρωμή").map((d) => ({ date: d.date, html: fixedRow(d) })),
    ...paid.filter((a) => !sameAsFixed(fixed, a.pay_date, a.title)).map((a) => ({ date: a.pay_date, html: autoRow(a) })),
  ].sort((x, y) => x.date.localeCompare(y.date));
  const deadlines = fixed.filter((d) => d.kind !== "πληρωμή");
  const body = `
    ${alertsSwitch("epidomata")}
    <a class="strip" href="/eidopoiiseis"><span class="strip-icon">🔔</span>
      <span class="strip-text">Ειδοποίηση στο κινητό για επιδόματα<small>Κάθε μέρα στις 12:00, μόνο όταν υπάρχει κάτι νέο</small></span><span class="chev">›</span></a>

    <h2 class="section-head">💶 Πληρωμές</h2>
    ${payments.length ? `<div class="group">${payments.map((p) => p.html).join("")}</div>` : `<p class="note">Καμία γνωστή πληρωμή τους επόμενους δύο μήνες.</p>`}

    <h2 class="section-head">⏳ Προθεσμίες</h2>
    ${deadlines.length ? `<div class="group">${deadlines.map(fixedRow).join("")}</div>` : `<p class="note">Καμία γνωστή προθεσμία τους επόμενους δύο μήνες.</p>`}

    <h2 class="section-head">📢 Νέες ανακοινώσεις</h2>
    <div class="group">${results.map((a) => `<a class="row row-link" href="${storyHref(a)}"${linkAttrs(a)}>
      <span class="row-main"><span class="row-kicker">${esc(a.source_name)}${a.deadline ? ` · ${due(a.deadline)}` : ""}</span>
        <span class="row-title">${esc(a.title)}</span><span class="row-sub">${esc(abstract(a.summary))}</span></span><span class="chev">›</span></a>`).join("")
      || `<p class="row muted">Καμία νέα ανακοίνωση τις τελευταίες 60 ημέρες.</p>`}</div>
    <p class="note">Πληρωμές και προθεσμίες: από τις ανακοινώσεις e-ΕΦΚΑ, ΟΠΕΚΑ, ΔΥΠΑ και ΑΑΔΕ· οι νέες ημερομηνίες μπαίνουν αυτόματα μόλις ανακοινωθούν.
      Νέες ανακοινώσεις: ΑΑΔΕ, ΟΠΕΚΑ και σελίδες gov.gr (π.χ. Σπίτι μου, Market Pass). Ελέγχετε πάντα στην επίσημη σελίδα πριν κάνετε αίτηση.</p>`;
  return layout({ title: "Επιδόματα, συντάξεις & προθεσμίες", heading: "Επιδόματα", sub: "Πληρωμές, συντάξεις, προθεσμίες", body,
    path: "/epidomata", active: "alerts",
    description: "Πότε πληρώνονται συντάξεις, επιδόματα ΟΠΕΚΑ και δώρο Χριστουγέννων, προθεσμίες ΑΑΔΕ και νέες πλατφόρμες όπως Σπίτι μου." });
}

// ---------- Η εβδομάδα ----------
async function weekPage(db) {
  const since = new Date(Date.now() - 7 * 86400e3).toISOString().replace(/\.\d+Z$/, "Z");
  const today = todayAthens();
  const hidden = [...QUIET, OUTAGE, ALERT];
  const marks = hidden.map(() => "?").join(",");
  const [top, alerts, events, counts] = await Promise.all([
    db.prepare(`SELECT * FROM articles WHERE status = 'published' AND published_at >= ? AND category NOT IN (${marks})
                AND (event_date IS NULL OR event_date = '') ORDER BY published_at DESC LIMIT 12`).bind(since, ...hidden).all(),
    db.prepare(`SELECT * FROM articles WHERE status = 'published' AND category = ? AND published_at >= ?
                ORDER BY published_at DESC LIMIT 10`).bind(ALERT, since).all(),
    db.prepare(`SELECT * FROM articles WHERE status = 'published' AND event_date >= ? AND event_date <= ?
                ORDER BY event_date LIMIT 12`).bind(today, addDays(today, 7)).all(),
    db.prepare(`SELECT category, COUNT(*) AS n FROM articles WHERE status = 'published' AND published_at >= ?
                GROUP BY category ORDER BY n DESC`).bind(since).all(),
  ]);
  const total = counts.results.reduce((a, r) => a + r.n, 0);
  const body = `
    <p class="banner">${total} ειδήσεις τις τελευταίες 7 ημέρες${counts.results.length ? ": " + counts.results.slice(0, 5)
      .map((r) => `${esc(r.category)} ${r.n}`).join(" · ") : ""}.</p>
    ${alerts.results.length ? `<h2 class="section-head">Έκτακτα της εβδομάδας</h2><div class="group">${alerts.results.map((a) =>
      `<a class="row row-link" href="${storyHref(a)}"${linkAttrs(a)}><span class="row-main"><span class="row-kicker">${esc(shortDateTime(a.published_at))}</span>
      <span class="row-title">${esc(a.title)}</span></span><span class="chev">›</span></a>`).join("")}</div>` : ""}
    ${top.results.length ? `<h2 class="section-head">Οι ειδήσεις της εβδομάδας</h2><div class="feed">${top.results.map(card).join("")}</div>` : ""}
    ${events.results.length ? `<h2 class="section-head">Εκδηλώσεις τις επόμενες 7 ημέρες</h2>
      <div class="group">${events.results.map((e) => eventRow(e)).join("")}</div>` : ""}`;
  return layout({ title: "Η εβδομάδα στην Αργολίδα", heading: "Η εβδομάδα", sub: "Στην Αργολίδα", body, path: "/evdomada", active: "home" });
}

// ---------- Χρήσιμα ----------
const PHONE_ICON = { "Δήμοι": "🏛️", "Αστυνομία": "🛡️", "Λιμάνια": "⛴️", "Νερό & ρεύμα": "💧", "Συγκοινωνίες": "🚌" };

async function usefulPage(db) {
  const today = todayAthens();
  const since36 = new Date(Date.now() - 36 * 3600e3).toISOString().replace(/\.\d+Z$/, "Z");
  const [{ results: fuel }, { results: seaBan }] = await Promise.all([
    db.prepare("SELECT * FROM fuel ORDER BY date DESC LIMIT 8").all(),
    // Sailing ban for ships from Argolida, from the last 36 hours (alerts written by the ingest).
    db.prepare(`SELECT * FROM articles WHERE status = 'published' AND category = ? AND published_at >= ?
                AND (title LIKE '%απαγορευτικ%' OR summary LIKE '%απαγορευτικ%') ORDER BY published_at DESC LIMIT 1`)
      .bind(ALERT, since36).all(),
  ]);
  const f = fuel[0], prev = fuel.find((x) => x.date <= addDays(f?.date || today, -7)) || fuel[fuel.length - 1];
  const euro = (v) => (v == null ? "—" : `${v.toFixed(3).replace(".", ",")} €`);
  const trend = (a, b) => (a == null || b == null ? "" : a > b + 0.004 ? ' <span class="up">▲</span>' : a < b - 0.004 ? ' <span class="down">▼</span>' : "");
  const free = freeEntry(today), next = nextFreeEntry(addDays(today, 1));
  const fmt = (iso) => iso.split("-").reverse().slice(0, 2).join("/");
  const phoneRow = (it) => it.phone
    ? `<a class="row row-link" href="tel:${it.phone}"><span class="row-main"><span class="row-title">${esc(it.label)}</span></span><span class="badge-num">${esc(it.phone.length > 5 ? fmtPhone(it.phone) : it.phone)}</span></a>`
    : `<a class="row row-link" href="${safeUrl(it.url)}" rel="noopener" target="_blank"><span class="row-main"><span class="row-title">${esc(it.label)}</span><span class="row-sub">Επικοινωνία στην ιστοσελίδα</span></span><span class="chev">↗</span></a>`;
  const body = `
    <nav class="chips" aria-label="Ενότητες"><a class="chip" href="#tilefona">Τηλέφωνα</a><a class="chip" href="#kausima">Καύσιμα</a>
      <a class="chip" href="#ogkodi">Ογκώδη</a><a class="chip" href="#sygkoinonies">Συγκοινωνίες</a>
      <a class="chip" href="#laikes">Λαϊκές</a><a class="chip" href="#ploia">Πλοία</a></nav>
    ${holidayHours(todayAthens())}

    <a class="strip" href="https://asfales.gr" rel="noopener"><span class="strip-icon">🛡️</span>
      <span class="strip-text">Ανακλήσεις τροφίμων &amp; προϊόντων<small>Ειδοποιήσεις ΕΦΕΤ και ποιότητα νερού στο asfales.gr</small></span><span class="chev">›</span></a>

    <h2 class="section-head" id="kausima">Καύσιμα — μέση τιμή Αργολίδας</h2>
    ${f ? `<div class="fuel-grid">
      ${[["Αμόλυβδη 95", "unl95", "unl95_gr", "#3fd47e"], ["Αμόλυβδη 100", "unl100", null, "#4b8dff"], ["Diesel κίνησης", "diesel", "diesel_gr", "#ffc23d"], ["Υγραέριο κίνησης", "lpg", null, "#8d6bff"]]
        .map(([label, k, gr, color]) => `<div class="fuel-card" style="--fc:${color}"><small>${label}</small>
          <b>${f[k] == null ? "—" : f[k].toFixed(3).replace(".", ",")}<span>€/λ</span>${trend(f[k], prev?.[k])}</b>
          ${gr && f[gr] ? `<small class="fuel-gr">χώρα ${euro(f[gr])}</small>` : ""}</div>`).join("")}
    </div>
    <p class="note">Τιμές ${fmt(f.date)}, ▲▼ σε σχέση με μία εβδομάδα πριν. Πηγή: Παρατηρητήριο Τιμών Υγρών Καυσίμων (ΥΠΑΝ),
      δεδομένα <a href="https://lab.imedd.org/" rel="noopener">iMEdD Lab</a> (CC BY 4.0).</p>`
      : `<div class="group"><p class="row muted">Δεν υπάρχουν ακόμη στοιχεία.</p></div>`}

    <h2 class="section-head" id="tilefona">Τηλέφωνα</h2>
    ${PHONES.map((g) => `<p class="sub-head ph-head"><span class="strip-icon">${PHONE_ICON[g.group] || (/^Δήμος /.test(g.group) ? "🏛️" : "📞")}</span>${esc(g.group)}</p><div class="group">${g.items.map(phoneRow).join("")}</div>`).join("")}
    <p class="note">Νοσοκομεία και κέντρα υγείας: <a href="/ektakta#nosokomeia">Έκτακτα ›</a>. Βρήκατε λάθος αριθμό;
      Γράψτε μας στο <a href="mailto:${esc(SITE.contactEmail)}">${esc(SITE.contactEmail)}</a>.</p>

    <h2 class="section-head" id="ogkodi">Ογκώδη αντικείμενα &amp; κλαδέματα</h2>
    <div class="group prose"><p>Έπιπλα, στρώματα, συσκευές και κλαδέματα δεν μπαίνουν στους κάδους. Τηλεφωνήστε πρώτα στην
      υπηρεσία καθαριότητας του δήμου σας για να κανονίσετε ημέρα αποκομιδής και αφήστε τα έξω μόνο τότε,
      σε σημείο χωρίς σταθμευμένα αυτοκίνητα.</p></div>
    <div class="group">${PHONES[0].items.map(phoneRow).join("")}</div>

    <h2 class="section-head" id="sygkoinonies">Συγκοινωνίες</h2>
    <div class="group">${TRANSPORT.map((t) => t.url
      ? t.url.startsWith("/")  // our own page
        ? `<a class="row row-link" href="${esc(t.url)}"><span class="row-main"><span class="row-title">${esc(t.label)}</span><span class="row-sub">${esc(t.sub)}</span></span><span class="chev">›</span></a>`
        : `<a class="row row-link" href="${safeUrl(t.url)}" rel="noopener" target="_blank"><span class="row-main"><span class="row-title">${esc(t.label)}</span><span class="row-sub">${esc(t.sub)}</span></span><span class="chev">↗</span></a>`
      : `<div class="row"><span class="row-main"><span class="row-title">${esc(t.label)}</span><span class="row-sub">${esc(t.sub)}</span></span></div>`).join("")}</div>

    <h2 class="section-head" id="ploia">Πλοία από Ερμιονίδα</h2>
    ${seaBan[0] ? `<a class="alert" href="${storyHref(seaBan[0])}"${linkAttrs(seaBan[0])}><span class="alert-icon">!</span>
      <span class="alert-body"><span class="alert-kicker">Απαγορευτικό απόπλου · ${esc(timeAgo(seaBan[0].published_at))}</span>
      <span class="alert-title">${esc(seaBan[0].title)}</span><span class="alert-sum">${esc(abstract(seaBan[0].summary))}</span></span></a>` : ""}
    <div class="group">${FERRIES.routes.map((r) => `<div class="row"><span class="row-main"><span class="row-title">⛴️ ${esc(r)}</span></span></div>`).join("")}
      ${FERRIES.links.map((l) => `<a class="row row-link" href="${safeUrl(l.url)}" rel="noopener" target="_blank"><span class="row-main"><span class="row-title">${esc(l.label)}</span></span><span class="chev">↗</span></a>`).join("")}</div>
    <p class="note">Εταιρείες: ${esc(FERRIES.operators)}. Τα δρομολόγια αλλάζουν ανά εποχή και με τον καιρό: ελέγξτε πριν ξεκινήσετε.</p>

    <h2 class="section-head" id="laikes">Λαϊκές αγορές</h2>
    <div class="group">${MARKETS.map((m) => `<div class="row"><span class="row-main"><span class="row-title">🥬 ${esc(m.town)} · ${esc(m.days)}</span>
      <span class="row-sub">${esc(m.where)} · πρωί</span></span></div>`).join("")}</div>
    <p class="note">Ξέρετε τη μέρα της λαϊκής σε άλλη πόλη ή χωριό; <a href="/steile">Στείλτε μας τη</a>.</p>

    <a class="strip" href="/ekdromes#mouseia"><span class="strip-icon">🏛️</span>
      <span class="strip-text">Μουσεία &amp; αρχαιολογικοί χώροι<small>Μαζί με τις εκδρομές, και πότε η είσοδος είναι ελεύθερη</small></span><span class="chev">›</span></a>`;
  return layout({ title: "Χρήσιμα", heading: "Χρήσιμα", sub: "Τηλέφωνα, καύσιμα, συγκοινωνίες", body, path: "/xrisima", active: "home" });
}

// ---------- Χάρτης ----------
async function mapPage(db) {
  const today = todayAthens();
  const [geo, ph, ev, notices] = await Promise.all([
    db.prepare("SELECT name, lat, lon FROM geo WHERE lat IS NOT NULL").all(),
    db.prepare("SELECT * FROM pharmacies WHERE date = ?").bind(dutyDayAthens()).all(),
    db.prepare(`SELECT * FROM articles WHERE status = 'published' AND event_date >= ? ORDER BY event_date LIMIT 60`).bind(today).all(),
    db.prepare(`SELECT * FROM articles WHERE status = 'published' AND category = ? AND published_at >= ?
                ORDER BY published_at DESC LIMIT 30`).bind(OUTAGE, new Date(Date.now() - 2 * 86400e3).toISOString()).all(),
  ]);
  const at = Object.fromEntries(geo.results.map((g) => [g.name, [g.lat, g.lon]]));
  const pts = [];
  for (const p of ph.results) {
    const c = at[`${p.address}|${p.area}`] || at[p.area];
    if (c) pts.push({ k: "ph", c, t: p.name, s: `${p.area}${p.hours ? ` · ${p.hours}` : ""}`, tel: p.phone });
  }
  for (const e of ev.results) {
    const c = at[e.place];
    if (c) pts.push({ k: "ev", c, t: `${eventIcon(e)} ${e.title}`, s: `${e.event_date.split("-").reverse().join("/")} · ${e.place}`, u: storyHref(e) });
  }
  for (const n of notices.results) {
    const c = at[n.place];
    if (c) pts.push({ k: "out", c, t: n.title, s: n.place, u: storyHref(n) });
  }
  const body = `
    <nav class="chips" aria-label="Φίλτρα" id="map-filters">
      <button class="chip" aria-pressed="true" data-k="ph">💊 Φαρμακεία σήμερα</button>
      <button class="chip" aria-pressed="true" data-k="ev">📅 Εκδηλώσεις</button>
      <button class="chip" aria-pressed="true" data-k="out">⚡ Διακοπές</button>
    </nav>
    <div id="map" class="map" role="region" aria-label="Χάρτης"></div>
    <p class="note">${pts.length} σημεία. Η θέση είναι κατά προσέγγιση (χωριό ή διεύθυνση). Χάρτης: © OpenStreetMap contributors.</p>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">
    <script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
    <script>
    (function(){
      var P=${JSON.stringify(pts).replace(/</g, "\\u003c")};
      var map=L.map("map",{scrollWheelZoom:false}).setView([37.55,22.95],10);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:18,attribution:"© OpenStreetMap"}).addTo(map);
      var colors={ph:"#34c759",ev:"#ff2d55",out:"#ff9500"}, layers={ph:L.layerGroup(),ev:L.layerGroup(),out:L.layerGroup()};
      function e(s){return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
      P.forEach(function(p){
        var html="<b>"+e(p.t)+"</b><br>"+e(p.s)+(p.tel?'<br><a href="tel:'+e(p.tel)+'">'+e(p.tel)+"</a>":"")+(p.u?'<br><a href="'+e(p.u)+'">Περισσότερα ›</a>':"");
        L.circleMarker(p.c,{radius:8,color:"#fff",weight:2,fillColor:colors[p.k],fillOpacity:.95}).bindPopup(html).addTo(layers[p.k]);
      });
      Object.keys(layers).forEach(function(k){layers[k].addTo(map)});
      document.querySelectorAll("#map-filters .chip").forEach(function(b){b.onclick=function(){
        var on=b.getAttribute("aria-pressed")!=="true";b.setAttribute("aria-pressed",on);
        on?layers[b.dataset.k].addTo(map):map.removeLayer(layers[b.dataset.k]);}});
    })();
    </script>`;
  return layout({ title: "Χάρτης", heading: "Χάρτης", sub: "Φαρμακεία, εκδηλώσεις, διακοπές", body, path: "/xartis", active: "home" });
}

// ---------- Οδηγός επιχειρήσεων ----------
const BUSINESS_CATS = ["Φαγητό & καφές", "Διαμονή", "Καταστήματα", "Υπηρεσίες", "Υγεία & ομορφιά", "Τεχνίτες",
  "Αγροτικά προϊόντα", "Τουρισμός & δραστηριότητες", "Άλλο"];

const BUSINESS_ICON = { "Φαγητό & καφές": "☕", "Διαμονή": "🛏️", "Καταστήματα": "🛍️", "Υπηρεσίες": "💼", "Υγεία & ομορφιά": "💊",
  "Τεχνίτες": "🛠️", "Αγροτικά προϊόντα": "🌾", "Τουρισμός & δραστηριότητες": "🧭", "Άλλο": "🏪" };

async function guidePage(db, params) {
  const cat = BUSINESS_CATS.includes(params.get("k")) ? params.get("k") : null;
  const mun = MUN_BY_SLUG[params.get("dimos")] || null;
  const where = ["approved = 1", cat && "category = ?", mun && "municipality = ?"].filter(Boolean).join(" AND ");
  const today = todayAthens(), now = nowAthensIso().slice(11, 16);
  const [{ results: all }, { results: hoursRows }, { results: offerRows }] = await Promise.all([
    db.prepare(`SELECT * FROM businesses WHERE ${where} ORDER BY featured DESC, name LIMIT 200`).bind(...[cat, mun?.slug].filter(Boolean)).all(),
    db.prepare("SELECT * FROM business_hours").all(),
    db.prepare("SELECT * FROM offers WHERE ends >= ? ORDER BY ends").bind(today).all()]);
  const holiday = calendarEntries(today, today).some((e) => e.kind === "argia");
  const hoursOf = Object.fromEntries(hoursRows.map((h) => [h.business_id, parseHours(h.text)]).filter(([, h]) => h));
  const stateOf = (b) => hoursOf[b.id] ? openState(hoursOf[b.id], today, now, holiday) : null;
  const show = params.get("anoixta") === "1" ? "now" : params.get("kyriaki") === "1" ? "sunday" : params.get("prosfores") === "1" ? "offers" : null;
  const results = all.filter((b) => show === "now" ? stateOf(b)?.open : show === "sunday" ? hoursOf[b.id]?.[0]?.length
    : show === "offers" ? offerRows.some((o) => o.business_id === b.id) : true);
  const q = (k, v) => { const u = new URLSearchParams(params); v ? u.set(k, v) : u.delete(k); const s = u.toString(); return `/odigos${s ? `?${s}` : ""}`; };
  const body = `
    <a class="strip strip-green" href="/odigos/epikoinonia"><span class="strip-icon">＋</span>
      <span class="strip-text">Θέλετε την επιχείρησή σας εδώ;<small>Καταχώριση επί πληρωμή — επικοινωνήστε μαζί μας</small></span><span class="chev">›</span></a>
    <nav class="chips" aria-label="Κατηγορία"><a class="chip" href="${q("k", null)}"${!cat ? ' aria-current="page"' : ""}>Όλες</a>
      ${BUSINESS_CATS.map((c) => `<a class="chip" href="${q("k", c)}"${c === cat ? ' aria-current="page"' : ""}>${BUSINESS_ICON[c]} ${esc(c)}</a>`).join("")}</nav>
    <nav class="chips" aria-label="Φίλτρα">${[["anoixta", "🟢 Ανοιχτά τώρα"], ["kyriaki", "Ανοιχτά Κυριακή"], ["prosfores", "🏷️ Προσφορές"]]
      .map(([k, label]) => { const u = new URLSearchParams(params); ["anoixta", "kyriaki", "prosfores"].forEach((x) => u.delete(x)); if (show !== { anoixta: "now", kyriaki: "sunday", prosfores: "offers" }[k]) u.set(k, "1");
        const str = u.toString(); return `<a class="chip" href="/odigos${str ? `?${str}` : ""}"${show === { anoixta: "now", kyriaki: "sunday", prosfores: "offers" }[k] ? ' aria-current="page"' : ""}>${label}</a>`; }).join("")}</nav>
    <nav class="chips" aria-label="Δήμος"><a class="chip" href="${q("dimos", null)}"${!mun ? ' aria-current="page"' : ""}>Όλοι οι δήμοι</a>
      ${MUNICIPALITIES.map((m) => `<a class="chip" href="${q("dimos", m.slug)}"${m === mun ? ' aria-current="page"' : ""}>${esc(m.short)}</a>`).join("")}</nav>
    <div class="group">${results.length ? results.map((b) => `<div class="row" id="b${b.id}"><span class="row-icon">${BUSINESS_ICON[b.category] || "🏪"}</span>
      <span class="row-main">
        <span class="row-kicker">${b.featured ? "★ Υποστηρικτής · " : ""}${esc(b.category)} · ${esc(b.place || MUN_BY_SLUG[b.municipality]?.short || "")}</span>
        <span class="row-title">${esc(b.name)}</span>
        ${b.description ? `<span class="row-sub">${esc(b.description)}</span>` : ""}
        ${b.address ? `<span class="row-sub">${esc(b.address)}</span>` : ""}
        ${hoursOf[b.id] ? (() => { const st = stateOf(b); return `<span class="row-sub open-line">${st.open ? `<span class="open-now">● Ανοιχτό</span> κλείνει ${st.until}`
          : `<span class="closed-now">● Κλειστό</span>${st.next ? ` ανοίγει ${st.next}` : ""}`}${holiday ? " · αργία" : ""}</span>
          <details class="hours"><summary class="row-sub">Ωράριο</summary><span class="row-sub">${esc(hoursText(hoursOf[b.id]))}</span></details>`; })() : ""}
        ${offerRows.filter((o) => o.business_id === b.id).map((o) => `<details class="offer" data-biz="${b.id}:offer"><summary>🏷️ <b>${esc(o.title)}</b> · έως ${esc(o.ends.split("-").reverse().slice(0, 2).join("/"))}</summary>
          ${o.details ? `<span>${esc(o.details)}</span>` : ""}${o.code ? ` Κωδικός: <code>${esc(o.code)}</code>` : ""}</details>`).join("")}
        ${b.website ? `<a class="row-action" href="${safeUrl(b.website)}" data-biz="${b.id}:web" rel="noopener nofollow" target="_blank">Ιστοσελίδα ↗</a>` : ""}
        ${b.address ? `<a class="row-action" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${b.name}, ${b.address}`)}" data-biz="${b.id}:map" rel="noopener" target="_blank">Χάρτης ↗</a>` : ""}
      </span>
      ${b.phone ? `<span class="actions"><a class="icon-btn green" href="tel:${esc(b.phone)}" data-biz="${b.id}:tel" aria-label="Κλήση">${ICON.phone}</a></span>` : ""}
    </div>`).join("") : `<p class="empty">Δεν υπάρχουν ακόμη επιχειρήσεις εδώ.</p>`}</div>
    <p class="note">Οι καταχωρίσεις είναι επί πληρωμή και ελέγχονται πριν δημοσιευτούν. Τα στοιχεία τα δίνουν οι ίδιες οι επιχειρήσεις.</p>`;
  return layout({ title: "Οδηγός επιχειρήσεων", heading: "Οδηγός επιχειρήσεων", sub: "Τοπικές επιχειρήσεις", body, path: "/odigos", active: "home" });
}

function leadForm(state = {}) {
  const v = (k) => esc(state[k] || "");
  const body = `
    ${state.error ? `<p class="banner error">${esc(state.error)}</p>` : ""}
    <form class="group form" method="post" action="/odigos/epikoinonia">
      <p class="prose">Η καταχώριση στον οδηγό είναι επί πληρωμή. Αφήστε μας τα στοιχεία σας και θα επικοινωνήσουμε
        για τις επιλογές (απλή καταχώριση ή προβολή ως ★ Υποστηρικτής).</p>
      <label><span>Επιχείρηση <span class="muted">(υποχρεωτικό)</span></span><input name="business" required maxlength="120" value="${v("business")}"></label>
      <label><span>Ονοματεπώνυμο</span><input name="name" maxlength="80" value="${v("name")}"></label>
      <label><span>Email ή τηλέφωνο <span class="muted">(υποχρεωτικό)</span></span><input name="contact" required maxlength="120" value="${v("contact")}"></label>
      <label><span>Μήνυμα <span class="muted">(προαιρετικό)</span></span><textarea name="message" maxlength="800" rows="4">${v("message")}</textarea></label>
      <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <p class="note">Τα στοιχεία σας τα βλέπει μόνο η ομάδα του site και χρησιμοποιούνται μόνο για να σας απαντήσουμε.</p>
      <button class="primary-btn" type="submit">Αποστολή</button>
    </form>`;
  return layout({ title: "Καταχώριση επιχείρησης", heading: "Καταχώριση επιχείρησης", sub: "Οδηγός επιχειρήσεων", body, path: "/odigos/epikoinonia" });
}

async function submitLead(request, env) {
  const f = await request.formData();
  const get = (k, max) => String(f.get(k) || "").trim().slice(0, max);
  const lead = { business: get("business", 120), name: get("name", 80), contact: get("contact", 120), message: get("message", 800) };
  if (get("website", 50)) return thanksPage();
  if (lead.business.length < 2 || lead.contact.length < 5) return leadForm({ ...lead, error: "Συμπληρώστε επιχείρηση και στοιχεία επικοινωνίας." });
  const ip = request.headers.get("cf-connecting-ip") || "";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`lead|${todayAthens()}|${ip}`));
  const ipHash = [...new Uint8Array(digest)].slice(0, 12).map((x) => x.toString(16).padStart(2, "0")).join("");
  const { results } = await env.DB.prepare("SELECT COUNT(*) AS n FROM business_leads WHERE ip_hash = ?").bind(ipHash).all();
  if ((results[0]?.n || 0) >= 3) return leadForm({ ...lead, error: "Έχετε στείλει αρκετά μηνύματα σήμερα." });
  await env.DB.prepare("INSERT INTO business_leads (created_at, business, name, contact, message, ip_hash) VALUES (?,?,?,?,?,?)")
    .bind(new Date().toISOString(), lead.business, lead.name, lead.contact, lead.message, ipHash).run();
  await emailOwner(env, "Νέα επιχείρηση για τον οδηγό", { Επιχείρηση: lead.business, Όνομα: lead.name, Επικοινωνία: lead.contact, Μήνυμα: lead.message });
  return layout({ title: "Ευχαριστούμε", heading: "Ευχαριστούμε!", sub: "Λάβαμε το μήνυμά σας",
    body: `<p class="empty">Θα επικοινωνήσουμε μαζί σας σύντομα. <a href="/odigos">Οδηγός επιχειρήσεων ›</a></p>` });
}

// ---------- Δήμοι ----------
// Each municipality its own colour block (color blocking), with its town and a landmark.
const MUN_COLOR = ["blue", "teal", "violet", "orange"];
function municipalitiesPage() {
  const body = `<div class="mun-grid">${MUNICIPALITIES.map((m, i) => `<a class="mun-card hero-${MUN_COLOR[i % 4]}" href="/dimos/${m.slug}">
    <span class="mun-obj">${glassTile("🏛️")}</span><b>${esc(m.short)}</b><small>${esc(m.town)}</small><span class="chev">›</span></a>`).join("")}</div>`;
  return layout({ title: "Δήμοι", heading: "Ο δήμος μου", sub: "Αργολίδα", body, path: "/dimos", active: "home" });
}

async function municipalityPage(db, mun) {
  const today = todayAthens();
  const since = new Date(Date.now() - 2 * 86400e3).toISOString().replace(/\.\d+Z$/, "Z");
  const [news, events, notices, power, common, decisions, councils] = await Promise.all([
    db.prepare(`SELECT * FROM articles WHERE status = 'published' AND municipality = ? AND category NOT IN (?, ?)
                ORDER BY published_at DESC LIMIT 20`).bind(mun.slug, OUTAGE, ALERT).all(),
    db.prepare(`SELECT * FROM articles WHERE status = 'published' AND municipality = ? AND event_date >= ?
                ORDER BY event_date LIMIT 10`).bind(mun.slug, today).all(),
    db.prepare(`SELECT * FROM articles WHERE status = 'published' AND municipality = ? AND category = ? AND published_at >= ?
                ORDER BY published_at DESC LIMIT 10`).bind(mun.slug, OUTAGE, since).all(),
    db.prepare("SELECT * FROM power_outages WHERE municipality = ? AND end_iso >= ? ORDER BY start_iso LIMIT 20").bind(mun.slug, nowAthensIso()).all(),
    loadCommon(db),
    db.prepare("SELECT * FROM diavgeia WHERE municipality = ? ORDER BY day DESC, fetched_at DESC LIMIT 8").bind(mun.slug).all(),
    db.prepare(`SELECT c.date, c.title, a.url, a.summary FROM calendar_items c JOIN articles a ON a.id = c.article_id
                WHERE a.status = 'published' AND a.municipality = ? AND c.date >= ? AND c.title LIKE '%υμβούλ%'
                ORDER BY c.date LIMIT 5`).bind(mun.slug, today).all(),
  ]);
  const w = common.weather.filter((x) => x.municipality === mun.slug);
  const ph = common.pharmacies.filter((x) => x.municipality === mun.slug);
  const stat = (href, icon, n, label) => `<a class="stat" href="${href}"><span class="strip-icon">${icon}</span><b>${n}</b><small>${label}</small></a>`;
  const body = `
    ${w.length ? weatherBar(w) : ""}
    <div class="stat-hero stat-4">
      ${stat(`/efimeries?dimos=${mun.slug}`, "💊", ph.length, "φαρμακεία σήμερα")}
      ${stat("#diakopes", "⚡", power.results.length + notices.results.length, "διακοπές")}
      ${stat(`/ekdiloseis?dimos=${mun.slug}`, "📅", events.results.length, "εκδηλώσεις")}
      ${stat("#diavgeia", "📋", decisions.results.length, "αποφάσεις")}
    </div>
    ${ph.length ? `<h2 class="section-head"><a href="/efimeries?dimos=${mun.slug}">Εφημερεύοντα φαρμακεία ›</a></h2>
      <div class="group">${ph.map(pharmacyRow).join("")}</div>` : ""}
    ${power.results.length || notices.results.length ? `<h2 class="section-head" id="diakopes">Διακοπές νερού &amp; ρεύματος</h2>
      <div class="group">${power.results.map(powerRow).join("")}${notices.results.map(noticeRow).join("")}</div>` : ""}
    ${events.results.length ? `<h2 class="section-head"><a href="/ekdiloseis?dimos=${mun.slug}">Εκδηλώσεις ›</a></h2>
      <div class="group">${events.results.map((e) => eventRow(e)).join("")}</div>` : ""}
    ${councils.results.length ? `<h2 class="section-head">Δημοτικό συμβούλιο</h2><div class="group">${councils.results.map((c) => `<a class="row row-link" href="${esc(c.url)}" rel="noopener">
      <span class="row-main"><span class="row-title">${esc(c.title)}</span><span class="row-sub">${esc(abstract(c.summary))}</span></span>
      <span class="badge-num plain">${esc(c.date.split("-").reverse().slice(0, 2).join("/"))}</span></a>`).join("")}</div>` : ""}
    ${decisions.results.length ? `<h2 class="section-head" id="diavgeia">Αποφάσεις στη Διαύγεια</h2><div class="group">${decisions.results.map(decisionRow).join("")}</div>
      <p class="note">Διαγωνισμοί, αναθέσεις και συμβάσεις του δήμου από τη <a href="https://diavgeia.gov.gr/" rel="noopener">Διαύγεια</a>. Ο απλός τίτλος είναι δικός μας· ισχύει το επίσημο κείμενο.</p>` : ""}
    <h2 class="section-head">Ειδήσεις</h2>
    ${news.results.length ? `<div class="feed">${news.results.map(card).join("")}</div>` : `<p class="empty">Δεν υπάρχουν ακόμη ειδήσεις για τον δήμο.</p>`}`;
  return layout({ title: mun.name, heading: mun.name, sub: "Ο δήμος μου", body, path: `/dimos/${mun.slug}`, active: "home",
    description: `Ειδήσεις, φαρμακεία, διακοπές, εκδηλώσεις και καιρός για τον ${mun.name}.` });
}

const euro = (n) => new Intl.NumberFormat("el-GR", { maximumFractionDigits: 0 }).format(n) + " €";
function decisionRow(d) {
  return `<a class="row row-link" href="https://diavgeia.gov.gr/decision/view/${encodeURIComponent(d.ada)}" rel="noopener">
    <span class="row-main"><span class="row-title">${esc(d.plain || d.subject)}</span>
    <span class="row-sub">${esc(d.day.split("-").reverse().join("/"))}${d.plain ? ` · ${esc(d.subject.slice(0, 120))}${d.subject.length > 120 ? "…" : ""}` : ""}</span></span>
    ${d.amount ? `<span class="badge-num plain">${euro(d.amount)}</span>` : `<span class="chev">›</span>`}</a>`;
}

// ---------- English (essentials for visitors; no AI translation) ----------
async function englishPage(db) {
  const today = todayAthens();
  const [{ pharmacies, weather, fire }, events] = await Promise.all([loadCommon(db),
    db.prepare(`SELECT id, title, place FROM articles WHERE status = 'published' AND event_date >= ? AND event_date <= ?
                ORDER BY event_date LIMIT 8`).bind(today, addDays(today, 2)).all()]);
  const free = freeEntry(today), next = nextFreeEntry(addDays(today, 1));
  const fireTop = (fire || []).filter((f) => f.level >= 3).sort((a, b) => b.level - a.level)[0];
  const seaRows = weather.filter((w) => w.d?.sea?.temp != null);
  const body = `
    <div class="group prose" lang="en"><p>Essentials for visitors to Argolida (Nafplio, Argos, Epidaurus, Ermionida).
      News and event titles are written in Greek; everything else on this page is in English.</p></div>
    ${fireTop ? `<p class="banner error" lang="en">🔥 <b>${["", "Low", "Moderate", "High", "Very high", "Extreme"][fireTop.level]} wildfire risk</b>
      ${fireTop.day === today ? "today" : "tomorrow"} (Civil Protection category ${fireTop.level}/5). No fires or barbecues outdoors; report any fire on <a href="tel:199">199</a>.</p>` : ""}
    <h2 class="section-head" lang="en">Emergency numbers</h2>
    <div lang="en">${callGrid([["Emergency (all services)", "112"], ["Ambulance", "166"], ["Police", "100"], ["Fire brigade", "199"],
      ["Coast guard", "108"], ["Tourist police Nafplio", "2752098728"]].map(([label, phone]) => ({ label, phone })))}</div>
    <h2 class="section-head" lang="en">Earthquakes &amp; tsunami</h2>
    <div class="group prose" lang="en"><p><b>Android:</b> Settings → Safety &amp; emergency → Earthquake alerts (location on) gives a few seconds' warning before shaking.
      Keep <b>emergency alerts</b> on (Android and iPhone): official tsunami warnings come from Civil Protection via 112.
      In an earthquake: drop, cover, hold on. At the shore, after strong shaking or if the sea suddenly pulls back, move to higher ground at once — don't wait for a message.</p></div>
    <h2 class="section-head" lang="en">Hospitals &amp; health centres</h2>
    <p class="banner" lang="en">For emergencies call <a href="tel:166"><b>166</b></a>. General duty is shared between the Argos and Nafplio
      units of the General Hospital of Argolida — call before you go.</p>
    <div class="group">${HEALTH.filter((h) => h.phone).map(healthRow).join("")}</div>
    <h2 class="section-head" lang="en">Pharmacies on duty today</h2>
    <div class="group">${pharmacies.length ? pharmacies.map(pharmacyRow).join("") : `<p class="row muted" lang="en">No data yet.</p>`}</div>
    <p class="note" lang="en">Source: Pharmaceutical Association of Argolida. Duty runs 08:00–08:00; please call first.</p>
    <h2 class="section-head" lang="en">Weather now</h2>
    <div class="group">${weather.map((w) => `<a class="row row-link" href="/kairos"><span class="row-main"><span class="row-title">${esc(w.place)}</span></span>
      <span class="badge-num plain">${weatherOf(w.code, w.d?.is_day ?? 1, w.d?.precip || 0)[1]} ${r0(w.temp_c)}°C · ${r0(w.temp_min)}°/${r0(w.temp_max)}°</span></a>`).join("")}</div>
    ${seaRows.length ? `<h2 class="section-head" lang="en">Sea today</h2><div class="group">${seaRows.map((w) => `<a class="row row-link" href="/paralies"><span class="row-main"><span class="row-title">${esc(w.place)}</span></span>
      <span class="badge-num plain">🌊 ${r0(w.d.sea.temp)}°C${w.d.sea.wave != null ? ` · waves ${w.d.sea.wave.toFixed(1)} m` : ""}</span></a>`).join("")}</div>` : ""}
    <h2 class="section-head" lang="en">Live cameras</h2>${camsGroup("en")}
    ${events.results.length ? `<h2 class="section-head" lang="en">What's on (next 3 days)</h2>
      <div class="group">${events.results.map((e) => `<a class="row row-link" href="/a/${encodeURIComponent(e.id)}"><span class="row-main"><span class="row-title" lang="el">${esc(e.title)}</span>
      ${e.place ? `<span class="row-sub" lang="el">${esc(e.place)}</span>` : ""}</span><span class="chev">›</span></a>`).join("")}</div>
      <p class="note" lang="en">Titles in Greek. Full list: <a href="/ekdiloseis">events</a> · <a href="/sinema">cinema &amp; theatre</a>.</p>` : ""}
    <h2 class="section-head" lang="en">Museums &amp; archaeological sites</h2>
    <div class="group" lang="en">${EN_SITES.map(([name, place]) => `<a class="row row-link" href="${SITES_URL}" rel="noopener" target="_blank"><span class="row-main">
      <span class="row-title">${name}</span><span class="row-sub">${place}</span></span><span class="chev">↗</span></a>`).join("")}</div>
    <p class="banner ${free ? "ok" : ""}" lang="en">${free ? "<b>Entry is free today</b> at state sites and museums."
      : `Next free-entry day: <b>${next ? next.split("-").reverse().join("/") : "—"}</b>.`}
      Free entry: 1st &amp; 3rd Sunday Nov–Mar, 6/3, 25/3, 18/4, 18/5, 28/10, last weekend of September.
      Hours: <a href="${SITES_URL}" rel="noopener">odysseus.culture.gr</a>.</p>
    <h2 class="section-head" lang="en">Getting around</h2>
    <div class="group" lang="en"><a class="row row-link" href="https://www.ktelargolida.gr/en/" rel="noopener" target="_blank"><span class="row-main">
      <span class="row-title">KTEL Argolida buses</span><span class="row-sub">Nafplio, Argos, Athens, Epidaurus · ticket office +30 27520 27323</span></span><span class="chev">↗</span></a>
      <a class="row row-link" href="https://openferry.com/en/destinations/greece/porto-heli" rel="noopener" target="_blank"><span class="row-main">
      <span class="row-title">Ferries &amp; flying dolphins</span><span class="row-sub">Porto Heli &amp; Ermioni ↔ Spetses, Hydra, Poros, Piraeus</span></span><span class="chev">↗</span></a></div>
    <h2 class="section-head" lang="en">Good to know</h2>
    <div class="group prose" lang="en"><p>Shops usually open 9:00–14:30, and on Tuesday, Thursday and Friday also 17:30–21:00; on Sundays most shops are closed
      (tavernas, cafés and tourist shops stay open).
      Pharmacies on duty are open overnight — see the list above.</p></div>`;
  return layout({ title: "Argolida essentials", heading: "Argolida", sub: "Essentials in English", body, path: "/en", active: null,
    description: "Emergency numbers, hospitals, pharmacies on duty, weather and museums in Argolida, Greece." });
}

// Monthly report for a paying business (print → PDF from the browser): guide views, clicks per day, offers.
async function sponsorReport(db, id, month) {
  const m = /^\d{4}-\d{2}$/.test(month || "") ? month : todayAthens().slice(0, 7);
  const [y, mo] = m.split("-").map(Number);
  const last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const from = `${m}-01`, to = `${m}-${String(last).padStart(2, "0")}`;
  const prev = mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, "0")}`;
  const { results: [b] } = await db.prepare("SELECT * FROM businesses WHERE id = ?").bind(id).all();
  if (!b) return `<p class="empty">Δεν βρέθηκε η επιχείρηση.</p>`;
  const [{ results: clicks }, { results: views }, { results: offers }] = await Promise.all([
    db.prepare("SELECT day, key, SUM(views) AS n FROM page_stats WHERE kind = 'biz' AND key LIKE ? AND day BETWEEN ? AND ? GROUP BY day, key")
      .bind(`${id}:%`, from, to).all(),
    db.prepare("SELECT SUM(views) AS n FROM page_stats WHERE kind = 'page' AND (key = '/odigos' OR key LIKE '/odigos?%') AND day BETWEEN ? AND ?").bind(from, to).all(),
    db.prepare("SELECT title, ends, created_at FROM offers WHERE business_id = ? AND ends >= ? AND substr(created_at, 1, 10) <= ?").bind(id, from, to).all(),
  ]);
  const total = (k) => clicks.filter((c) => c.key === `${id}:${k}`).reduce((a, c) => a + c.n, 0);
  const byDay = {};
  for (const c of clicks) byDay[c.day] = (byDay[c.day] || 0) + c.n;
  const days = Object.keys(byDay).sort();
  const max = Math.max(1, ...Object.values(byDay));
  const monthName = new Intl.DateTimeFormat("el-GR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, mo - 1, 1)));
  return `<div class="report">
    <nav class="chips no-print"><a class="chip" href="/admin/report?id=${id}&m=${prev}">‹ Προηγούμενος μήνας</a>
      <button class="chip" type="button" onclick="print()">Εκτύπωση / PDF</button><a class="chip" href="/admin/businesses">Επιχειρήσεις</a></nav>
    <h2>${esc(b.name)}</h2><p class="muted">Αναφορά προβολής στο argolikes.gr · ${esc(monthName)}</p>
    <div class="group">${[["Προβολές του Οδηγού επιχειρήσεων", views[0]?.n || 0], ["📞 Κλήσεις από το site", total("tel")], ["🌐 Επισκέψεις στην ιστοσελίδα σας", total("web")],
      ["🗺️ Ανοίγματα χάρτη / οδηγιών", total("map")], ["🏷️ Ανοίγματα προσφοράς", total("offer")]]
      .map(([k, n]) => `<div class="row"><span class="row-main"><span class="row-title">${k}</span></span><span class="badge-num plain">${n}</span></div>`).join("")}</div>
    ${days.length ? `<h3>Ενέργειες ανά ημέρα</h3><div class="group">${days.map((d) => `<div class="row"><span class="row-main"><span class="row-title">${esc(d.split("-").reverse().slice(0, 2).join("/"))}</span>
      <span class="stat-bar" style="width:${Math.round((byDay[d] / max) * 100)}%"></span></span><span class="badge-num plain">${byDay[d]}</span></div>`).join("")}</div>` : ""}
    ${offers.length ? `<h3>Προσφορές του μήνα</h3><div class="group">${offers.map((o) => `<div class="row"><span class="row-main"><span class="row-title">${esc(o.title)}</span>
      <span class="row-sub">έως ${esc(o.ends.split("-").reverse().join("/"))}</span></span></div>`).join("")}</div>` : ""}
    <p class="note">Μετράμε μόνο πραγματικούς επισκέπτες (όχι bots) και σεβόμαστε το «Do Not Track». Οι «Προβολές του Οδηγού» αφορούν όλη τη σελίδα του Οδηγού.</p></div>`;
}

const EN_SITES = [["Mycenae — archaeological site &amp; museum", "Mykines"], ["Sanctuary of Asklepios &amp; Theatre of Epidaurus", "Lygourio"],
  ["Tiryns — archaeological site", "Tiryns"], ["Palamidi fortress", "Nafplio"], ["Archaeological Museum of Nafplio", "Nafplio"],
  ["Archaeological Museum of Argos", "Argos"], ["Ancient Theatre of Argos", "Argos"]];

// ---------- Admin (behind Cloudflare Access; the Worker checks the Access token too) ----------
let ACCESS_KEYS = null, ACCESS_KEYS_AT = 0;

async function accessUser(request, env) {
  if (!env.ACCESS_TEAM || !env.ACCESS_AUD) return null;
  const jwt = request.headers.get("cf-access-jwt-assertion");
  if (!jwt) return null;
  const [h, p, sig] = jwt.split(".");
  if (!sig) return null;
  const b64 = (x) => Uint8Array.from(atob(x.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((x.length + 3) % 4)), (c) => c.charCodeAt(0));
  const team = `https://${env.ACCESS_TEAM}.cloudflareaccess.com`;
  if (!ACCESS_KEYS || Date.now() - ACCESS_KEYS_AT > 3600e3) {
    const r = await fetch(`${team}/cdn-cgi/access/certs`);
    ACCESS_KEYS = (await r.json()).keys || [];
    ACCESS_KEYS_AT = Date.now();
  }
  let header, payload;
  try { header = JSON.parse(new TextDecoder().decode(b64(h))); payload = JSON.parse(new TextDecoder().decode(b64(p))); } catch { return null; }
  const jwk = ACCESS_KEYS.find((k) => k.kid === header.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64(sig), new TextEncoder().encode(`${h}.${p}`));
  const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!ok || !aud.includes(env.ACCESS_AUD) || payload.iss !== team || payload.exp * 1000 < Date.now()) return null;
  return payload.email || "admin";
}

async function admin(request, env, url, path) {
  const user = await accessUser(request, env);
  if (!user) {
    return html(layout({ title: "Admin", heading: "Admin", body: `<p class="empty">Η διαχείριση δεν είναι ενεργή ή δεν έχετε πρόσβαση.
      Δείτε το ΟΔΗΓΙΕΣ.md → «Σελίδα διαχείρισης».</p>` }), 403);
  }
  const db = env.DB;
  if (request.method === "POST") {
    if (request.headers.get("origin") !== url.origin) return html(notFoundPage(), 403);
    const f = await request.formData();
    const id = String(f.get("id") || ""), action = String(f.get("action") || "");
    const run = (sql, ...args) => db.prepare(sql).bind(...args).run();
    if (action === "biz-approve") await run("UPDATE businesses SET approved = 1 WHERE id = ?", id);
    if (action === "biz-feature") await run("UPDATE businesses SET featured = 1 - featured WHERE id = ?", id);
    if (action === "biz-delete") await run("DELETE FROM businesses WHERE id = ?", id);
    if (action === "tip-done") await run("UPDATE tips SET done = 1 WHERE id = ?", id);
    if (action === "ev-reject") await run("UPDATE event_submissions SET status = 'rejected' WHERE id = ?", id);
    if (action === "ev-publish") {
      const { results: [e] } = await db.prepare("SELECT * FROM event_submissions WHERE id = ? AND status = 'new'").bind(id).all();
      if (e) {
        const now = new Date().toISOString().replace(/\.\d+Z$/, "Z");
        const summary = [e.event_time ? `Ώρα: ${e.event_time}.` : "", `Τοποθεσία: ${e.place}.`, e.details].filter(Boolean).join(" ");
        await run(`INSERT OR IGNORE INTO articles (id, url, source, source_name, published_at, fetched_at, status, title, summary, category, municipality, place, event_date)
                   VALUES (?, ?, 'reader', 'Από τον διοργανωτή', ?, ?, 'published', ?, ?, 'Εκδηλώσεις', ?, ?, ?)`,
          `reader-${e.id}`, e.link || `${SITE.url}/a/reader-${e.id}`, now, now, e.title, summary, e.municipality, e.place, e.event_date);
        await run("UPDATE event_submissions SET status = 'published' WHERE id = ?", id);
      }
    }
    if (action === "post-publish") await run("UPDATE community_posts SET status = 'published' WHERE id = ?", id);
    if (action === "post-reject") await run("UPDATE community_posts SET status = 'rejected' WHERE id = ?", id);
    if (action === "post-resolve") await run("UPDATE community_posts SET status = 'resolved', resolved_at = ? WHERE id = ?", new Date().toISOString(), id);
    if (action === "lead-done") await run("UPDATE business_leads SET done = 1 WHERE id = ?", id);
    if (action === "biz-add" || action === "biz-edit") {
      const g = (k, max) => String(f.get(k) || "").trim().slice(0, max);
      const website = /^https?:\/\//i.test(g("website", 200)) ? g("website", 200) : "";
      const vals = [g("name", 120), BUSINESS_CATS.includes(g("category", 40)) ? g("category", 40) : "Άλλο",
        MUN_BY_SLUG[g("municipality", 40)] ? g("municipality", 40) : MUNICIPALITIES[0].slug, g("place", 80), g("address", 160),
        g("phone", 20).replace(/[^\d+]/g, ""), website, g("description", 200), g("contact", 120), f.get("featured") ? 1 : 0];
      let bizId = id;
      if (action === "biz-edit" && vals[0]) {
        await run(`UPDATE businesses SET name = ?, category = ?, municipality = ?, place = ?, address = ?, phone = ?, website = ?,
                   description = ?, contact = ?, featured = ? WHERE id = ?`, ...vals, id);
      } else if (action === "biz-add" && g("name", 120)) {
        const r = await run(`INSERT INTO businesses (name, category, municipality, place, address, phone, website, description, contact, approved, featured, created_at)
                   VALUES (?,?,?,?,?,?,?,?,?,1,?,?)`, g("name", 120), BUSINESS_CATS.includes(g("category", 40)) ? g("category", 40) : "Άλλο",
          MUN_BY_SLUG[g("municipality", 40)] ? g("municipality", 40) : MUNICIPALITIES[0].slug, g("place", 80), g("address", 160),
          g("phone", 20).replace(/[^\d+]/g, ""), website, g("description", 200), g("contact", 120), f.get("featured") ? 1 : 0, new Date().toISOString());
        bizId = String(r?.meta?.last_row_id ?? r?.lastInsertRowid ?? "");
      }
      const hours = g("hours", 300);
      if (bizId && hours && parseHours(hours)) await run("INSERT INTO business_hours (business_id, text) VALUES (?, ?) ON CONFLICT(business_id) DO UPDATE SET text = excluded.text", bizId, hours);
      if (bizId && !hours) await run("DELETE FROM business_hours WHERE business_id = ?", bizId);
    }
    const g2 = (k, max) => String(f.get(k) || "").trim().slice(0, max);
    const dateOk = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d);
    if (action === "offer-add" && g2("title", 120) && dateOk(g2("ends", 10))) {
      await run("INSERT INTO offers (business_id, title, details, code, ends, created_at) VALUES (?,?,?,?,?,?)", id, g2("title", 120),
        g2("details", 300), g2("code", 30), g2("ends", 10), new Date().toISOString());
    }
    if (action === "offer-delete") await run("DELETE FROM offers WHERE id = ?", id);
    if (action === "feature-event" && dateOk(g2("until", 10))) {
      await run("INSERT INTO featured_events (article_id, until, created_at) VALUES (?,?,?) ON CONFLICT(article_id) DO UPDATE SET until = excluded.until",
        id, g2("until", 10), new Date().toISOString());
    }
    if (action === "unfeature-event") await run("DELETE FROM featured_events WHERE article_id = ?", id);
    if (action === "job-add" && g2("title", 120) && g2("employer", 120) && g2("contact", 120) && dateOk(g2("ends", 10))) {
      await run("INSERT INTO job_ads (employer, title, details, place, contact, ends, created_at) VALUES (?,?,?,?,?,?,?)", g2("employer", 120),
        g2("title", 120), g2("details", 800), g2("place", 80), g2("contact", 120), g2("ends", 10), new Date().toISOString());
    }
    if (action === "job-delete") await run("DELETE FROM job_ads WHERE id = ?", id);
    if (action === "art-hide") await run("UPDATE articles SET status = 'skipped', skip_reason = 'hidden_admin' WHERE id = ?", id);
    if (action === "art-show") await run("UPDATE articles SET status = 'published', skip_reason = NULL WHERE id = ?", id);
    if (action === "art-cat" && CAT_SLUG[f.get("value")]) await run("UPDATE articles SET category = ? WHERE id = ?", String(f.get("value")), id);
    const back = String(f.get("back") || "");
    return Response.redirect(`${url.origin}${/^\/admin(\/[a-z]*)?(\?[\w=&%-]*)?$/.test(back) ? back : "/admin"}`, 303);
  }
  const form = (action, id, label, back, extra = "") => `<form method="post" action="/admin" class="inline">
    <input type="hidden" name="action" value="${action}"><input type="hidden" name="id" value="${esc(String(id))}">
    <input type="hidden" name="back" value="${esc(back)}">${extra}<button class="mini-btn">${label}</button></form>`;
  const nav = `<nav class="chips"><a class="chip" href="/admin"${path === "/admin" ? ' aria-current="page"' : ""}>Επισκόπηση</a>
    <a class="chip" href="/admin/articles"${path === "/admin/articles" ? ' aria-current="page"' : ""}>Ειδήσεις</a>
    <a class="chip" href="/admin/businesses"${path === "/admin/businesses" ? ' aria-current="page"' : ""}>Επιχειρήσεις</a>
    <a class="chip" href="/admin/leads"${path === "/admin/leads" ? ' aria-current="page"' : ""}>Αιτήματα επιχειρήσεων</a>
    <a class="chip" href="/admin/tips"${path === "/admin/tips" ? ' aria-current="page"' : ""}>Μηνύματα</a>
    <a class="chip" href="/admin/ekdiloseis"${path === "/admin/ekdiloseis" ? ' aria-current="page"' : ""}>Εκδηλώσεις αναγνωστών</a>
    <a class="chip" href="/admin/aggelies"${path === "/admin/aggelies" ? ' aria-current="page"' : ""}>Αγγελίες</a>
    <a class="chip" href="/admin/anafores"${path === "/admin/anafores" ? ' aria-current="page"' : ""}>Χαμένα &amp; προβλήματα</a>
    <a class="chip" href="/admin/stats"${path === "/admin/stats" ? ' aria-current="page"' : ""}>Επισκεψιμότητα</a></nav>`;
  let body = "";
  if (path === "/admin/articles") {
    const [{ results }, { results: feats }] = await Promise.all([
      db.prepare(`SELECT id, title, category, status, skip_reason, source_name, published_at, event_date FROM articles
        WHERE status = 'published' OR skip_reason IN ('hidden_admin', 'duplicate_manual') ORDER BY published_at DESC LIMIT 60`).all(),
      db.prepare("SELECT article_id, until FROM featured_events WHERE until >= ?").bind(todayAthens()).all()]);
    const featured = Object.fromEntries(feats.map((x) => [x.article_id, x.until]));
    body = `<div class="group">${results.map((a) => `<div class="row admin-row${a.status !== "published" ? " off" : ""}"><span class="row-main">
      <span class="row-kicker">${esc(a.category || "")} · ${esc(a.source_name)} · ${esc(shortDateTime(a.published_at))}${a.status !== "published" ? " · ΚΡΥΦΗ" : ""}</span>
      <a class="row-title" href="${storyUrl(a)}">${esc(a.title || a.id)}</a>
      <span class="admin-actions">
        ${a.status === "published" ? form("art-hide", a.id, "Απόκρυψη", path) : form("art-show", a.id, "Επαναφορά", path)}
        ${form("art-cat", a.id, "Αλλαγή", path, `<select name="value">${Object.keys(CAT_SLUG).map((c) => `<option${c === a.category ? " selected" : ""}>${esc(c)}</option>`).join("")}</select>`)}
        ${a.event_date ? (featured[a.id] ? `★ Προβολή έως ${esc(featured[a.id].split("-").reverse().join("/"))} ${form("unfeature-event", a.id, "Λήξη προβολής", path)}`
          : form("feature-event", a.id, "★ Προβολή (πληρωμένη)", path, `<input type="date" name="until" value="${esc(a.event_date)}" required>`)) : ""}
      </span></span></div>`).join("")}</div>`;
  } else if (path === "/admin/leads") {
    const { results } = await db.prepare("SELECT * FROM business_leads WHERE done = 0 ORDER BY created_at DESC LIMIT 100").all();
    body = `<div class="group">${results.map((l) => `<div class="row admin-row"><span class="row-main">
      <span class="row-kicker">${esc(shortDateTime(l.created_at))}</span>
      <span class="row-title">${esc(l.business)}</span>
      <span class="row-sub">${esc([l.name, l.contact].filter(Boolean).join(" · "))}</span>
      ${l.message ? `<span class="row-sub tip-msg">${esc(l.message)}</span>` : ""}
      <span class="admin-actions">${form("lead-done", l.id, "Έγινε ✓", path)}</span></span></div>`).join("") || `<p class="row muted">Κανένα νέο αίτημα.</p>`}</div>`;
  } else if (path === "/admin/businesses") {
    const since30 = addDays(todayAthens(), -29);
    const [{ results }, { results: clicks }, { results: hoursRows }, { results: offerRows }] = await Promise.all([
      db.prepare("SELECT * FROM businesses ORDER BY approved, created_at DESC LIMIT 200").all(),
      db.prepare("SELECT key, SUM(views) AS n FROM page_stats WHERE day >= ? AND kind = 'biz' GROUP BY key").bind(since30).all(),
      db.prepare("SELECT * FROM business_hours").all(),
      db.prepare("SELECT * FROM offers WHERE ends >= ? ORDER BY ends").bind(todayAthens()).all()]);
    const clickOf = Object.fromEntries(clicks.map((c) => [c.key, c.n]));
    const hoursOf = Object.fromEntries(hoursRows.map((h) => [h.business_id, h.text]));
    const v = (b, k) => esc(b?.[k] || "");
    // One form for adding and for editing a listing.
    const bizForm = (b) => `<form class="form" method="post" action="/admin"><input type="hidden" name="action" value="${b ? "biz-edit" : "biz-add"}">
        ${b ? `<input type="hidden" name="id" value="${b.id}">` : ""}<input type="hidden" name="back" value="${path}">
        <label><span>Όνομα</span><input name="name" required maxlength="120" value="${v(b, "name")}"></label>
        <label><span>Κατηγορία</span><select name="category">${BUSINESS_CATS.map((c) => `<option${b?.category === c ? " selected" : ""}>${esc(c)}</option>`).join("")}</select></label>
        <label><span>Δήμος</span><select name="municipality">${MUNICIPALITIES.map((m) => `<option value="${m.slug}"${b?.municipality === m.slug ? " selected" : ""}>${esc(m.name)}</option>`).join("")}</select></label>
        <label><span>Περιοχή</span><input name="place" maxlength="80" value="${v(b, "place")}"></label>
        <label><span>Διεύθυνση</span><input name="address" maxlength="160" value="${v(b, "address")}"></label>
        <label><span>Τηλέφωνο</span><input name="phone" maxlength="20" value="${v(b, "phone")}"></label>
        <label><span>Ιστοσελίδα</span><input name="website" type="url" maxlength="200" value="${v(b, "website")}"></label>
        <label><span>Περιγραφή</span><textarea name="description" maxlength="200" rows="2">${v(b, "description")}</textarea></label>
        <label><span>Επικοινωνία (ιδιωτικό)</span><input name="contact" maxlength="120" value="${v(b, "contact")}"></label>
        <label><span>Ωράριο <span class="muted">(π.χ. Δε-Πα 09:00-14:30, 17:30-21:00; Σα 09:00-15:00; Κυ κλειστά)</span></span>
          <input name="hours" maxlength="300" value="${esc(b ? hoursOf[b.id] || "" : "")}"></label>
        <label class="check"><input type="checkbox" name="featured"${b?.featured ? " checked" : ""}> ★ Υποστηρικτής (εμφανίζεται πρώτη)</label>
        <button class="primary-btn">${b ? "Αποθήκευση" : "Προσθήκη"}</button></form>`;
    body = `<details class="group add-biz"><summary class="row row-link"><span class="row-main"><span class="row-title">＋ Προσθήκη επιχείρησης (μετά την πληρωμή)</span></span></summary>
      ${bizForm(null)}</details>
    <div class="group">${results.map((b) => `<div class="row admin-row${b.approved ? "" : " pending"}"><span class="row-main">
      <span class="row-kicker">${b.approved ? (b.featured ? "★ Υποστηρικτής" : "Εγκεκριμένη") : "ΑΝΑΜΕΝΕΙ"} · ${esc(b.category)} · ${esc(MUN_BY_SLUG[b.municipality]?.short || "")}</span>
      <span class="row-title">${esc(b.name)}</span>
      <span class="row-sub">${esc([b.place, b.address, b.phone, b.website].filter(Boolean).join(" · "))}</span>
      ${b.description ? `<span class="row-sub">${esc(b.description)}</span>` : ""}
      <span class="row-sub">Επικοινωνία (ιδιωτικό): ${esc(b.contact || "-")}</span>
      <span class="row-sub">30 ημέρες: 📞 ${clickOf[`${b.id}:tel`] || 0} κλήσεις · 🌐 ${clickOf[`${b.id}:web`] || 0} ιστοσελίδα · 🗺️ ${clickOf[`${b.id}:map`] || 0} χάρτης · 🏷️ ${clickOf[`${b.id}:offer`] || 0} προσφορά
        · <a href="/admin/report?id=${b.id}">Μηνιαία αναφορά ›</a></span>
      ${hoursOf[b.id] ? `<span class="row-sub">🕘 ${esc(hoursText(parseHours(hoursOf[b.id])))}</span>` : ""}
      ${offerRows.filter((o) => o.business_id === b.id).map((o) => `<span class="row-sub">🏷️ ${esc(o.title)} · έως ${esc(o.ends.split("-").reverse().join("/"))} ${form("offer-delete", o.id, "Διαγραφή", path)}</span>`).join("")}
      <details class="edit-biz"><summary class="mini-btn">Επεξεργασία</summary>${bizForm(b)}</details>
      <details class="edit-biz"><summary class="mini-btn">＋ Προσφορά</summary><form class="form" method="post" action="/admin">
        <input type="hidden" name="action" value="offer-add"><input type="hidden" name="id" value="${b.id}"><input type="hidden" name="back" value="${path}">
        <label><span>Τίτλος</span><input name="title" required maxlength="120" placeholder="π.χ. -20% στο μενού μεσημεριού"></label>
        <label><span>Λεπτομέρειες</span><input name="details" maxlength="300"></label>
        <label><span>Κωδικός <span class="muted">(προαιρετικό)</span></span><input name="code" maxlength="30"></label>
        <label><span>Ισχύει έως</span><input name="ends" type="date" required></label>
        <button class="primary-btn">Προσθήκη προσφοράς</button></form></details>
      <span class="admin-actions">${b.approved ? "" : form("biz-approve", b.id, "Έγκριση", path)}
        ${b.approved ? form("biz-feature", b.id, b.featured ? "Αφαίρεση ★" : "Υποστηρικτής ★", path) : ""}
        ${form("biz-delete", b.id, "Διαγραφή", path)}</span></span></div>`).join("") || `<p class="row muted">Καμία καταχώριση.</p>`}</div>`;
  } else if (path === "/admin/ekdiloseis") {
    const { results } = await db.prepare("SELECT * FROM event_submissions WHERE status = 'new' ORDER BY event_date LIMIT 100").all();
    body = `<div class="group">${results.map((e) => `<div class="row admin-row"><span class="row-main">
      <span class="row-kicker">${esc(longDate(e.event_date))}${e.event_time ? ` · ${esc(e.event_time)}` : ""} · ${esc(e.place)} · ${esc(MUN_BY_SLUG[e.municipality]?.short || "")}</span>
      <span class="row-title">${esc(e.title)}</span>
      <span class="row-sub tip-msg">${esc(e.details)}</span>
      ${e.link ? `<a class="row-sub" href="${safeUrl(e.link)}" rel="noopener nofollow" target="_blank">${esc(e.link)}</a>` : ""}
      ${e.contact ? `<span class="row-sub">Επικοινωνία: ${esc(e.contact)}</span>` : ""}
      <span class="admin-actions">${form("ev-publish", e.id, "Δημοσίευση", path)}${form("ev-reject", e.id, "Απόρριψη", path)}</span></span></div>`).join("")
      || `<p class="row muted">Καμία νέα εκδήλωση.</p>`}</div>
      <p class="note">Η δημοσίευση βάζει την εκδήλωση στο ημερολόγιο όπως τη γράψατε, με πηγή «Από τον διοργανωτή». Διορθώσεις: απορρίψτε και ζητήστε νέα αποστολή.</p>`;
  } else if (path === "/admin/stats") {
    const d = Number(url.searchParams.get("d"));
    body = await statsBody(db, [1, 7, 90].includes(d) ? d : 30);
  } else if (path === "/admin/aggelies") {
    const { results } = await db.prepare("SELECT * FROM job_ads ORDER BY ends DESC LIMIT 100").all();
    body = `<details class="group add-biz" open><summary class="row row-link"><span class="row-main"><span class="row-title">＋ Νέα αγγελία (μετά την πληρωμή)</span></span></summary>
      <form class="form" method="post" action="/admin"><input type="hidden" name="action" value="job-add"><input type="hidden" name="back" value="${path}">
        <label><span>Εργοδότης</span><input name="employer" required maxlength="120"></label>
        <label><span>Θέση</span><input name="title" required maxlength="120" placeholder="π.χ. Σερβιτόρος/α πλήρους απασχόλησης"></label>
        <label><span>Περιγραφή</span><textarea name="details" maxlength="800" rows="3"></textarea></label>
        <label><span>Περιοχή</span><input name="place" maxlength="80"></label>
        <label><span>Επικοινωνία (δημόσια)</span><input name="contact" required maxlength="120"></label>
        <label><span>Ισχύει έως</span><input name="ends" type="date" required></label>
        <button class="primary-btn">Δημοσίευση</button></form></details>
      <div class="group">${results.map((j) => `<div class="row admin-row${j.ends < todayAthens() ? " off" : ""}"><span class="row-main">
        <span class="row-kicker">${esc(j.employer)} · έως ${esc(j.ends.split("-").reverse().join("/"))}</span><span class="row-title">${esc(j.title)}</span>
        <span class="row-sub">${esc([j.place, j.contact].filter(Boolean).join(" · "))}</span>
        <span class="admin-actions">${form("job-delete", j.id, "Διαγραφή", path)}</span></span></div>`).join("") || `<p class="row muted">Καμία αγγελία.</p>`}</div>`;
  } else if (path === "/admin/report") {
    body = await sponsorReport(db, Number(url.searchParams.get("id")), url.searchParams.get("m"));
  } else if (path === "/admin/anafores") {
    const { results } = await db.prepare(`SELECT * FROM community_posts WHERE status IN ('new', 'published')
      ORDER BY status = 'new' DESC, created_at DESC LIMIT 100`).all();
    body = results.length ? `<div class="group">${results.map((p) => `<div class="row"><span class="row-main">
      <span class="row-title">${p.status === "new" ? "🆕 " : ""}${POST_KINDS[p.kind]}: ${esc(p.title)}</span>
      <span class="row-sub">${esc(p.details)}</span>
      <span class="row-sub">${esc([p.category, p.area, MUN_BY_SLUG[p.municipality]?.name, shortDateTime(p.created_at)].filter(Boolean).join(" · "))}
        ${p.contact_public ? ` · δημόσια: ${esc(p.contact_public)}` : ""}${p.contact_private ? ` · ιδιωτικά: ${esc(p.contact_private)}` : ""}</span></span>
      <span class="row-actions">${p.status === "new" ? form("post-publish", p.id, "Δημοσίευση", path) : ""}
        ${form("post-resolve", p.id, p.kind === "issue" ? "Λύθηκε" : "Βρέθηκε", path)}${form("post-reject", p.id, "Απόρριψη", path)}</span></div>`).join("")}</div>`
      : `<p class="empty">Δεν υπάρχουν αναφορές.</p>`;
  } else if (path === "/admin/tips") {
    const { results } = await db.prepare("SELECT * FROM tips WHERE done = 0 ORDER BY created_at DESC LIMIT 100").all();
    body = `<div class="group">${results.map((t) => `<div class="row admin-row"><span class="row-main">
      <span class="row-kicker">${esc(shortDateTime(t.created_at))}${t.area ? ` · ${esc(t.area)}` : ""}</span>
      <span class="row-title tip-msg">${esc(t.message)}</span>
      ${t.link ? `<a class="row-sub" href="${safeUrl(t.link)}" rel="noopener nofollow" target="_blank">${esc(t.link)}</a>` : ""}
      ${t.contact ? `<span class="row-sub">Επικοινωνία: ${esc(t.contact)}</span>` : ""}
      <span class="admin-actions">${form("tip-done", t.id, "Έγινε ✓", path)}</span></span></div>`).join("") || `<p class="row muted">Κανένα νέο μήνυμα.</p>`}</div>`;
  } else {
    const since = new Date(Date.now() - 86400e3).toISOString().replace(/\.\d+Z$/, "Z");
    const { results } = await db.prepare(`SELECT
      (SELECT COUNT(*) FROM articles WHERE status = 'published' AND fetched_at >= ?) AS pub24,
      (SELECT COUNT(*) FROM articles WHERE status = 'skipped' AND fetched_at >= ?) AS skip24,
      (SELECT COUNT(*) FROM businesses WHERE approved = 0) AS biz,
      (SELECT COUNT(*) FROM tips WHERE done = 0) AS tips,
      (SELECT COUNT(*) FROM community_posts WHERE status = 'new') AS posts,
      (SELECT COUNT(*) FROM business_leads WHERE done = 0) AS leads,
      (SELECT COUNT(*) FROM push_subs) AS subs,
      (SELECT value FROM meta WHERE key = 'last_run_news') AS lastnews`).bind(since, since).all();
    const r = results[0] || {};
    body = `<div class="group">${[["Δημοσιεύτηκαν (24ω)", r.pub24], ["Απορρίφθηκαν (24ω)", r.skip24], ["Επιχειρήσεις σε αναμονή", r.biz],
      ["Νέα μηνύματα αναγνωστών", r.tips], ["Νέα χαμένα & προβλήματα", r.posts], ["Αιτήματα επιχειρήσεων", r.leads], ["Συνδρομητές ειδοποιήσεων", r.subs], ["Τελευταία εκτέλεση ειδήσεων", r.lastnews ? shortDateTime(r.lastnews) : "-"]]
      .map(([k, v]) => `<div class="row"><span class="row-main"><span class="row-title">${k}</span></span><span class="badge-num plain">${esc(String(v ?? 0))}</span></div>`).join("")}</div>
      <p class="note">Συνδεδεμένος ως ${esc(user)}.</p>`;
  }
  const page = layout({ title: "Admin", heading: "Διαχείριση", sub: "argolikes.gr", body: nav + body, path });
  return new Response(page.replace("<head>", '<head>\n<meta name="robots" content="noindex">'),
    { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", ...SECURITY_HEADERS } });
}

// ---------- Ύπαιθρος ----------
const plainGreek = (t) => (t || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const dm = (d) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`;

// Αργολίδα is mainland: the 1–10/3 rabbit extension applies only on islands, so the season ends on HUNTING.end.
function huntingStatus(today) {
  const main = today >= HUNTING.start && today <= HUNTING.end;
  return { open: main, main,
    short: main ? `ανοιχτό έως ${dm(HUNTING.end)}` : "κλειστό",
    line: main ? `Ανοιχτό έως ${longDate(HUNTING.end)}`
      : today < HUNTING.start ? `Ανοίγει ${longDate(HUNTING.start)}` : "Κλειστό· ανοίγει ξανά τον Αύγουστο (με νέα απόφαση)" };
}

function fireStatus(today) {
  return fireSeason(today)
    ? { season: true, line: "Αντιπυρική περίοδος: καμία φωτιά στην ύπαιθρο" }
    : { season: false, line: "Κάψιμο κλαδεμάτων: επιτρέπεται με προϋποθέσεις" };
}

function ruralStrip(today) {
  const h = huntingStatus(today), f = fireStatus(today);
  const game = h.main ? gameToday(today).map((g) => g.name) : [];
  const gameLine = game.length ? `Θήραμα σήμερα: ${game.slice(0, 4).join(", ")}${game.length > 4 ? ` +${game.length - 4}` : ""}` : `Κυνήγι ${h.short}`;
  return `<a class="strip strip-sand" href="/ypaithros"><span class="strip-icon">${f.season ? "🔥" : "🌾"}</span>
    <span class="strip-text">Ύπαιθρος<small>${esc(f.line)}</small><small>${esc(gameLine)}</small></span><span class="chev">›</span></a>`;
}

// Next deadlines and payments: fixed ΑΑΔΕ calendar plus deadlines found in ΑΑΔΕ/ΟΠΕΚΑ announcements.
function deadlineItems(today, announced = []) {
  const fixed = upcomingDeadlines(today).map((d) => ({ date: d.date, title: d.title, kind: d.kind, sub: d.sub, url: d.url }));
  const more = announced.filter((a) => !sameAsFixed(fixed, a.deadline, a.title))
    .map((a) => ({ date: a.deadline, title: a.title, kind: a.kind || "προθεσμία" }));
  return [...fixed, ...more].sort((a, b) => a.date.localeCompare(b.date));
}

// An announcement repeats a fixed calendar entry when it is on the same day and shares its first word
// ("Συντάξεις", "ΟΠΕΚΑ", "Δώρο"...), so the automatic one is not shown twice.
function sameAsFixed(fixed, date, title) {
  const t = plainGreek(title);
  return fixed.some((f) => f.date === date && t.includes(plainGreek(f.title.split(/[\s:]/)[0])));
}

function deadlineStrip(today, announced) {
  const items = deadlineItems(today, announced);
  if (!items.length) return "";
  const line = (d) => `${d.title}: ${d.kind === "πληρωμή" ? "" : "έως "}${dm(d.date)}`;
  return `<a class="strip strip-teal" href="/epidomata"><span class="strip-icon">📅</span>
    <span class="strip-text">Προθεσμίες &amp; πληρωμές${items.slice(0, 2).map((d) => `<small>${esc(line(d))}</small>`).join("")}</span><span class="chev">›</span></a>`;
}

async function ruralPage(db) {
  const today = todayAthens();
  const since = new Date(Date.now() - 60 * 86400e3).toISOString().replace(/\.\d+Z$/, "Z");
  const [{ results }, { results: photoRows }] = await Promise.all([
    db.prepare(`SELECT * FROM articles WHERE status = 'published' AND published_at >= ?
                ORDER BY published_at DESC LIMIT 400`).bind(since).all(),
    db.prepare("SELECT * FROM photos").all()]);
  const photoOf = Object.fromEntries(photoRows.map((p) => [p.name, p]));
  const official = results.filter(indexable);
  const words = (a) => plainGreek(`${a.title} ${a.summary}`);
  const farm = official.filter((a) => FARM_WORDS.test(words(a))).slice(0, 10);
  const hunt = official.filter((a) => HUNT_WORDS.test(words(a))).slice(0, 5);
  const h = huntingStatus(today), f = fireStatus(today);
  const list = (rows, empty) => rows.length ? `<div class="group">${rows.map((a) => `<a class="row row-link" href="${storyHref(a)}"${linkAttrs(a)}>
      <span class="row-main"><span class="row-kicker">${esc(a.source_name)} · ${esc(timeAgo(a.published_at))}</span><span class="row-title">${esc(a.title)}</span></span><span class="chev">›</span></a>`).join("")}</div>`
    : `<p class="note">${empty}</p>`;
  const body = `
    <nav class="chips" aria-label="Ενότητες"><a class="chip" href="#fotia">Φωτιά &amp; κάψιμο</a><a class="chip" href="#kynigi">Κυνήγι</a><a class="chip" href="#agrotika">Αγροτικά</a></nav>

    <h2 class="section-head" id="fotia">Φωτιά, κάψιμο &amp; ψησταριά</h2>
    <div class="sec-hero ${f.season ? "cb-red" : "cb-fire"}"><span class="sec-hero-icon">🔥</span>
      <span class="sec-hero-txt"><small>${f.season ? "Αντιπυρική περίοδος" : "Κάψιμο κλαδεμάτων και χόρτων"}</small>
        <b>${f.season ? "Καμία φωτιά στην ύπαιθρο" : "Επιτρέπεται με προϋποθέσεις"}</b>
        <span>${f.season ? "1 Μαΐου – 31 Οκτωβρίου" : "Νοέμβριος – Απρίλιος"}</span></span></div>
    ${f.season ? "" : `<div class="rule-grid">
      <span class="rule"><span class="row-icon">📦</span>Σωρός κάτω από 10 m³</span>
      <span class="rule"><span class="row-icon">👨‍👩‍👧</span>Ενήλικας να επιβλέπει συνέχεια</span>
      <span class="rule"><span class="row-icon">🌬️</span>Όχι όταν φυσάει</span>
      <span class="rule"><span class="row-icon">🌿</span>Μακριά από δάσος και ξερά χόρτα</span>
      <a class="rule rule-call" href="tel:199"><span class="row-icon">📞</span>Πυροσβεστική 199</a></div>`}
    <div class="group prose"${f.season || clearingSeason(today) ? "" : " hidden"}>${f.season ? `
      <p>Από 1 Μαΐου έως 31 Οκτωβρίου απαγορεύεται το άναμμα φωτιάς στην ύπαιθρο για οποιονδήποτε λόγο:
        κάψιμο κλαδεμάτων και χόρτων, σκουπίδια, ψήσιμο σε δάση, χωράφια και ακτές με βλάστηση.</p>
      <p>Τις μέρες υψηλού κινδύνου απαγορεύονται και εργασίες που βγάζουν σπίθα ή φλόγα (κοπή, συγκόλληση, τροχός) στην ύπαιθρο.
        Δείτε τον <a href="https://civilprotection.gov.gr/" rel="noopener">χάρτη κινδύνου πυρκαγιάς της ημέρας</a>.</p>` : ""}
      ${clearingSeason(today) ? `<p><b>Καθαρισμός οικοπέδων:</b> πριν από την αντιπυρική περίοδο, με δήλωση στο
        <a href="https://akatharista.apps.gov.gr/" rel="noopener">Εθνικό Μητρώο</a>. Την ακριβή προθεσμία της χρονιάς την ανακοινώνει ο δήμος σας.</p>` : ""}
    </div>

    <h2 class="section-head" id="kynigi">Κυνήγι</h2>
    <div class="sec-hero ${h.main ? "cb-hunt" : "cb-grey"}"><span class="sec-hero-icon">🌾</span>
      <span class="sec-hero-txt"><small>Κυνηγετική περίοδος ${esc(HUNTING.season)}</small>
        ${h.main ? `<b>${daysLeft(today, HUNTING.end)} <span>ημέρες ακόμα</span></b><span>Ανοιχτό έως ${esc(longDate(HUNTING.end))} · σήμερα ${gameToday(today).length} από ${GAME.length} είδη</span>`
          : `<b>Κλειστό</b><span>${esc(h.line)}</span>`}</span></div>
    ${h.main ? `<h3 class="sub-head">Επιτρέπεται σήμερα</h3>
    <div class="game-grid">${[...GAME].sort((a, b) => gameToday(today).includes(b) - gameToday(today).includes(a)).map((g) => {
      const ok = gameToday(today).includes(g);
      const inSeason = today >= g.from && today <= g.to;
      const when = `${dm(g.from)} – ${dm(g.to)}${g.days === "wss" ? " · Τετ, Σάβ, Κυρ" : ""}`;
      const ph = photoOf[g.name];
      return `<div class="game-card${ok ? " ok" : ""}">
        <span class="game-photo"><span class="strip-icon">🌾</span>${ph ? `<img src="${esc(photoSrc(ph.url))}" alt="${esc(g.name)}" loading="lazy" ${IMG_RETRY}>` : ""}
          <b class="game-badge">${ok ? "Σήμερα ναι" : inSeason ? "Όχι σήμερα" : "Εκτός περιόδου"}</b></span>
        <span class="game-body"><b>${esc(g.name)}</b><small>${esc(when)}</small>
          ${g.limit ? `<small>Έως ${esc(g.limit)} ανά έξοδο</small>` : ""}${g.note ? `<small class="game-note">${esc(g.note)}</small>` : ""}
          ${ph ? `<small class="photo-credit">Φωτ.: <a href="${safeUrl(ph.page)}" rel="noopener">${esc(ph.artist)}</a>${ph.license ? `, ${esc(ph.license)}` : ""}</small>` : ""}</span></div>`;
    }).join("")}</div>` : ""}
    <div class="group prose">
      <p>Η περίοδος ξεκινά ${esc(longDate(HUNTING.start))} και τελειώνει ${esc(longDate(HUNTING.end))}. Η παράταση για αγριοκούνελο έως
        ${esc(longDate(HUNTING.rabbitEnd))} ισχύει μόνο σε νησιά, χωρίς σκύλο. Από 15/9 οι σκύλοι δίωξης επιτρέπονται μόνο Τετάρτη, Σάββατο και Κυριακή.
        Για ορτύκι, σιταρήθρα, πάπιες και τρυγόνι η ημερήσια δήλωση κάρπωσης (εφαρμογή ή SMS) είναι υποχρεωτική.
        Όλα τα είδη και οι εξαιρέσεις: ρυθμιστική απόφαση <a href="${safeUrl(HUNTING.url)}" rel="noopener">${esc(HUNTING.decision)}</a>.</p>
      <p>Πριν βγείτε, ελέγξτε για τοπικές απαγορεύσεις θήρας στην περιοχή σας (ανακοινώνονται από τη Διεύθυνση Δασών).</p>
    </div>
    ${list(hunt, "Καμία πρόσφατη ανακοίνωση για το κυνήγι στην Αργολίδα.")}

    <h2 class="section-head" id="agrotika">Αγροτικά: ψεκασμοί, ασθένειες, προθεσμίες</h2>
    ${list(farm, "Καμία πρόσφατη ανακοίνωση για ψεκασμούς ή καλλιέργειες τις τελευταίες 60 ημέρες.")}
    <p class="note">Από τις ανακοινώσεις της Περιφέρειας (ΔΑΟΚ Αργολίδας), των δήμων και της ΑΑΔΕ.</p>`;
  return layout({ title: "Ύπαιθρος", heading: "Ύπαιθρος", sub: "Φωτιά, κυνήγι, αγροτικά", body, path: "/ypaithros", active: "home",
    description: "Τι ισχύει σήμερα στην Αργολίδα για κάψιμο κλαδεμάτων, ψησταριά, κυνήγι και ψεκασμούς." });
}

function holidayHours(today) {
  if (today < HOLIDAY_HOURS.from || today > HOLIDAY_HOURS.to) return "";
  const days = HOLIDAY_HOURS.days.filter(([d]) => d >= today);
  if (!days.length) return "";
  return `<h2 class="section-head">Εορταστικό ωράριο καταστημάτων</h2>
    <div class="group">${days.map(([d, label, hours]) => `<div class="row"><span class="row-main"><span class="row-title">${esc(longDate(d))}</span>
      <span class="row-sub">${esc(label)}</span></span><span class="badge-num plain">${esc(hours)}</span></div>`).join("")}</div>
    <p class="note">Οι Κυριακές που μπορούν να ανοίξουν τα καταστήματα. Το ωράριο των καθημερινών το ορίζει ο εμπορικός σύλλογος κάθε πόλης.</p>`;
}

// Traffic for the owner (and, as numbers, for sponsors). Counted by countView(); daily totals only.
async function statsBody(db, days) {
  const from = addDays(todayAthens(), -(days - 1));
  const q = (sql, ...a) => db.prepare(sql).bind(...a).all().then((r) => r.results);
  const [daily, pages, refs, devices, topics, outs, bizc, bizn, refPages, hours] = await Promise.all([
    q(`SELECT day, SUM(CASE WHEN kind = 'entry' THEN views END) AS visits, SUM(CASE WHEN kind = 'page' THEN views END) AS views
       FROM page_stats WHERE day >= ? AND kind IN ('entry', 'page') GROUP BY day ORDER BY day DESC`, from),
    q("SELECT key, SUM(views) AS n FROM page_stats WHERE day >= ? AND kind = 'page' GROUP BY key ORDER BY n DESC LIMIT 25", from),
    q("SELECT key, SUM(views) AS n FROM page_stats WHERE day >= ? AND kind = 'ref' GROUP BY key ORDER BY n DESC LIMIT 15", from),
    q("SELECT key, SUM(views) AS n FROM page_stats WHERE day >= ? AND kind = 'device' GROUP BY key ORDER BY n DESC", from),
    q(`SELECT COALESCE(t.topics, 'ektakta') AS topics FROM push_subs s LEFT JOIN push_topics t ON t.endpoint = s.endpoint`),
    q("SELECT key, SUM(views) AS n FROM page_stats WHERE day >= ? AND kind = 'out' GROUP BY key ORDER BY n DESC LIMIT 25", from),
    q("SELECT key, SUM(views) AS n FROM page_stats WHERE day >= ? AND kind = 'biz' GROUP BY key ORDER BY n DESC LIMIT 50", from),
    q("SELECT id, name FROM businesses"),
    q("SELECT key, SUM(views) AS n FROM page_stats WHERE day >= ? AND kind = 'refpage' GROUP BY key ORDER BY n DESC LIMIT 20", from),
    q("SELECT key, SUM(views) AS n FROM page_stats WHERE day >= ? AND kind = 'hour' GROUP BY key ORDER BY key", from),
  ]);
  const bizName = Object.fromEntries(bizn.map((b) => [b.id, b.name]));
  const total = (rows, k) => rows.reduce((n, r) => n + (r[k] || 0), 0);
  const visits = total(daily, "visits"), views = total(daily, "views");
  const max = Math.max(1, ...daily.map((d) => d.views || 0));
  const list = (rows, label = (k) => k) => rows.length ? rows.map((r) => `<div class="row"><span class="row-main"><span class="row-title">${esc(label(r.key))}</span></span>
    <span class="badge-num plain">${r.n}</span></div>`).join("") : `<p class="row muted">Δεν υπάρχουν ακόμη στοιχεία.</p>`;
  const perTopic = PUSH_TOPICS.map(([k, label]) => ({ key: label, n: topics.filter((t) => `,${t.topics},`.includes(`,${k},`)).length }));
  const pick = [1, 7, 30, 90].map((d) => `<a class="chip" href="/admin/stats?d=${d}"${d === days ? ' aria-current="page"' : ""}>${d === 1 ? "Σήμερα" : `${d} ημέρες`}</a>`).join("");
  // Visits by hour of day (Athens), counted from 27/12/2026.
  const byHour = Object.fromEntries(hours.map((h) => [h.key, h.n]));
  const hourMax = Math.max(1, ...hours.map((h) => h.n));
  const hourChart = hours.length ? `<div class="hour-chart" role="img" aria-label="Επισκέψεις ανά ώρα">${Array.from({ length: 24 }, (_, i) => {
    const k = String(i).padStart(2, "0"), n = byHour[k] || 0;
    return `<span class="hour-col" title="${k}:00 · ${n}"><span class="hour-bar" style="height:${Math.round((n / hourMax) * 100)}%"></span><span class="hour-n">${n || ""}</span><span class="hour-k">${i % 3 ? "" : i}</span></span>`;
  }).join("")}</div>` : `<p class="row muted">Δεν υπάρχουν ακόμη στοιχεία.</p>`;
  return `<nav class="chips">${pick}</nav>
    <div class="group">${[["Επισκέψεις", visits], ["Προβολές σελίδων", views], ["Επισκέψεις ανά ημέρα (μέσος όρος)", Math.round(visits / Math.max(1, daily.length))],
      ["Συνδρομητές ειδοποιήσεων", topics.length]]
      .map(([k, v]) => `<div class="row"><span class="row-main"><span class="row-title">${k}</span></span><span class="badge-num plain">${v}</span></div>`).join("")}</div>
    <h2 class="section-head">Ανά ώρα${days === 1 ? " (σήμερα)" : ""}</h2><div class="group">${hourChart}</div>
    ${days === 1 ? "" : `<h2 class="section-head">Ανά ημέρα</h2>`}
    <div class="group">${daily.map((d) => `<div class="row stat-row"><span class="row-main"><span class="row-title">${esc(longDate(d.day))}</span>
      <span class="stat-bar" style="width:${Math.round(((d.views || 0) / max) * 100)}%"></span></span>
      <span class="badge-num plain">${d.visits || 0} / ${d.views || 0}</span></div>`).join("") || `<p class="row muted">Δεν υπάρχουν ακόμη στοιχεία.</p>`}</div>
    <p class="note">Επισκέψεις / προβολές σελίδων. Επίσκεψη = άνοιγμα του site από έξω (Google, Facebook, απευθείας).</p>
    <h2 class="section-head">Σελίδες</h2><div class="group">${list(pages)}</div>
    <h2 class="section-head">Από πού έρχονται</h2><div class="group">${list(refs)}</div>
    <h2 class="section-head">Από ποια σελίδα άλλου site</h2><div class="group">${list(refPages)}</div>
    <p class="note">Όταν το άλλο site στέλνει και τη σελίδα (π.χ. μια ανάρτηση ή ένα άρθρο). Το Google και τα περισσότερα στέλνουν μόνο το όνομά τους.</p>
    <h2 class="section-head">Κλικ σε εξωτερικούς συνδέσμους (ανά ιστότοπο)</h2><div class="group">${list(outs, (k) => (k === "tel" ? "Κλήσεις (tel:)" : k === "mailto" ? "Email (mailto:)" : k))}</div>
    <h2 class="section-head">Κλικ σε επιχειρήσεις (οδηγός)</h2><div class="group">${list(bizc, (k) => { const [id, what] = k.split(":"); return `${bizName[id] || "#" + id} · ${what === "tel" ? "κλήση" : what === "map" ? "χάρτης" : "ιστοσελίδα"}`; })}</div>
    <h2 class="section-head">Συσκευές</h2><div class="group">${list(devices, (k) => (k === "mobile" ? "Κινητό" : "Υπολογιστής"))}</div>
    <h2 class="section-head">Ειδοποιήσεις ανά θέμα</h2><div class="group">${list(perTopic)}</div>
    <p class="note">Χωρίς cookies και χωρίς προσωπικά δεδομένα: μόνο συνολικά νούμερα ανά ημέρα. Τα bots δεν μετράνε:
      από 27/12 μετράει μόνο ό,τι ανοίγει σελίδα όπως browser (γλώσσα, αίτημα σελίδας), οπότε οι αριθμοί πριν είναι πιο φουσκωμένοι.</p>`;
}

// ---------- Σινεμά & Θέατρο ----------
const SHOW_KINDS = { film: ["🎬", "Ταινία"], theatre: ["🎭", "Θέατρο"], music: ["🎵", "Μουσική"], kids: ["🧸", "Παιδικό"],
  exhibition: ["🖼️", "Έκθεση"], workshop: ["✏️", "Εργαστήρι"], other: ["📅", "Εκδήλωση"] };
const SHOW_FILTERS = [["", "Όλα"], ["film", "🎬 Σινεμά"], ["theatre", "🎭 Θέατρο"], ["kids", "🧸 Παιδικά"], ["music", "🎵 Μουσική"],
  ["ekd", "📅 Εκδηλώσεις"]];
// Line glyphs for the designed poster a show gets when neither TMDB nor the venue's page has a picture.
const KIND_GLYPH = {
  theatre: '<path d="M6 10h22v12a11 11 0 0 1-22 0z"/><path d="M11 17h3M20 17h3M12 24q5 4 10 0"/><path d="M30 18h12v10a10 10 0 0 1-16 8"/><path d="M33 25h2M38 25h2M33 33q3.5-3 7 0"/>',
  film: '<rect x="6" y="18" width="36" height="22" rx="3"/><path d="M6 18l34-8 2 7M14 16l5 3M24 13l5 4M34 11l5 4"/><path d="M20 25v9l8-4.5z"/>',
  music: '<path d="M18 36V10l20-4v26"/><circle cx="13" cy="36" r="5"/><circle cx="33" cy="32" r="5"/>',
  kids: '<path d="M24 6l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z"/>',
  exhibition: '<rect x="6" y="8" width="36" height="32" rx="3"/><path d="M6 34l11-11 8 8 6-6 11 11"/><circle cx="32" cy="17" r="3"/>',
  workshop: '<path d="M10 38l4-12 20-20 8 8-20 20z"/><path d="M28 12l8 8M10 38l12-4"/>',
  other: '<rect x="7" y="10" width="34" height="30" rx="4"/><path d="M7 19h34M16 6v8M32 6v8"/>',
};

// A show's poster: TMDB first, then the picture on the venue's own programme page (linked, never copied), and
// under both a designed poster in the site's style, which stays if a linked picture fails to load.
function posterArt(r, art, size, cls) {
  const tmdb = art.tmdb[r.title];
  const src = tmdb ? `https://image.tmdb.org/t/p/${size}${tmdb}` : art.src[`${r.venue}\u0001${r.title}`];
  const label = (SHOW_KINDS[r.kind] || SHOW_KINDS.other)[1];
  const venue = VENUES.find((v) => v.key === r.venue);
  return `<span class="${cls} poster-art k-${esc(r.kind in KIND_GLYPH ? r.kind : "other")}">
    <span class="pa-label">${esc(label)}</span>
    <svg class="pa-glyph" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${KIND_GLYPH[r.kind] || KIND_GLYPH.other}</svg>
    <b class="pa-title">${esc(r.title)}</b><span class="pa-venue">${esc(venue ? venue.name : "")}</span>
    ${src ? `<img src="${safeUrl(src)}" alt="Αφίσα: ${esc(r.title)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}</span>`;
}

const artNote = (art) => art.anyTmdb || art.anySrc ? `<p class="note">Αφίσες: ${[art.anySrc ? "από τις σελίδες των αιθουσών" : "",
  art.anyTmdb ? `<a href="https://www.themoviedb.org/" rel="noopener">TMDB</a> (This product uses the TMDB API but is not endorsed or certified by TMDB.)` : ""].filter(Boolean).join(" και ")}.</p>` : "";

async function loadArt(db) {
  const [{ results: t }, { results: s }] = await Promise.all([
    db.prepare("SELECT title, poster_path FROM posters WHERE poster_path IS NOT NULL").all(),
    db.prepare("SELECT venue, title, url FROM show_images").all()]);
  return { tmdb: Object.fromEntries(t.map((p) => [p.title, p.poster_path])),
    src: Object.fromEntries(s.map((p) => [`${p.venue}\u0001${p.title}`, p.url])), anyTmdb: t.length > 0, anySrc: s.length > 0 };
}

const showHref = (venue, title) => `/sinema/t?v=${encodeURIComponent(venue)}&t=${encodeURIComponent(title)}`;

// One film / show at one venue: every date and time in the next two weeks, and the venue's details.
async function showPage(db, venueKey, title) {
  const v = VENUES.find((x) => x.key === venueKey);
  if (!v || !title) return null;
  const today = todayAthens();
  const { results } = await db.prepare("SELECT * FROM shows WHERE venue = ? AND title = ? AND date >= ? ORDER BY date, time")
    .bind(venueKey, title, today).all();
  if (!results.length) return null;
  const art = await loadArt(db);
  const [icon, label] = SHOW_KINDS[results[0].kind] || SHOW_KINDS.other;
  const info = results.find((r) => r.info)?.info;
  const dates = [...new Set(results.map((r) => r.date))];
  const dayName = (d) => (d === today ? "Σήμερα" : d === addDays(today, 1) ? "Αύριο"
    : `${DAYS[new Date(d + "T12:00:00Z").getUTCDay()]} ${d.split("-").reverse().slice(0, 2).join("/")}`);
  const body = `
    <div class="show-hero">${posterArt(results[0], art, "w500", "poster-img")}</div>
    <p class="banner">${icon} ${esc(label)}${info ? ` · ${esc(info)}` : ""}</p>
    <h2 class="section-head">Προβολές &amp; ώρες</h2>
    <div class="group">${dates.map((d) => `<div class="row"><span class="row-main"><span class="row-title">${dayName(d)}</span>
      <span class="show-times">${results.filter((r) => r.date === d).map((r) => `<span>${esc(r.time)}</span>`).join("")}</span></span></div>`).join("")}</div>
    <h2 class="section-head">${esc(v.name)}</h2>
    <div class="group">
      <div class="row"><span class="row-main"><span class="row-kicker">${esc(v.type)} · ${esc(v.town)}</span>
        ${v.address ? `<span class="row-title">${esc(v.address)}</span>` : `<span class="row-title">${esc(v.town)}</span>`}</span>
        ${v.phone ? `<span class="actions"><a class="icon-btn green" href="tel:${esc(v.phone)}" aria-label="Κλήση ${esc(v.name)}">${ICON.phone}</a></span>` : ""}</div>
      ${v.url ? `<a class="row row-link" href="${safeUrl(v.url)}" rel="noopener" target="_blank"><span class="row-main"><span class="row-title">Πρόγραμμα &amp; εισιτήρια στη σελίδα της αίθουσας</span></span><span class="chev">↗</span></a>` : ""}
    </div>
    <p class="note">Ώρες όπως τις δημοσιεύει η αίθουσα· μπορεί να αλλάξουν. <a href="/sinema">Όλο το πρόγραμμα ›</a></p>${artNote(art)}`;
  return layout({ title: `${title} — ${v.name}`, heading: title, sub: `${v.name} · ${v.town}`, body, path: showHref(venueKey, title), active: "events",
    description: `${title}: ώρες προβολών στο ${v.name}, ${v.town}.` });
}

async function showsPage(db, kind) {
  const today = todayAthens();
  const k = SHOW_FILTERS.some(([v]) => v === kind) ? kind : "";
  const chips = `<nav class="chips" aria-label="Είδος">${SHOW_FILTERS.map(([v, l]) =>
      `<a class="chip" href="/sinema${v ? `?k=${v}` : ""}"${v === k ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</nav>`;
  if (k === "ekd") {  // the region's upcoming events, inside the same page
    const { results: ev } = await db.prepare(`SELECT * FROM articles WHERE status = 'published' AND event_date >= ?
                                              ORDER BY event_date, published_at LIMIT 60`).bind(today).all();
    const body = `${chips}
      ${ev.length ? `<div class="group">${ev.map((e) => eventRow(e)).join("")}</div>` : `<p class="empty">Δεν υπάρχουν προγραμματισμένες εκδηλώσεις.</p>`}
      <a class="more-link" href="/ekdiloseis">Όλες οι εκδηλώσεις ανά δήμο ›</a>`;
    return layout({ title: "Σινεμά & Θέατρο — Εκδηλώσεις", heading: "Σινεμά & Θέατρο", sub: "Αργολίδα", body, path: "/sinema?k=ekd", active: "events" });
  }
  const [{ results }, art] = await Promise.all([
    db.prepare(`SELECT * FROM shows WHERE date >= ? AND date <= ? ${k ? "AND kind = ?" : ""}
                ORDER BY date, time`).bind(...[today, addDays(today, 13), k].filter(Boolean)).all(),
    loadArt(db)]);
  const byVenue = Object.fromEntries(VENUES.map((v) => [v.key, v]));
  const days = [...new Set(results.map((r) => r.date))];
  const dayName = (d) => (d === today ? "Σήμερα" : d === addDays(today, 1) ? "Αύριο"
    : `${DAYS[new Date(d + "T12:00:00Z").getUTCDay()]} ${d.split("-").reverse().slice(0, 2).join("/")}`);
  const sections = days.map((d) => {
    const groups = [];  // one row per title + venue, with all its times that day
    for (const r of results.filter((x) => x.date === d)) {
      const g = groups.find((x) => x.title === r.title && x.venue === r.venue);
      g ? g.times.push(r.time) : groups.push({ ...r, times: [r.time] });
    }
    return `<h2 class="section-head" id="d-${d}">${dayName(d)}</h2><div class="group">${groups.map((g) => {
      const v = byVenue[g.venue] || { name: g.venue, town: "", url: "#" };
      const [, label] = SHOW_KINDS[g.kind] || SHOW_KINDS.other;
      return `<a class="row row-link show-row" href="${showHref(g.venue, g.title)}">
        ${posterArt(g, art, "w154", "show-thumb")}
        <span class="row-main"><span class="row-kicker">${esc(label)} · ${esc(v.name)} · ${esc(v.town)}</span>
          <span class="row-title">${esc(g.title)}</span>
          ${g.info ? `<span class="row-sub">${esc(g.info)}</span>` : ""}
          <span class="show-times">${g.times.map((t) => `<span>${esc(t)}</span>`).join("")}</span></span>
        <span class="chev">›</span></a>`;
    }).join("")}</div>`;
  }).join("");
  // Movie-ticket style rail: the next titles, one big poster card each.
  const rail = [];
  for (const r of results) {
    if (rail.length >= 10 || rail.some((x) => x.title === r.title)) continue;
    const same = results.filter((x) => x.title === r.title && x.date === r.date && x.venue === r.venue);
    rail.push({ ...r, times: [...new Set(same.map((x) => x.time))] });
  }
  const railHtml = rail.length ? `<div class="poster-rail" aria-label="Επόμενες προβολές">${rail.map((r) => `<a class="poster-card" href="${showHref(r.venue, r.title)}">
      ${posterArt(r, art, "w342", "poster-img")}
      <span class="poster-info"><b>${esc(r.title)}</b><small>${esc(dayName(r.date))} · ${esc((byVenue[r.venue] || { name: r.venue }).name)}</small>
      <span class="show-times">${r.times.map((t) => `<span>${esc(t)}</span>`).join("")}</span></span></a>`).join("")}</div>` : "";
  const dayChips = days.length > 1 ? `<nav class="day-chips" aria-label="Ημέρες">${days.slice(0, 7).map((d) => {
      const dt = new Date(d + "T12:00:00Z");
      return `<a href="#d-${d}"><small>${d === today ? "Σήμ." : DAYS[dt.getUTCDay()].slice(0, 2)}</small><b>${dt.getUTCDate()}</b></a>`; }).join("")}</nav>` : "";
  const body = `
    ${chips}
    ${railHtml}${dayChips}
    ${sections || `<p class="empty">Δεν βρέθηκε πρόγραμμα για τις επόμενες ημέρες.</p>`}
    ${artNote(art)}
    <a class="strip strip-teal" href="/imerologio"><span class="strip-icon">📅</span>
      <span class="strip-text">Παραστάσεις αργότερα<small>Θέατρο, συναυλίες και φεστιβάλ για όλη τη χρονιά στο Ημερολόγιο</small></span><span class="chev">›</span></a>
    <h2 class="section-head">Αίθουσες &amp; χώροι</h2>
    <div class="group">${VENUES.map((v) => `<div class="row"><span class="row-main">
      <span class="row-kicker">${esc(v.type)} · ${esc(v.town)}</span><span class="row-title">${esc(v.name)}</span>
      ${v.address ? `<span class="row-sub">${esc(v.address)}</span>` : ""}
      ${v.url ? `<a class="row-action" href="${safeUrl(v.url)}" rel="noopener" target="_blank">Πρόγραμμα &amp; εισιτήρια ↗</a>` : `<span class="row-sub">Πρόγραμμα: τηλεφωνικά</span>`}</span>
      ${v.phone ? `<span class="actions"><a class="icon-btn green" href="tel:${esc(v.phone)}" aria-label="Κλήση ${esc(v.name)}">${ICON.phone}</a></span>` : ""}
    </div>`).join("")}</div>
    <p class="note">Το πρόγραμμα διαβάζεται αυτόματα από τις σελίδες των αιθουσών και μπορεί να αλλάξει.
      Επιβεβαιώστε ώρες και εισιτήρια στην αίθουσα. Λείπει κάποιος χώρος; <a href="mailto:${esc(SITE.contactEmail)}">Γράψτε μας</a>.</p>`;
  return layout({ title: "Σινεμά & Θέατρο", heading: "Σινεμά & Θέατρο", sub: "Αργολίδα", body, path: "/sinema", active: "events",
    description: "Ταινίες και παραστάσεις στην Αργολίδα: Cine Valia Άργος, Cine Nafplio, Φουγάρο, Φεστιβάλ Επιδαύρου." });
}


function catChips(active, top = false) {
  const cats = Object.keys(CAT_SLUG).filter((c) => !top || !["Διακοπές", "Έκτακτο"].includes(c));
  return `<nav class="chips cat-chips${top ? " top" : ""}" aria-label="Κατηγορίες">
    <a href="/kat/ola" class="chip"${active === "ola" ? ' aria-current="page"' : ""}>Όλες</a>
    ${cats.map((c) => `<a href="/kat/${CAT_SLUG[c]}" class="chip"${active === CAT_SLUG[c] ? ' aria-current="page"' : ""}>${CAT_ICON[c] ? `${CAT_ICON[c]} ` : ""}${esc(c)}</a>`).join("")}
  </nav>${active ? `<script>(function(){var c=document.querySelector(".cat-chips [aria-current]");if(c)c.parentNode.scrollLeft=c.offsetLeft-16})()</script>` : ""}`;
}

function categoriesPage() {
  const body = `<div class="group">${Object.entries(CAT_SLUG).map(([c, slug]) => `<a class="row row-link" href="/kat/${slug}">
    <span class="row-main"><span class="row-title"><span class="dot c-${CAT_COLOR[c] || "gray"}"></span>${esc(c)}</span></span><span class="chev">›</span></a>`).join("")}</div>`;
  return layout({ title: "Κατηγορίες", heading: "Κατηγορίες", sub: "Αρχείο ειδήσεων", body, path: "/kat", active: "news" });
}

// Archive: newest first, PAGE_SIZE per page, ?p=2 for older.
// Official places for what a category's stories are about (tables, applications).
const CAT_LINKS = {
  "Αθλητικά": [["ΕΠΣ Αργολίδας", "https://www.epsarg.gr/"], ["Α1 ΕΠΣ: βαθμολογία", "https://www.sofascore.com/tournament/football/greece-amateur/a1-eps-argolidas/18918"],
    ["Α2 ΕΠΣ", "https://www.sofascore.com/tournament/football/greece-amateur/a2-eps-argolidas/18933"],
    ["Κύπελλο ΕΠΣ", "https://www.sofascore.com/en-us/tournament/soccer/greece-amateur/eps-argolidas-cup/22342"]],
  "Αιτήσεις & Προσλήψεις": [["ΑΣΕΠ", "https://www.asep.gr/"], ["ΔΥΠΑ: προγράμματα", "https://www.dypa.gov.gr/"],
    ["Δ/νση Β/θμιας Αργολίδας", "https://dide.arg.sch.gr/site/"], ["Δ/νση Α/θμιας Αργολίδας", "https://blogs.sch.gr/dipearg/"]],
};

async function categoryPage(db, cat, slug, page) {
  const offset = (page - 1) * PAGE_SIZE;
  const where = cat ? "status = 'published' AND category = ?" : "status = 'published'";
  const args = cat ? [cat] : [];
  const { results } = await db.prepare(`SELECT * FROM articles WHERE ${where} ORDER BY published_at DESC LIMIT ? OFFSET ?`)
    .bind(...args, PAGE_SIZE + 1, offset).all();
  const rows = results.slice(0, PAGE_SIZE);
  const older = results.length > PAGE_SIZE;
  const base = `/kat/${slug}`;
  const pager = `<nav class="pager">
    ${page > 1 ? `<a class="chip" href="${base}${page > 2 ? `?p=${page - 1}` : ""}">‹ Νεότερες</a>` : "<span></span>"}
    <span class="muted">Σελίδα ${page}</span>
    ${older ? `<a class="chip" href="${base}?p=${page + 1}">Παλαιότερες ›</a>` : "<span></span>"}
  </nav>`;
  const intro = page === 1 && CAT_LINKS[cat] ? `<nav class="chips wrap" aria-label="Χρήσιμοι σύνδεσμοι">${CAT_LINKS[cat]
    .map(([label, href]) => `<a class="chip" href="${href}" rel="noopener">${label} ↗</a>`).join("")}</nav>` : "";
  const body = `
    ${catChips(slug)}${intro}
    ${rows.length ? `<div class="feed">${rows.map(card).join("")}</div>` : `<p class="empty">Δεν υπάρχουν ειδήσεις σε αυτή τη σελίδα.</p>`}
    ${pager}`;
  const name = cat || "Όλες οι ειδήσεις";
  return layout({ title: page > 1 ? `${name} — σελίδα ${page}` : name, heading: name, sub: "Αρχείο",
    path: page > 1 ? `${base}?p=${page}` : base, body, active: "news" });
}

// RSS: the latest stories, our own titles and summaries, each linking to where we send readers.
async function rssFeed(db) {
  const { results } = await db.prepare(`SELECT * FROM articles WHERE status = 'published' AND category NOT IN (?, ?)
                                        ORDER BY published_at DESC LIMIT 30`).bind(OUTAGE, QUIET[0]).all();
  const items = results.map((a) => {
    const link = OWN_SOURCES.includes(a.source) ? `${SITE.url}${storyUrl(a)}` : a.url;
    return `<item><title>${esc(a.title)}</title><link>${esc(link)}</link><guid isPermaLink="false">${esc(a.id)}</guid>
<pubDate>${new Date(a.published_at).toUTCString()}</pubDate><category>${esc(a.category || "")}</category>
<description>${esc(abstract(a.summary))} (Πηγή: ${esc(a.source_name)})</description></item>`;
  }).join("\n");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>${esc(SITE.name)}</title><link>${SITE.url}/</link>
<description>Ειδήσεις και χρηστικά για την Αργολίδα</description><language>el</language>
${items}
</channel></rss>`, { headers: { "content-type": "application/rss+xml; charset=utf-8", "cache-control": "public, max-age=600" } });
}

async function sitemap(db) {
  const { results: rows } = await db.prepare(`SELECT id, published_at, source, source_name FROM articles WHERE status = 'published'
                                        ORDER BY published_at DESC LIMIT 5000`).all();
  const results = rows.filter(indexable);
  const fixed = ["/", "/nea", "/imerologio", "/epidomata", "/ypaithros", "/vouna", "/ekdromes", "/dromologia", "/paralies", "/sinema", "/ekdiloseis", "/ektakta", "/kairos", "/evdomada", "/xrisima", "/xartis", "/odigos", "/dimos", "/en", "/sxetika",
    ...MUNICIPALITIES.map((m) => `/dimos/${m.slug}`), "/efimeries", "/diakopes", "/kat", "/kat/ola", "/oroi", "/steile", "/steile-ekdilosi", "/eidopoiiseis", "/simera", "/douleies",
    ...Object.values(CAT_SLUG).map((s) => `/kat/${s}`),
    ...DUTY_TOWNS.map(([n]) => `/efimeries/${slugGr(n)}`), ...WEATHER_ORDER.map((p) => `/kairos/${slugGr(p)}`)];
  const urls = [...fixed.map((p) => `<url><loc>${SITE.url}${p}</loc></url>`),
    ...results.map((a) => `<url><loc>${SITE.url}${esc(storyUrl(a))}</loc><lastmod>${esc(a.published_at.slice(0, 10))}</lastmod></url>`)];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>`,
    { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
}

// Google News sitemap: indexable stories of the last 2 days (Google News reads only those).
async function newsSitemap(db) {
  const since = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 19);
  const { results: rows } = await db.prepare(`SELECT id, title, published_at, source, source_name FROM articles
    WHERE status = 'published' AND published_at >= ?1 ORDER BY published_at DESC LIMIT 1000`).bind(since).all();
  const urls = rows.filter(indexable).map((a) => `<url><loc>${SITE.url}${esc(storyUrl(a))}</loc><news:news><news:publication><news:name>${esc(SITE.name)}</news:name><news:language>el</news:language></news:publication><news:publication_date>${esc(a.published_at)}</news:publication_date><news:title>${esc(a.title)}</news:title></news:news></url>`);
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n${urls.join("\n")}\n</urlset>`,
    { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=600" } });
}

// llms.txt: plain summary for AI assistants (ChatGPT, Claude, Perplexity…), with the main sections and the latest stories.
async function llmsTxt(db) {
  const { results: rows } = await db.prepare(`SELECT id, title, published_at, source, source_name FROM articles
    WHERE status = 'published' ORDER BY published_at DESC LIMIT 60`).all();
  const latest = rows.filter(indexable).slice(0, 25);
  const sec = [["/efimeries", "Εφημερεύοντα φαρμακεία σε όλη την Αργολίδα, σήμερα"], ["/diakopes", "Διακοπές ρεύματος και νερού"],
    ["/ektakta", "Έκτακτα: σεισμοί, καιρικά φαινόμενα, προειδοποιήσεις"], ["/kairos", "Καιρός ανά πόλη, 7 ημέρες"],
    ["/ekdiloseis", "Εκδηλώσεις στην Αργολίδα"], ["/nea", "Ανακοινώσεις δήμων, Περιφέρειας, ΔΕΥΑ και σχολείων"],
    ["/dromologia", "Δρομολόγια ΚΤΕΛ"], ["/paralies", "Παραλίες"], ["/epidomata", "Επιδόματα και προθεσμίες"],
    ["/douleies", "Θέσεις εργασίας"], ["/odigos", "Οδηγός τοπικών υπηρεσιών"], ["/en", "English summary for visitors"]];
  const body = `# ${SITE.name}

> ${SITE.name} (argolikes.gr): τοπικές ειδήσεις και χρήσιμες πληροφορίες για την Αργολίδα (Άργος, Ναύπλιο, Επίδαυρος, Ερμιονίδα): εφημερεύοντα φαρμακεία, διακοπές ρεύματος/νερού, έκτακτα, καιρός, εκδηλώσεις και ανακοινώσεις φορέων. Οι περιλήψεις γράφονται με τη βοήθεια τεχνητής νοημοσύνης και κάθε είδηση παραπέμπει στην πηγή της.

Local news and practical information for Argolida, Greece: on-duty pharmacies, power/water outages, alerts, weather and events.

## Ενότητες
${sec.map(([p, t]) => `- [${t}](${SITE.url}${p})`).join("\n")}

## Πρόσφατα
${latest.map((a) => `- [${a.title}](${SITE.url}${storyUrl(a)}) (${a.published_at.slice(0, 10)})`).join("\n")}

## Άλλα
- [RSS](${SITE.url}/rss.xml) · [Sitemap](${SITE.url}/sitemap.xml) · [Πώς δουλεύουμε](${SITE.url}/oroi)
`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=900" } });
}

// IndexNow (Bing → ChatGPT search, Yandex, Seznam…): on each 15' cron, announce stories published since the previous run.
const INDEXNOW_KEY = "fe2dcafefc5b56ed5d0e2c5fb7ed4478";
async function indexNowPing(db) {
  try {
    const since = new Date(Date.now() - 16 * 60e3).toISOString().slice(0, 19);
    const { results: rows } = await db.prepare(`SELECT id, title, published_at, source, source_name FROM articles
      WHERE status = 'published' AND published_at >= ?1 LIMIT 200`).bind(since).all();
    const urlList = rows.filter(indexable).map((a) => `${SITE.url}${storyUrl(a)}`);
    if (!urlList.length) return;
    const r = await fetch("https://api.indexnow.org/indexnow", { method: "POST", headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: new URL(SITE.url).host, key: INDEXNOW_KEY, keyLocation: `${SITE.url}/${INDEXNOW_KEY}.txt`, urlList }) });
    console.log(`indexnow: ${urlList.length} urls → ${r.status}`);
  } catch (e) { console.log(`indexnow: ${e}`); }
}

// ---------- push notifications (Έκτακτο only) ----------
const PUSH_TOPICS = [
  ["ektakta", "⚠️ Έκτακτα", "Σεισμοί, πυρκαγιές, 112, κλειστοί δρόμοι. Αμέσως."],
  ["kairos", "🌦️ Καιρός", "Η πρόγνωση της ημέρας, κάθε πρωί στις 7:30."],
  ["diakopes", "⚡ Διακοπές νερού & ρεύματος", "Το πρωί, μόνο τις μέρες που υπάρχουν."],
  ["ekdiloseis", "📅 Εκδηλώσεις, σινεμά & θέατρο", "Τι γίνεται σήμερα, στις 10:00."],
  ["epidomata", "📋 Επιδόματα & προθεσμίες", "Νέες πλατφόρμες και προθεσμίες ΑΑΔΕ/ΟΠΕΚΑ, στις 12:00."],
  ["nea", "📰 Ειδήσεις", "Τα σημαντικότερα της ημέρας, στις 19:00."],
];

function notifyPage(vapidKey) {
  const body = `
    <div class="group prose">
      <h3>Επιλέξτε τι θέλετε να λαμβάνετε</h3>
      <p>Ειδοποιήσεις στο κινητό ή στον υπολογιστή, μόνο για ό,τι επιλέξετε. Το πολύ μία φορά τη μέρα για κάθε θέμα,
      εκτός από τα έκτακτα.</p>
      <div class="push-topics" id="push-topics">
        ${PUSH_TOPICS.map(([k, label, hint]) => `<label class="row push-topic"><input type="checkbox" name="topic" value="${k}"${k === "ektakta" ? " checked" : ""}>
          <span class="row-main"><span class="row-title">${label}</span><span class="row-sub">${hint}</span></span></label>`).join("")}
      </div>
      <p id="push-status" class="muted">Έλεγχος…</p>
      <button type="button" id="push-btn" class="primary-btn" hidden></button>
      <button type="button" id="push-off" class="link-btn" hidden>Απενεργοποίηση όλων</button>
      <p class="note" id="ios-hint" hidden>Στο iPhone/iPad: πατήστε <b>Κοινή χρήση</b> → <b>Προσθήκη στην οθόνη Αφετηρίας</b>,
        ανοίξτε το argolikes.gr από το εικονίδιο και ενεργοποιήστε τις ειδοποιήσεις από εκεί.</p>
      <p class="note">Δεν ζητάμε όνομα, email ή τοποθεσία. Κρατάμε μόνο τη διεύθυνση ειδοποίησης που δίνει ο browser σας
        και τα θέματα που επιλέξατε, και τα διαγράφουμε μόλις τις απενεργοποιήσετε.</p>
    </div>
    <script>
    (function(){
      var KEY=${JSON.stringify(vapidKey)}, st=document.getElementById("push-status"), btn=document.getElementById("push-btn"),
          off=document.getElementById("push-off"), boxes=[].slice.call(document.querySelectorAll('input[name="topic"]'));
      function b64(s){s=s.replace(/-/g,"+").replace(/_/g,"/");var r=atob(s+"===".slice((s.length+3)%4)),a=new Uint8Array(r.length);for(var i=0;i<r.length;i++)a[i]=r.charCodeAt(i);return a}
      function chosen(){return boxes.filter(function(b){return b.checked}).map(function(b){return b.value})}
      function saved(){try{return JSON.parse(localStorage.getItem("pushTopics")||"null")}catch(e){return null}}
      function save(t){try{localStorage.setItem("pushTopics",JSON.stringify(t))}catch(e){}}
      var ios=/iP(hone|ad|od)/.test(navigator.userAgent), standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone;
      if(!("serviceWorker" in navigator)||!("PushManager" in window)||!KEY){
        st.textContent=KEY?"Αυτός ο browser δεν υποστηρίζει ειδοποιήσεις.":"Οι ειδοποιήσεις δεν έχουν ενεργοποιηθεί ακόμη στο site.";
        if(ios&&!standalone)document.getElementById("ios-hint").hidden=false;return}
      function post(u,sub,t){return fetch(u,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({endpoint:sub.endpoint,topics:t})})}
      navigator.serviceWorker.register("/sw.js").then(function(reg){return reg.pushManager.getSubscription().then(function(sub){
        var t=saved(); if(sub&&t)boxes.forEach(function(b){b.checked=t.indexOf(b.value)>=0}); render(reg,sub)})});
      function render(reg,sub){
        btn.hidden=false; off.hidden=!sub;
        if(Notification.permission==="denied"){st.textContent="Οι ειδοποιήσεις είναι μπλοκαρισμένες στις ρυθμίσεις του browser.";btn.hidden=true;return}
        st.textContent=sub?"Οι ειδοποιήσεις είναι ενεργές σε αυτή τη συσκευή.":"Οι ειδοποιήσεις είναι ανενεργές.";
        btn.textContent=sub?"Αποθήκευση επιλογών":"Ενεργοποίηση ειδοποιήσεων";
        btn.onclick=function(){var t=chosen(); if(!t.length){st.textContent="Επιλέξτε τουλάχιστον ένα θέμα.";return} btn.disabled=true;
          function fresh(){return reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(KEY)})}
          function send(s){return post("/api/push/subscribe",s,t).then(function(r){
            if(r.ok){save(t);return s}
            return r.json().catch(function(){return {}}).then(function(j){var e=new Error("server "+r.status+(j.error?" "+j.error:"")+(j.host?" "+j.host:""));e.server=true;throw e})})}
          // A subscription left over from an older version can be stale: on failure, renew it once and try again.
          var p=(sub?send(sub).catch(function(e){return sub.unsubscribe().catch(function(){}).then(fresh).then(send)}):fresh().then(send));
          p.then(function(s){btn.disabled=false;render(reg,s);st.textContent="Αποθηκεύτηκε. Θα λαμβάνετε: "+t.length+(t.length===1?" θέμα.":" θέματα.")})
           .catch(function(e){btn.disabled=false;st.textContent="Δεν ήταν δυνατή η αλλαγή ("+((e&&(e.message||e.name))||"άγνωστο σφάλμα")+"). Δοκιμάστε ξανά."})};
        off.onclick=function(){off.disabled=true;
          sub.unsubscribe().then(function(){return post("/api/push/unsubscribe",sub)}).then(function(){off.disabled=false;render(reg,null)})
            .catch(function(){off.disabled=false;st.textContent="Δεν ήταν δυνατή η αλλαγή. Δοκιμάστε ξανά."})};
      }
    })();
    </script>`;
  return layout({ title: "Ειδοποιήσεις", heading: "Ειδοποιήσεις", sub: "Εσείς διαλέγετε τι", body, path: "/eidopoiiseis",
    description: "Ειδοποιήσεις argolikes.gr για έκτακτα, καιρό, διακοπές, εκδηλώσεις και ειδήσεις της Αργολίδας." });
}

async function api(request, env, path) {
  const json = (data, status = 200) => new Response(JSON.stringify(data),
    { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...SECURITY_HEADERS } });
  // Relay for the ingest job: a few sites refuse GitHub's servers, so the job asks us to fetch them.
  // Only for the listed hosts and only with the shared secret (RELAY_TOKEN, set in Cloudflare and GitHub).
  if (path === "/api/relay") {
    const token = request.headers.get("X-Relay-Token");
    if (!env.RELAY_TOKEN || token !== env.RELAY_TOKEN) return new Response("forbidden", { status: 403 });
    let target;
    try { target = new URL(new URL(request.url).searchParams.get("url") || ""); } catch { return new Response("bad url", { status: 400 }); }
    if (target.protocol !== "https:" || !RELAY_HOSTS.includes(target.hostname)) return new Response("host not allowed", { status: 403 });
    const r = await fetch(target, { headers: { "User-Agent": "argolikes.gr news reader (+https://argolikes.gr)" },
      signal: AbortSignal.timeout(25000), cf: { cacheTtl: 300 } });
    return new Response(r.body, { status: r.status, headers: { "Content-Type": r.headers.get("Content-Type") || "text/plain" } });
  }
  if (path === "/api/alert/latest") {
    const since = new Date(Date.now() - 24 * 3600e3).toISOString().replace(/\.\d+Z$/, "Z");
    const { results } = await env.DB.prepare(`SELECT * FROM articles WHERE status = 'published' AND category = ?
                                              AND published_at >= ? ORDER BY published_at DESC LIMIT 1`).bind(ALERT, since).all();
    const a = results[0];
    return json(a ? { title: `Έκτακτο: ${a.title}`, body: abstract(a.summary), url: storyHref(a) }
                  : { title: "argolikes.gr", body: "Νέα ενημέρωση για την Αργολίδα", url: "/" });
  }
  if (request.method !== "POST") return json({ error: "method" }, 405);
  if (path === "/api/click") {  // link-click counter (daily totals only), see the script in layout()
    const ua = request.headers.get("user-agent") || "";
    if (BOT_RE.test(ua) || request.headers.get("dnt") === "1" || request.headers.get("sec-gpc") === "1") return new Response(null, { status: 204 });
    const text = await request.text();
    let b = {};
    try { b = text.length <= 200 ? JSON.parse(text) : {}; } catch { /* ignore */ }
    const k = String(b.k || "");
    const ok = (b.t === "out" && /^[a-z0-9][a-z0-9.-]{0,59}$/i.test(k)) || (b.t === "biz" && /^\d{1,6}:(web|tel|map|offer)$/.test(k));
    if (!ok) return new Response(null, { status: 204 });
    const day = todayAthens();
    const known = await env.DB.prepare("SELECT 1 FROM page_stats WHERE day = ? AND kind = ? AND key = ?").bind(day, b.t, k).first();
    if (!known) {  // a day never holds more than 400 distinct click targets, so the table cannot be flooded with made-up keys
      const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM page_stats WHERE day = ? AND kind = ?").bind(day, b.t).first();
      if ((n?.n || 0) >= 400) return new Response(null, { status: 204 });
    }
    await env.DB.prepare("INSERT INTO page_stats (day, kind, key, views) VALUES (?, ?, ?, 1) ON CONFLICT (day, kind, key) DO UPDATE SET views = views + 1").bind(day, b.t, k).run();
    return new Response(null, { status: 204 });
  }
  if (path === "/api/push/latest") {  // the service worker asks which notification to show
    let endpoint = "";
    try { endpoint = String((await request.json()).endpoint || ""); } catch { /* bad body */ }
    const since = new Date(Date.now() - 6 * 3600e3).toISOString().replace(/\.\d+Z$/, "Z");
    const { results } = await env.DB.prepare(`SELECT m.* FROM push_msgs m WHERE m.created_at >= ?
        AND ',' || COALESCE((SELECT topics FROM push_topics WHERE endpoint = ?), 'ektakta') || ',' LIKE '%,' || m.topic || ',%'
        ORDER BY m.id DESC LIMIT 1`).bind(since, endpoint).all();
    const m = results[0];
    return json(m ? { title: m.title, body: m.body, url: m.url, tag: m.topic }
                  : { title: "argolikes.gr", body: "Νέα ενημέρωση για την Αργολίδα", url: "/", tag: "argolikes" });
  }
  if (path === "/api/push/subscribe" || path === "/api/push/unsubscribe") {
    let endpoint = "", topics = ["ektakta"];
    try {
      const b = await request.json();
      endpoint = String(b.endpoint || "");
      if (Array.isArray(b.topics)) topics = PUSH_TOPICS.map(([k]) => k).filter((k) => b.topics.includes(k));
    } catch { /* bad body */ }
    let host = "";
    try { const u = new URL(endpoint); if (u.protocol === "https:") host = u.hostname; } catch { /* bad url */ }
    if (!host || endpoint.length > 1000 || !PUSH_HOSTS.some((re) => re.test(host))) {
      console.log(`push: refused endpoint host ${host || "(none)"}`);
      return json({ error: "endpoint", host }, 400);
    }
    if (path.endsWith("/subscribe")) {
      if (!topics.length) return json({ error: "topics" }, 400);
      try {
        await env.DB.prepare("INSERT OR IGNORE INTO push_subs (endpoint, created_at) VALUES (?, ?)")
          .bind(endpoint, new Date().toISOString()).run();
        await env.DB.prepare("INSERT INTO push_topics (endpoint, topics) VALUES (?, ?) ON CONFLICT (endpoint) DO UPDATE SET topics = excluded.topics")
          .bind(endpoint, topics.join(",")).run();
      } catch (e) {
        console.log(`push subscribe failed: ${e}`);
        return json({ error: "db" }, 500);
      }
    } else {
      await env.DB.prepare("DELETE FROM push_subs WHERE endpoint = ?").bind(endpoint).run();
      await env.DB.prepare("DELETE FROM push_topics WHERE endpoint = ?").bind(endpoint).run();
    }
    return json({ ok: true });
  }
  return json({ error: "not found" }, 404);
}

// ---------- "Στείλτε μας είδηση" ----------
function tipPage(state = {}) {
  const v = (k) => esc(state[k] || "");
  const body = `
    ${state.error ? `<p class="banner error">${esc(state.error)}</p>` : ""}
    <form class="group form" method="post" action="/steile">
      <p class="prose">Είδατε κάτι που αφορά την Αργολίδα; Στείλτε μας το. Ελέγχουμε κάθε μήνυμα πριν δημοσιεύσουμε οτιδήποτε.
        Για επείγοντα καλέστε το <a href="tel:112">112</a>.</p>
      <label><span>Τι συνέβη; <span class="muted">(υποχρεωτικό)</span></span>
        <textarea name="message" required maxlength="3000" rows="6">${v("message")}</textarea></label>
      <label>Περιοχή <input name="area" maxlength="100" value="${v("area")}" placeholder="π.χ. Τολό"></label>
      <label><span>Σύνδεσμος <span class="muted">(αν υπάρχει)</span></span> <input name="link" type="url" maxlength="500" value="${v("link")}"></label>
      <label><span>Email ή τηλέφωνο για επικοινωνία <span class="muted">(προαιρετικό)</span></span>
        <input name="contact" maxlength="200" value="${v("contact")}"></label>
      <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <p class="note">Μην γράφετε ονόματα ή προσωπικά στοιχεία τρίτων. Τα στοιχεία επικοινωνίας σας τα βλέπουμε μόνο εμείς
        και δεν δημοσιεύονται. Για φωτογραφίες, γράψτε μας στο <a href="mailto:${esc(SITE.contactEmail)}">${esc(SITE.contactEmail)}</a>.</p>
      <button class="primary-btn" type="submit">Αποστολή</button>
    </form>`;
  return layout({ title: "Στείλτε μας είδηση", heading: "Στείλτε μας είδηση", sub: "Από τους αναγνώστες", body, path: "/steile" });
}

async function submitTip(request, env) {
  const f = await request.formData();
  const get = (k, max) => String(f.get(k) || "").trim().slice(0, max);
  const tip = { message: get("message", 3000), area: get("area", 100), link: get("link", 500), contact: get("contact", 200) };
  if (get("website", 100)) return thanksPage(); // bots fill the hidden field: pretend success
  if (tip.message.length < 10) return tipPage({ ...tip, error: "Γράψτε λίγα λόγια για το τι συνέβη." });
  // At most 5 tips per visitor per day (IP kept only as a hash).
  const ip = request.headers.get("cf-connecting-ip") || "";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${todayAthens()}|${ip}`));
  const ipHash = [...new Uint8Array(digest)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
  const { results } = await env.DB.prepare("SELECT COUNT(*) AS n FROM tips WHERE ip_hash = ?").bind(ipHash).all();
  if ((results[0]?.n || 0) >= 5) return tipPage({ ...tip, error: "Έχετε στείλει αρκετά μηνύματα σήμερα. Δοκιμάστε αύριο." });
  await env.DB.prepare("INSERT INTO tips (created_at, message, area, link, contact, ip_hash) VALUES (?,?,?,?,?,?)")
    .bind(new Date().toISOString(), tip.message, tip.area, tip.link, tip.contact, ipHash).run();
  await emailOwner(env, "Νέα είδηση από αναγνώστη", { Μήνυμα: tip.message, Περιοχή: tip.area, Σύνδεσμος: tip.link, Επικοινωνία: tip.contact });
  return thanksPage();
}

// Email to TIPS_EMAIL_TO for every reader form, through the TIPS_EMAIL binding (see ΟΔΗΓΙΕΣ.md).
// The message is already saved in D1, so a mail failure is only logged.
async function emailOwner(env, subject, fields) {
  if (!env.TIPS_EMAIL) return;
  const domain = new URL(SITE.url).hostname;
  try {
    await env.TIPS_EMAIL.send({ from: { email: `forma@${domain}`, name: "Φόρμα argolikes.gr" }, to: env.TIPS_EMAIL_TO, subject,
      text: [...Object.entries(fields).map(([k, v]) => `${k}: ${v || "-"}`), `Admin: ${SITE.url}/admin`].join("\n\n") });
  } catch (e) { console.error("form email failed", e); }
}

// ---------- Readers' posts: lost & found (/xamena), problems to report (/provlima) ----------
const POST_PAGES = {
  lost: { path: "/xamena", title: "Χαμένα & βρεθέντα", sub: "Κατοικίδια και αντικείμενα",
    intro: "Χάσατε ή βρήκατε κατοικίδιο ή αντικείμενο στην Αργολίδα; Δημοσιεύστε το εδώ, μετά από έλεγχο. Για ταυτότητες, κάρτες και διαβατήρια απευθυνθείτε στην αστυνομία." },
  issue: { path: "/provlima", title: "Αναφορά προβλήματος", sub: "Λακκούβες, φωτισμός, σκουπίδια",
    intro: "Δείτε κάτι που θέλει διόρθωση σε δρόμο, πλατεία ή γειτονιά; Γράψτε το εδώ: δημοσιεύεται μετά από έλεγχο, ώστε να το δει ο δήμος, και σημειώνουμε όταν λυθεί." },
};
const osmLink = (p) => p.lat != null ? `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=18/${p.lat}/${p.lon}` : "";

async function postsPage(db, kinds, sent = false, state = null) {
  const info = POST_PAGES[kinds[0]];
  const { results } = await db.prepare(`SELECT * FROM community_posts WHERE kind IN (${kinds.map(() => "?").join(",")})
    AND (status = 'published' OR (status = 'resolved' AND resolved_at >= ?)) ORDER BY status = 'resolved', created_at DESC LIMIT 60`)
    .bind(...kinds, new Date(Date.now() - 30 * 86400e3).toISOString()).all();
  const v = (k) => esc(state?.[k] ?? "");
  const row = (p) => `<div class="row"><span class="row-main">
    <span class="row-title">${p.status === "resolved" ? "✅ " : p.kind === "lost" ? "🔎 " : p.kind === "found" ? "📦 " : "🛠️ "}${esc(p.kind === "issue" ? p.title : `${POST_KINDS[p.kind]}: ${p.title}`)}</span>
    <span class="row-sub">${esc(p.details)}</span>
    <span class="row-sub">${esc([p.kind === "issue" ? p.category : null, p.area, MUN_BY_SLUG[p.municipality]?.name, shortDateTime(p.created_at)].filter(Boolean).join(" · "))}
      ${p.status === "resolved" ? ` · <b>${p.kind === "issue" ? "Λύθηκε" : "Βρέθηκε"}</b>` : ""}
      ${p.contact_public && p.status !== "resolved" ? ` · Επικοινωνία: ${/^[\d +]{8,}$/.test(p.contact_public) ? `<a href="tel:${esc(p.contact_public.replace(/\s/g, ""))}">${esc(p.contact_public)}</a>` : esc(p.contact_public)}` : ""}
      ${osmLink(p) ? ` · <a href="${osmLink(p)}" rel="noopener">📍 Χάρτης</a>` : ""}</span></span></div>`;
  const kindPick = kinds.length > 1 ? `<label>Τι έγινε; <select name="kind">${kinds.map((k) => `<option value="${k}"${state?.kind === k ? " selected" : ""}>${POST_KINDS[k]}</option>`).join("")}</select></label>
    <label>Είδος <select name="category"><option value="pet"${state?.category === "pet" ? " selected" : ""}>Κατοικίδιο</option><option value="item"${state?.category === "item" ? " selected" : ""}>Αντικείμενο</option></select></label>`
    : `<input type="hidden" name="kind" value="issue"><label>Κατηγορία <select name="category">${ISSUE_CATS.map((c) => `<option${state?.category === c ? " selected" : ""}>${esc(c)}</option>`).join("")}</select></label>`;
  const body = `
    ${sent ? `<p class="banner">Ευχαριστούμε! Θα εμφανιστεί εδώ μόλις το ελέγξουμε.</p>` : ""}
    <p class="prose">${info.intro}</p>
    ${results.length ? `<div class="group">${results.map(row).join("")}</div>` : `<p class="empty">Δεν υπάρχει τίποτα δημοσιευμένο αυτή τη στιγμή.</p>`}
    <h2 class="section-head" id="forma">Νέα αναφορά</h2>
    ${state?.error ? `<p class="banner error">${esc(state.error)}</p>` : ""}
    <form class="group form" method="post" action="${info.path}#forma">
      ${kindPick}
      <label><span>Τίτλος <span class="muted">(π.χ. ${kinds.length > 1 ? "Λευκή γάτα με κόκκινο κολάρο" : "Σβηστές λάμπες στην παραλία"})</span></span><input name="title" required maxlength="100" value="${v("title")}"></label>
      <label><span>Λεπτομέρειες</span><textarea name="details" required maxlength="1500" rows="4">${v("details")}</textarea></label>
      <label>Περιοχή / οδός <input name="area" maxlength="80" value="${v("area")}" placeholder="π.χ. Ναύπλιο, Πλατεία Συντάγματος"></label>
      <label>Δήμος <select name="municipality">${MUNICIPALITIES.map((m) => `<option value="${m.slug}"${state?.municipality === m.slug ? " selected" : ""}>${esc(m.name)}</option>`).join("")}</select></label>
      <input type="hidden" name="lat" id="p-lat" value="${v("lat")}"><input type="hidden" name="lon" id="p-lon" value="${v("lon")}">
      <button type="button" class="wb-locate" id="p-locate">📍 Βάλε το σημείο όπου βρίσκομαι</button>
      ${kinds.length > 1 ? `<label><span>Τηλέφωνο ή email που θα <b>δημοσιευτεί</b> <span class="muted">(για να σας βρουν)</span></span><input name="contact_public" maxlength="80" value="${v("contact_public")}"></label>` : ""}
      <label><span>Στοιχεία μόνο για εμάς <span class="muted">(προαιρετικό, δεν δημοσιεύονται)</span></span><input name="contact_private" maxlength="200" value="${v("contact_private")}"></label>
      <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <p class="note">Χωρίς ονόματα ή στοιχεία τρίτων. Για φωτογραφία στείλτε email στο <a href="mailto:${esc(SITE.contactEmail)}">${esc(SITE.contactEmail)}</a>.${kinds.length > 1 ? "" : " Για επικίνδυνα σημεία (πεσμένα καλώδια, σπασμένοι αγωγοί) καλέστε αμέσως 112 ή τον ΔΕΔΔΗΕ/ΔΕΥΑ."}</p>
      <button class="primary-btn" type="submit">Αποστολή</button>
    </form>
    <script>document.getElementById("p-locate").onclick=function(){var b=this;if(!navigator.geolocation)return;b.textContent="…";
      navigator.geolocation.getCurrentPosition(function(p){document.getElementById("p-lat").value=p.coords.latitude.toFixed(5);document.getElementById("p-lon").value=p.coords.longitude.toFixed(5);b.textContent="📍 Το σημείο μπήκε"},function(){b.textContent="Δεν βρέθηκε θέση"},{timeout:1e4})}</script>`;
  return layout({ title: info.title, heading: info.title, sub: info.sub, body, path: info.path,
    description: `${info.title} στην Αργολίδα: ${info.sub.toLowerCase()}.` });
}

async function submitPost(request, env, kinds) {
  const f = Object.fromEntries(await request.formData());
  const info = POST_PAGES[kinds[0]];
  if (String(f.website || "")) return Response.redirect(new URL(`${info.path}?neo=1`, request.url), 303);
  const { post, error } = cleanPost(f);
  if (error || !kinds.includes(post.kind)) return postsPage(env.DB, kinds, false, { ...f, error: error || "Άγνωστο είδος." });
  const ip = request.headers.get("cf-connecting-ip") || "";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${todayAthens()}|${ip}`));
  const ipHash = [...new Uint8Array(digest)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
  const { results } = await env.DB.prepare("SELECT COUNT(*) AS n FROM community_posts WHERE ip_hash = ?").bind(ipHash).all();
  if ((results[0]?.n || 0) >= 5) return postsPage(env.DB, kinds, false, { ...f, error: "Έχετε στείλει αρκετές αναφορές σήμερα. Δοκιμάστε αύριο." });
  await env.DB.prepare(`INSERT INTO community_posts (created_at, kind, category, title, details, area, municipality, lat, lon, contact_public, contact_private, ip_hash)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).bind(new Date().toISOString(), post.kind, post.category, post.title, post.details, post.area,
    post.municipality, post.lat, post.lon, post.contact_public, post.contact_private, ipHash).run();
  await emailOwner(env, `Για έλεγχο: ${info.title}`, { Τίτλος: post.title, Λεπτομέρειες: post.details, Περιοχή: post.area, Επικοινωνία: post.contact_private || post.contact_public });
  return Response.redirect(new URL(`${info.path}?neo=1`, request.url), 303);
}

// ---------- Elections (/ekloges): dates as announced, official tools; results are linked to the Interior Ministry ----------
async function electionsPage(db) {
  const today = todayAthens();
  const { results } = await db.prepare(`SELECT c.date, c.title, a.url, a.source_name FROM calendar_items c JOIN articles a ON a.id = c.article_id
    WHERE a.status = 'published' AND c.date >= ? AND (c.title LIKE '%κλογ%' OR c.title LIKE '%ΚΛΟΓ%') ORDER BY c.date LIMIT 5`).bind(today).all();
  const next = results[0];
  const days = next ? Math.round((Date.parse(`${next.date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400e3) : null;
  const tool = (icon, title, sub, href) => `<a class="row row-link" href="${href}" rel="noopener" target="_blank"><span class="row-icon">${icon}</span>
    <span class="row-main"><span class="row-title">${title}</span><span class="row-sub">${sub}</span></span><span class="chev">↗</span></a>`;
  const body = `
    ${next ? `<div class="count-hero glass"><span class="count-num">${days}</span><span class="count-txt"><small>${days === 1 ? "ημέρα" : "ημέρες"} μέχρι τις</small>
      <b>${esc(next.title)}</b><small>${esc(longDate(next.date))} · όπως ανακοινώθηκε (${esc(next.source_name)})</small></span></div>`
      : `<p class="banner">Δεν έχει ανακοινωθεί ακόμη ημερομηνία εκλογών. Μόλις ανακοινωθεί, θα εμφανιστεί εδώ και στο <a href="/imerologio">ημερολόγιο</a>.</p>`}
    ${results.length > 1 ? `<div class="group">${results.slice(1).map((r) => `<a class="row row-link" href="${esc(r.url)}" rel="noopener"><span class="row-main"><span class="row-title">${esc(r.title)}</span></span>
      <span class="badge-num plain">${esc(r.date.split("-").reverse().join("/"))}</span></a>`).join("")}</div>` : ""}
    <h2 class="section-head">Πριν ψηφίσετε</h2>
    <div class="group">
      ${tool("📍", "Μάθε πού ψηφίζεις", "Εκλογικό τμήμα, από το Υπουργείο Εσωτερικών", "https://www.ypes.gr/mathe-poy-psifizeis-forma/")}
      ${tool("✉️", "Επιστολική ψήφος", "Αιτήσεις και προθεσμίες, όταν προβλέπεται", "https://epistoliki.ypes.gov.gr/")}
    </div>
    <h2 class="section-head">Τη βραδιά των εκλογών</h2>
    <div class="group">${tool("📊", "Επίσημα αποτελέσματα", "Υπουργείο Εσωτερικών: επιλέξτε Περιφέρεια Πελοποννήσου → Αργολίδα και τον δήμο σας", "https://ekloges.ypes.gr/")}</div>
    <p class="note">Το argolikes.gr δεν δημοσιεύει δημοσκοπήσεις ούτε προτιμήσεις· δίνουμε μόνο ημερομηνίες και επίσημα εργαλεία.</p>`;
  return layout({ title: "Εκλογές", heading: "Εκλογές", sub: "Αργολίδα", body, path: "/ekloges", active: "home",
    description: "Εκλογές στην Αργολίδα: ημερομηνία, πού ψηφίζω, επιστολική ψήφος και επίσημα αποτελέσματα ανά δήμο." });
}

// ---------- Jobs (/douleies): paid ads from local businesses + public-sector posts from the news ----------
async function jobsPage(db) {
  const today = todayAthens();
  const since = new Date(Date.now() - 60 * 86400e3).toISOString();
  const [ads, posts] = await Promise.all([
    db.prepare("SELECT * FROM job_ads WHERE ends >= ? ORDER BY created_at DESC").bind(today).all(),
    db.prepare(`SELECT a.*, d.deadline FROM articles a LEFT JOIN deadlines d ON d.article_id = a.id WHERE a.status = 'published'
                AND a.category = 'Αιτήσεις & Προσλήψεις' AND a.published_at >= ? AND (d.deadline IS NULL OR d.deadline >= ?)
                ORDER BY a.published_at DESC LIMIT 40`).bind(since, today).all(),
  ]);
  const body = `
    <h2 class="section-head">Θέσεις σε επιχειρήσεις της Αργολίδας</h2>
    ${ads.results.length ? `<div class="group">${ads.results.map((j) => `<div class="row"><span class="row-main">
      <span class="row-kicker">${esc(j.employer)}${j.place ? ` · ${esc(j.place)}` : ""} · έως ${esc(j.ends.split("-").reverse().slice(0, 2).join("/"))}</span>
      <span class="row-title">${esc(j.title)}</span>${j.details ? `<span class="row-sub">${esc(j.details)}</span>` : ""}
      <span class="row-sub">Επικοινωνία: ${/^[\d +]{8,}$/.test(j.contact) ? `<a href="tel:${esc(j.contact.replace(/\s/g, ""))}">${esc(j.contact)}</a>`
        : /@/.test(j.contact) ? `<a href="mailto:${esc(j.contact)}">${esc(j.contact)}</a>` : esc(j.contact)}</span></span></div>`).join("")}</div>`
      : `<p class="empty">Δεν υπάρχουν αγγελίες αυτή τη στιγμή.</p>`}
    <a class="strip strip-green" href="/odigos/epikoinonia"><span class="strip-icon">＋</span>
      <span class="strip-text">Ψάχνετε προσωπικό;<small>Αγγελία επί πληρωμή εδώ — επικοινωνήστε μαζί μας</small></span><span class="chev">›</span></a>
    <h2 class="section-head">Δημόσιο, ΔΥΠΑ, ΑΣΕΠ, σχολεία</h2>
    ${posts.results.length ? `<div class="group">${posts.results.map((a) => jobRow(a, today)).join("")}</div>` : `<p class="empty">Καμία ανακοίνωση τις τελευταίες εβδομάδες.</p>`}
    <nav class="chips wrap">${CAT_LINKS["Αιτήσεις & Προσλήψεις"].map(([l, h]) => `<a class="chip" href="${h}" rel="noopener">${l} ↗</a>`).join("")}</nav>
    <p class="note">Τις αγγελίες επιχειρήσεων τις δίνουν οι ίδιοι οι εργοδότες· οι ανακοινώσεις του δημοσίου είναι δικές μας περιλήψεις με σύνδεσμο στην πηγή.</p>`;
  return layout({ title: "Θέσεις εργασίας", heading: "Θέσεις εργασίας", sub: "Αργολίδα", body, path: "/douleies", active: "home",
    description: "Θέσεις εργασίας στην Αργολίδα: αγγελίες τοπικών επιχειρήσεων, προσλήψεις δήμων, ΔΥΠΑ, ΑΣΕΠ και σχολείων." });
}

// A public job announcement: who is hiring as a picture, our title, and a countdown ring to the deadline.
function jobRow(a, today) {
  const who = `${a.source_name} ${a.title}`;
  const icon = /σχολ|εκπαιδ|ΑΣΕΠ.*εκπαιδ|πανεπιστ/i.test(who) ? "🎒" : /νοσοκ|υγεί|ΕΚΑΒ|κέντρο υγείας/i.test(who) ? "💊"
    : /δήμο|περιφέρ|ΔΕΥΑ/i.test(who) ? "🏛️" : "💼";
  const n = a.deadline ? Math.round((Date.parse(`${a.deadline}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400e3) : null;
  return `<a class="row row-link" href="${storyHref(a)}"${linkAttrs(a)}><span class="row-icon">${icon}</span>
    <span class="row-main"><span class="row-kicker">${esc(a.source_name)} · ${esc(timeAgo(a.published_at))}</span>
      <span class="row-title">${esc(a.title)}</span><span class="row-sub">${esc(abstract(a.summary))}</span></span>
    ${n != null ? `<span class="cd-ring${n <= 3 ? " soon" : ""}" style="--p:${Math.max(4, 100 - Math.min(n, 60) * 100 / 60)}"><b>${n}</b><small>${n === 1 ? "ημέρα" : "ημέρες"}</small></span>` : ""}</a>`;
}

// ---------- "Τι κάνουμε σήμερα" (/simera) ----------
async function todayPage(db) {
  const today = todayAthens();
  const [{ weather }, events, shows] = await Promise.all([
    loadCommon(db),
    db.prepare(`SELECT id, title, place FROM articles WHERE status = 'published' AND event_date = ? ORDER BY published_at DESC LIMIT 5`).bind(today).all(),
    db.prepare("SELECT title, time, venue FROM shows WHERE date = ? AND time >= ? ORDER BY time").bind(today, nowAthensIso().slice(11, 16)).all(),
  ]);
  const w = weather.find((x) => x.place === "Ναύπλιο") || weather[0];
  const wx = w ? { code: w.d?.precip >= 0.1 ? 61 : w.code, max: w.temp_max, pop: w.d?.pop_today || 0 } : null;
  const sea = weather.find((x) => x.d?.sea?.temp != null)?.d.sea.temp ?? null;
  const venues = Object.fromEntries(VENUES.map((v) => [v.key, v.name]));
  const cards = suggestions({ wx, month: Number(today.slice(5, 7)), events: events.results, free: freeEntry(today), sea,
    shows: shows.results.map((x) => ({ ...x, venue: venues[x.venue] || x.venue })) });
  const body = `
    ${w ? `<a class="wbar" href="/kairos"><span class="wb-main"><span class="wb-icon">${weatherOf(w.code, w.d?.is_day ?? 1, w.d?.precip || 0)[1]}</span>
      <span class="wb-temp">${r0(w.temp_c)}°</span><span class="wb-txt"><b>${esc(w.place)}</b><small>${r0(w.temp_min)}°/${r0(w.temp_max)}°${w.d?.pop_today != null ? ` · ☔${w.d.pop_today}%` : ""}</small></span></span><span class="chev">›</span></a>` : ""}
    <div class="idea-grid">${cards.map((c, i) => `<a class="idea${i === 0 ? " first" : ""}" href="${esc(c.href)}"><span class="idea-icon"><span class="strip-icon">${c.icon}</span></span>
      <b>${esc(c.title)}</b><small>${esc(c.sub)}</small></a>`).join("")}</div>
    <h2 class="section-head">Ζωντανές κάμερες</h2>${camsGroup()}
    <p class="note">Οι προτάσεις βγαίνουν από την πρόγνωση του καιρού και όσα ήδη υπάρχουν στο site για σήμερα.</p>`;
  return layout({ title: "Τι κάνουμε σήμερα", heading: "Τι κάνουμε σήμερα", sub: "Ιδέες για σήμερα στην Αργολίδα", body, path: "/simera", active: "home",
    description: "Ιδέες για σήμερα στην Αργολίδα ανάλογα με τον καιρό: εκδηλώσεις, σινεμά, μουσεία, παραλίες, βόλτες." });
}

function camsGroup(lang = "el") {
  return `<div class="cam-rail">${CAMS.map((c) => `<a class="cam-card" href="${safeUrl(c.url)}" rel="noopener" target="_blank">
    <span class="cam-ph"><span class="strip-icon">📹</span></span><b class="cam-live"><i></i>LIVE</b>
    <span class="cam-label">${esc(c.label)}<small>${esc(c.provider)}${lang === "en" ? " · opens the provider's page" : " · ανοίγει στη σελίδα του παρόχου"} ↗</small></span></a>`).join("")}</div>`;
}

// ---------- Search (/anazitisi): news, events, businesses, readers' posts ----------
async function searchPage(db, q) {
  q = q.trim().slice(0, 80);
  let body = `<form class="search-form" action="/anazitisi" role="search"><input type="search" name="q" value="${esc(q)}" placeholder="π.χ. φαρμακείο Ναύπλιο, συναυλία, λακκούβα" autofocus>
    <button class="primary-btn" type="submit">Αναζήτηση</button></form>`;
  if (q.length >= 2) {
    const since = new Date(Date.now() - 365 * 86400e3).toISOString();
    const [arts, biz, posts] = await Promise.all([
      db.prepare(`SELECT * FROM articles WHERE status = 'published' AND category NOT IN (?, ?) AND published_at >= ?
                  ORDER BY published_at DESC LIMIT 3000`).bind(OUTAGE, QUIET[0], since).all(),
      db.prepare("SELECT * FROM businesses WHERE approved = 1").all(),
      db.prepare("SELECT * FROM community_posts WHERE status = 'published'").all(),
    ]);
    const a = arts.results.filter((x) => matches(`${x.title} ${x.summary} ${x.place || ""}`, q)).slice(0, 30);
    const b = biz.results.filter((x) => matches(`${x.name} ${x.category} ${x.place || ""} ${x.description || ""}`, q)).slice(0, 15);
    const p = posts.results.filter((x) => matches(`${x.title} ${x.details} ${x.area || ""}`, q)).slice(0, 15);
    const pages = SEARCH_PAGES.filter(([words]) => matches(words, q) || foldText(words).split(" ").some((w) => foldText(q).split(/\s+/).includes(w)));
    body += [
      pages.length && `<div class="group">${pages.map(([, label, href]) => `<a class="row row-link" href="${href}"><span class="row-main"><span class="row-title">${label}</span></span><span class="chev">›</span></a>`).join("")}</div>`,
      b.length && `<h2 class="section-head">Επιχειρήσεις</h2><div class="group">${b.map((x) => `<a class="row row-link" href="/odigos#b${x.id}"><span class="row-main"><span class="row-title">${esc(x.name)}</span>
        <span class="row-sub">${esc([x.category, x.place].filter(Boolean).join(" · "))}</span></span><span class="chev">›</span></a>`).join("")}</div>`,
      p.length && `<h2 class="section-head">Χαμένα &amp; προβλήματα</h2><div class="group">${p.map((x) => `<a class="row row-link" href="${x.kind === "issue" ? "/provlima" : "/xamena"}"><span class="row-main">
        <span class="row-title">${esc(x.title)}</span><span class="row-sub">${esc(snippet(x.details, q, 120))}</span></span><span class="chev">›</span></a>`).join("")}</div>`,
      a.length && `<h2 class="section-head">Ειδήσεις &amp; εκδηλώσεις</h2><div class="feed">${a.map(card).join("")}</div>`,
    ].filter(Boolean).join("") || `<p class="empty">Δεν βρέθηκε τίποτα για «${esc(q)}». Δοκιμάστε λιγότερες λέξεις.</p>`;
  }
  return layout({ title: q ? `Αναζήτηση: ${q}` : "Αναζήτηση", heading: "Αναζήτηση", sub: "Σε όλο το argolikes.gr", body, path: "/anazitisi", noindex: !!q });
}

// Site sections a search can point to directly (words that should find them, label, address).
const SEARCH_PAGES = [
  ["φαρμακειο φαρμακεια εφημερια εφημερευοντα", "💊 Εφημερεύοντα φαρμακεία", "/efimeries"],
  ["καιροσ θερμοκρασια βροχη πυρκαγια γυρη", "🌤️ Καιρός", "/kairos"],
  ["διακοπη ρευμα νερο ρευματοσ νερου", "🔌 Διακοπές νερού και ρεύματος", "/diakopes"],
  ["λεωφορειο κτελ δρομολογια πλοιο φεριμποτ", "🚌 Δρομολόγια", "/dromologia"],
  ["σινεμα ταινια ταινιεσ κινηματογραφοσ", "🎬 Σινεμά", "/sinema"],
  ["παραλια παραλιεσ θαλασσα κολυμπι", "🏖️ Παραλίες", "/paralies"],
  ["επιδομα επιδοματα πληρωμη συνταξεισ", "💶 Επιδόματα & πληρωμές", "/epidomata"],
  ["χαθηκε βρεθηκε σκυλοσ γατα χαμενο κλειδια", "🔎 Χαμένα & βρεθέντα", "/xamena"],
  ["λακκουβα φωτισμοσ σκουπιδια προβλημα δημοσ", "🛠️ Αναφορά προβλήματος", "/provlima"],
  ["γιορτη εορτολογιο αργια σχολεια ημερολογιο", "📅 Ημερολόγιο", "/imerologio"],
  ["επιχειρηση επιχειρησεισ οδηγοσ μαγαζι", "🏪 Οδηγός επιχειρήσεων", "/odigos"],
];

// ---------- "Στείλτε μας εκδήλωση" ----------
function eventFormPage(state = {}) {
  const v = (k) => esc(state[k] || "");
  const today = todayAthens();
  const body = `
    ${state.error ? `<p class="banner error">${esc(state.error)}</p>` : ""}
    <form class="group form" method="post" action="/steile-ekdilosi">
      <p class="prose">Σύλλογοι, δήμοι, μαγαζιά, διοργανωτές: στείλτε μας την εκδήλωσή σας και, αφού την ελέγξουμε,
        μπαίνει δωρεάν στο ημερολόγιο του argolikes.gr.</p>
      <label>Τίτλος<input name="title" required maxlength="120" value="${v("title")}" placeholder="π.χ. Χριστουγεννιάτικη αγορά στο Τολό"></label>
      <label>Ημερομηνία<input type="date" name="event_date" required min="${today}" max="${addDays(today, 365)}" value="${v("event_date")}"></label>
      <label>Ώρα <small>(προαιρετικά)</small><input name="event_time" maxlength="20" value="${v("event_time")}" placeholder="π.χ. 19:30"></label>
      <label>Τοποθεσία<input name="place" required maxlength="100" value="${v("place")}" placeholder="π.χ. Πλατεία Συντάγματος, Ναύπλιο"></label>
      <label>Δήμος<select name="municipality">${MUNICIPALITIES.map((m) => `<option value="${m.slug}"${state.municipality === m.slug ? " selected" : ""}>${esc(m.name)}</option>`).join("")}</select></label>
      <label>Περιγραφή<textarea name="details" required maxlength="1200" rows="5" placeholder="Τι, για ποιους, είσοδος, πρόγραμμα">${v("details")}</textarea></label>
      <label>Σύνδεσμος <small>(προαιρετικά)</small><input type="url" name="link" maxlength="500" value="${v("link")}" placeholder="https://"></label>
      <label>Τηλέφωνο ή email για επικοινωνία μαζί σας <small>(δεν δημοσιεύεται)</small><input name="contact" maxlength="200" value="${v("contact")}"></label>
      <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button class="primary-btn" type="submit">Αποστολή</button>
      <p class="note">Δημοσιεύουμε τίτλο, ημερομηνία, τοποθεσία, περιγραφή και σύνδεσμο. Τα στοιχεία επικοινωνίας τα βλέπει μόνο η ομάδα μας
        και διαγράφονται μετά από 12 μήνες. <a href="/oroi">Απόρρητο</a></p>
    </form>`;
  return layout({ title: "Στείλτε μας εκδήλωση", heading: "Στείλτε μας εκδήλωση", sub: "Δωρεάν στο ημερολόγιο", body, path: "/steile-ekdilosi",
    active: "events", description: "Στείλτε την εκδήλωσή σας στην Αργολίδα και δημοσιεύεται δωρεάν στο ημερολόγιο του argolikes.gr." });
}

async function submitEvent(request, env) {
  const f = await request.formData();
  const get = (k, max) => String(f.get(k) || "").trim().slice(0, max);
  const ev = { title: get("title", 120), event_date: get("event_date", 10), event_time: get("event_time", 20), place: get("place", 100),
    municipality: get("municipality", 40), details: get("details", 1200), link: get("link", 500), contact: get("contact", 200) };
  if (get("website", 100)) return thanksPage(); // bots fill the hidden field: pretend success
  const today = todayAthens();
  if (ev.title.length < 5 || ev.details.length < 20 || ev.place.length < 3) {
    return eventFormPage({ ...ev, error: "Συμπληρώστε τίτλο, τοποθεσία και λίγα λόγια περιγραφής." });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ev.event_date) || ev.event_date < today || ev.event_date > addDays(today, 365)) {
    return eventFormPage({ ...ev, error: "Διαλέξτε ημερομηνία από σήμερα και μετά." });
  }
  if (!MUN_BY_SLUG[ev.municipality]) ev.municipality = MUNICIPALITIES[0].slug;
  if (ev.link && !/^https?:\/\//i.test(ev.link)) ev.link = "";
  const ip = request.headers.get("cf-connecting-ip") || "";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${today}|${ip}`));
  const ipHash = [...new Uint8Array(digest)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
  const { results } = await env.DB.prepare("SELECT COUNT(*) AS n FROM event_submissions WHERE ip_hash = ?").bind(ipHash).all();
  if ((results[0]?.n || 0) >= 5) return eventFormPage({ ...ev, error: "Έχετε στείλει αρκετές εκδηλώσεις σήμερα. Δοκιμάστε αύριο." });
  await env.DB.prepare(`INSERT INTO event_submissions (created_at, title, event_date, event_time, place, municipality, details, link, contact, ip_hash)
                        VALUES (?,?,?,?,?,?,?,?,?,?)`)
    .bind(new Date().toISOString(), ev.title, ev.event_date, ev.event_time, ev.place, ev.municipality, ev.details, ev.link, ev.contact, ipHash).run();
  await emailOwner(env, "Νέα εκδήλωση για έλεγχο", { Τίτλος: ev.title, Πότε: `${ev.event_date} ${ev.event_time}`, Πού: ev.place, Λεπτομέρειες: ev.details, Σύνδεσμος: ev.link, Επικοινωνία: ev.contact });
  return thanksPage();
}

function thanksPage() {
  return layout({ title: "Ευχαριστούμε", heading: "Ευχαριστούμε!", sub: "Λάβαμε το μήνυμά σας",
    body: `<p class="empty">Θα το ελέγξουμε σύντομα. <a href="/">Αρχική ›</a></p>` });
}

// ---------- components ----------
function chips(active, munis = MUNICIPALITIES) {
  const items = [["all", "/efimeries", "Όλοι οι δήμοι"], ...munis.map((m) => [m.slug, `/efimeries?dimos=${m.slug}`, m.short])];
  return `<nav class="chips" aria-label="Δήμοι">${items.map(([key, href, label]) =>
    `<a href="${href}" class="chip"${key === active ? ' aria-current="page"' : ""}>${esc(label)}</a>`).join("")}</nav>`;
}

function pill(a) {
  const color = CAT_COLOR[a.category] || "gray";
  const slug = CAT_SLUG[a.category];
  const label = `${CAT_ICON[a.category] ? `${CAT_ICON[a.category]} ` : ""}${esc(a.category || "Νέα")}`;
  return slug ? `<a class="pill c-${color}" href="/kat/${slug}">${label}</a>` : `<span class="pill c-${color}">${label}</span>`;
}

function storyUrl(a) {
  return `/a/${encodeURIComponent(a.id)}`;
}

// Our own items (earthquakes, frost) have a page here; news goes straight to the original article.
const OWN_SOURCES = ["emsc", "open-meteo", "reader"];
// What Google may index: our own items and summaries of public-authority announcements.
// Summaries of other news sites stay out of search (their reporting, their ranking).
const OFFICIAL_RE = /^(Δήμος|Π\.Ε\.|ΔΕΥΑ|Δ\/νση|Επιμελητήριο|ΑΑΔΕ|ΟΠΕΚΑ)/;
function indexable(a) {
  return OWN_SOURCES.includes(a.source) || OFFICIAL_RE.test(a.source_name || "");
}
function jsonLd(data) {
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
}
const GR_LATIN = { α: "a", ά: "a", β: "v", γ: "g", δ: "d", ε: "e", έ: "e", ζ: "z", η: "i", ή: "i", θ: "th", ι: "i", ί: "i", ϊ: "i", ΐ: "i",
  κ: "k", λ: "l", μ: "m", ν: "n", ξ: "x", ο: "o", ό: "o", π: "p", ρ: "r", σ: "s", ς: "s", τ: "t", υ: "y", ύ: "y", ϋ: "y", ΰ: "y",
  φ: "f", χ: "ch", ψ: "ps", ω: "o", ώ: "o" };
function slugGr(name) {
  const t = name.toLowerCase().replace(/ο[υύ]/g, "ou")
    .replace(/([αεη])[υύ](?=[θκξπστφχψ]|$|\s)/g, (m, v) => ({ α: "af", ε: "ef", η: "if" })[v])
    .replace(/([αεη])[υύ]/g, (m, v) => ({ α: "av", ε: "ev", η: "iv" })[v])
    .replace(/[άέ]/g, (c) => ({ ά: "α", έ: "ε" })[c]);
  return [...t].map((c) => GR_LATIN[c] ?? c).join("").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function storyHref(a) {
  return OWN_SOURCES.includes(a.source) ? storyUrl(a) : safeUrl(a.url);
}
function linkAttrs(a) {
  return OWN_SOURCES.includes(a.source) ? "" : ' rel="noopener" target="_blank"';
}

// A short abstract (also for older, longer summaries): the first one or two sentences, max ~240 chars.
function abstract(text) {
  const t = String(text || "").trim();
  const parts = t.match(/[^.;!?]+[.;!?]+(\s|$)/g) || [t];
  let out = parts[0];
  if (parts[1] && (out + parts[1]).length <= 240) out += parts[1];
  return out.length > 260 ? `${out.slice(0, 250).replace(/\s+\S*$/, "")}…` : out.trim();
}

function meta(a) {
  return `<span class="meta">${a.place ? `${esc(a.place)} · ` : ""}${esc(timeAgo(a.published_at))}</span>`;
}

function sourceLine(a) {
  return `<div class="src">
    <span>${esc(a.source_name)}${a.source === "reader" ? "" : ` · <span class="ai">Περίληψη ΤΝ</span>`}</span>
    ${a.source === "reader" ? (a.url.startsWith(SITE.url) ? "" : `<a href="${safeUrl(a.url)}" rel="noopener nofollow" target="_blank">Σελίδα της εκδήλωσης ↗</a>`)
      : `<a href="${safeUrl(a.url)}" rel="noopener" target="_blank">Διαβάστε στην πηγή ↗</a>`}
  </div>`;
}

function leadCard(a) {
  const color = CAT_COLOR[a.category] || "gray";
  return `<article class="lead g-${color}" id="a-${esc(a.id.slice(0, 8))}">
    <div class="lead-top">${pill(a)}${meta(a)}</div>
    <h2><a class="story-link" href="${storyHref(a)}"${linkAttrs(a)}>${esc(a.title)}</a></h2>
    <p>${esc(abstract(a.summary))}</p>
    ${sourceLine(a)}
  </article>`;
}

function card(a) {
  return `<article class="card" id="a-${esc(a.id.slice(0, 8))}">
    <div class="card-top">${pill(a)}${meta(a)}</div>
    <h3><a class="story-link" href="${storyHref(a)}"${linkAttrs(a)}>${esc(a.title)}</a></h3>
    <p>${esc(abstract(a.summary))}</p>
    ${sourceLine(a)}
  </article>`;
}

const WEATHER = [ // WMO code -> [max code, label, emoji]
  [0, "Αίθριος", "☀️"], [2, "Λίγα σύννεφα", "🌤️"], [3, "Συννεφιά", "☁️"], [48, "Ομίχλη", "🌫️"],
  [57, "Ψιχάλες", "🌦️"], [67, "Βροχή", "🌧️"], [77, "Χιόνι", "🌨️"], [82, "Μπόρες", "🌦️"],
  [86, "Χιονόπτωση", "❄️"], [99, "Καταιγίδα", "⛈️"],
];
// [label, icon] for a WMO code. Rain measured right now wins over the model's code; clear nights get a moon.
function weatherOf(code, isDay = 1, precip = 0) {
  let c = code ?? 0;
  if (precip >= 0.1 && c < 51) c = 61;
  const [, label, icon] = WEATHER.find(([max]) => c <= max) || [0, "", ""];
  if (!isDay && c <= 2) return [c === 0 ? "Αίθριος" : label, c <= 1 ? "🌙" : "☁️"];
  return [label, icon];
}

// European AQI bands (Open-Meteo / CAMS).
function airLabel(a) {
  const v = a.aqi;
  return v <= 20 ? "Καλή" : v <= 40 ? "Ικανοποιητική" : v <= 60 ? "Μέτρια" : v <= 80 ? "Κακή" : "Πολύ κακή";
}

// High dust or poor air anywhere in Argolida -> one line on the front page.
function airStrip(weather) {
  const bad = weather.filter((w) => w.d?.air && (w.d.air.aqi > 60 || w.d.air.dust >= 100));
  if (!bad.length) {
    const pollen = [...new Set(weather.flatMap((w) => w.d?.air?.pollen || []))];
    return pollen.length ? `<a class="strip strip-sand" href="/kairos"><span class="strip-icon">🌼</span>
      <span class="strip-text">Υψηλή γύρη ${esc(pollen.join(", "))} σήμερα<small>Αλλεργικοί: λιγότερη ώρα έξω και κλειστά παράθυρα το μεσημέρι</small></span>
      <span class="chev">›</span></a>` : "";
  }
  const dust = bad.some((w) => w.d.air.dust >= 100);
  return `<a class="strip strip-sand" href="/kairos"><span class="strip-icon">🌫️</span>
    <span class="strip-text">${dust ? "Αυξημένη αφρικανική σκόνη" : "Κακή ποιότητα αέρα"} σήμερα<small>${esc(bad.map((w) => w.place).join(", "))} · ευπαθείς ομάδες: λιγότερη έκθεση έξω</small></span>
    <span class="chev">›</span></a>`;
}

// Civil Protection fire risk (category 1-5) for today/tomorrow: a front-page line from category 3.
const FIRE_LABELS = ["", "Χαμηλός", "Μέτριος", "Υψηλός", "Πολύ υψηλός", "Κατάσταση συναγερμού"];
function fireDay(day) {
  const t = todayAthens();
  return day === t ? "σήμερα" : day === addDays(t, 1) ? "αύριο" : day.split("-").reverse().slice(0, 2).join("/");
}
function fireStrip(fire) {
  const top = (fire || []).filter((f) => f.level >= 3).sort((a, b) => b.level - a.level)[0];
  if (!top) return "";
  return `<a class="strip strip-red" href="/kairos#fotia"><span class="strip-icon">🔥</span>
    <span class="strip-text">${FIRE_LABELS[top.level]} κίνδυνος πυρκαγιάς ${fireDay(top.day)}<small>Κατηγορία ${top.level}/5 · απαγορεύεται κάθε καύση · πυρκαγιά: 199</small></span>
    <span class="chev">›</span></a>`;
}
function fireSection(fire) {
  if (!fire?.length) return "";
  return `<h2 class="section-head" id="fotia">Κίνδυνος πυρκαγιάς</h2><div class="group">${fire.map((f) => `<a class="row row-link" href="${esc(f.image)}" rel="noopener">
    <span class="row-main"><span class="row-title">${fireDay(f.day)[0].toUpperCase() + fireDay(f.day).slice(1)}: ${FIRE_LABELS[f.level]}</span>
    <span class="row-sub">Κατηγορία ${f.level}/5 · χάρτης Πολιτικής Προστασίας</span></span><span class="badge-num plain">🔥 ${f.level}</span></a>`).join("")}</div>`;
}

// UV index bands (WHO).
const uvLabel = (u) => u < 3 ? "χαμηλός" : u < 6 ? "μέτριος" : u < 8 ? "υψηλός" : u < 11 ? "πολύ υψηλός" : "ακραίος";

const WIND_DIR = ["Β", "ΒΑ", "Α", "ΝΑ", "Ν", "ΝΔ", "Δ", "ΒΔ"];
const r0 = (n) => Math.round(n);


async function weatherPage(db, wanted, ownPage = false) {
  const { weather, fire } = await loadCommon(db);
  const chosen = weather.some((w) => w.place === wanted) ? wanted : weather[0]?.place;
  const towns = weather.map((w) => {
    const d = w.d || {};
    const [label, icon] = weatherOf(w.code, d.is_day ?? 1, d.precip || 0);
    const facts = [
      d.feels != null && ["Αίσθηση", `${r0(d.feels)}°`],
      d.wind_bft != null && ["Άνεμος", `${d.wind_bft} Bf ${WIND_DIR[Math.round((d.wind_dir || 0) / 45) % 8]}`],
      d.humidity != null && ["Υγρασία", `${d.humidity}%`],
      d.pop_today != null && ["Βροχή σήμερα", `${d.pop_today}%`],
      d.sunrise && ["Ανατολή / Δύση", `${d.sunrise} / ${d.sunset}`],
      d.sea?.temp != null && ["Θάλασσα", `${r0(d.sea.temp)}°${d.sea.wave != null ? ` · κύμα ${d.sea.wave.toFixed(1).replace(".", ",")} μ.` : ""}`],
      d.air?.aqi != null && ["Ποιότητα αέρα", `${airLabel(d.air)}${d.air.dust >= 50 ? " · σκόνη" : ""}`],
      d.uv_today != null && ["UV σήμερα", `${r0(d.uv_today)} · ${uvLabel(d.uv_today)}`],
      d.air?.pollen?.length && ["Γύρη", `Υψηλή: ${d.air.pollen.join(", ")}`],
    ].filter(Boolean);
    const seat = MUNICIPALITIES.some((m) => m.town === w.place);  // anchor once per municipality
    const days = d.days || [];
    const lo = Math.min(...days.map((x) => x.min)), hi = Math.max(...days.map((x) => x.max));
    const span = Math.max(1, hi - lo);
    const mins = (t) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : null);
    const nowM = mins(nowAthensIso().slice(11, 16)), rise = mins(d.sunrise), set = mins(d.sunset);
    const sunF = rise != null && set > rise ? Math.min(1, Math.max(0, (nowM - rise) / (set - rise))) : null;
    const tiles = [
      d.humidity != null && `<div class="wx2-tile"><small>Υγρασία</small><svg viewBox="0 0 86 86" width="78" height="78" aria-hidden="true"><circle cx="43" cy="43" r="34" fill="none" stroke="var(--fill)" stroke-width="9"/>
        <circle cx="43" cy="43" r="34" fill="none" stroke="var(--tint)" stroke-width="9" stroke-linecap="round" stroke-dasharray="${Math.round(2.136 * d.humidity)} 214" transform="rotate(-90 43 43)"/></svg><b class="wx2-ring">${d.humidity}%</b></div>`,
      d.wind_bft != null && `<div class="wx2-tile"><small>Άνεμος</small><b class="wx2-big">${d.wind_bft} Bf</b><span>${WIND_DIR[Math.round((d.wind_dir || 0) / 45) % 8]}${d.feels != null ? ` · αίσθηση ${r0(d.feels)}°` : ""}</span></div>`,
      d.sunrise && `<div class="wx2-tile"><small>Ανατολή · Δύση</small><b class="wx2-mid">${esc(d.sunrise)} · ${esc(d.sunset)}</b>
        <svg viewBox="0 0 140 40" width="100%" height="38" aria-hidden="true"><path d="M4 36 Q70 -14 136 36" fill="none" stroke="var(--sep)" stroke-width="2" stroke-dasharray="4 5"/>
        ${sunF != null && sunF > 0 && sunF < 1 ? `<circle cx="${(4 + 132 * sunF).toFixed(1)}" cy="${(36 - 50 * 2 * sunF * (1 - sunF) * 1).toFixed(1)}" r="6" fill="#FFB83D"/>` : ""}</svg></div>`,
      d.air?.aqi != null && `<div class="wx2-tile"><small>Αέρας${d.uv_today != null ? " · UV" : ""}</small><b class="wx2-mid">${esc(airLabel(d.air))}</b>
        <span>${esc([d.air.dust >= 50 && "σκόνη", d.uv_today != null && `UV ${r0(d.uv_today)} ${uvLabel(d.uv_today)}`].filter(Boolean).join(" · "))}</span></div>`,
      d.sea?.temp != null && `<div class="wx2-tile"><small>Θάλασσα</small><b class="wx2-big">${r0(d.sea.temp)}°</b><span>${d.sea.wave != null ? `κύμα ${d.sea.wave.toFixed(1).replace(".", ",")} μ.` : ""}</span></div>`,
      d.pop_today != null && `<div class="wx2-tile"><small>Βροχή σήμερα</small><b class="wx2-big">${d.pop_today}%</b><span>πιθανότητα</span></div>`,
      d.air?.pollen?.length && `<div class="wx2-tile"><small>Γύρη</small><b class="wx2-mid">Υψηλή</b><span>${esc(d.air.pollen.join(", "))}</span></div>`,
    ].filter(Boolean);
    return `<section class="wx wx2" data-place="${esc(w.place)}"${seat ? ` id="${esc(w.municipality)}"` : ""}${w.place === chosen ? "" : " hidden"}>
      <div class="wx2-hero">${wxIcon(w.code, d.is_day ?? 1, 150, d.precip || 0)}
        <p class="wx2-temp">${r0(w.temp_c)}°</p><p class="wx2-label">${esc(label)}</p>
        <p class="wx2-sub">${esc(w.place)} · Μέγ. ${r0(w.temp_max)}° · Ελάχ. ${r0(w.temp_min)}°</p></div>
      ${d.hours?.length ? `<div class="glass wx2-hours"><div class="wx2-cap"><span>Ανά ώρα</span><span>Σήμερα</span></div><div class="wx2-hrow">${d.hours.map((h, i) => `<span class="wx2-h${i === 0 ? " on" : ""}"><small>${i === 0 ? "Τώρα" : esc(h.t)}</small>
        ${wxIcon(h.code, h.day, 26)}<b>${r0(h.temp)}°</b>${h.pop >= 20 ? `<small class="pop">${h.pop}%</small>` : ""}</span>`).join("")}</div></div>` : ""}
      ${tiles.length ? `<div class="wx2-grid">${tiles.join("")}</div>` : ""}
      ${days.length ? `<div class="glass wx2-days">${days.map((x, i) => {
        const [y, m, dd] = x.date.split("-").map(Number);
        const name = i === 0 ? "Σήμερα" : i === 1 ? "Αύριο" : DAYS[new Date(Date.UTC(y, m - 1, dd)).getUTCDay()];
        return `<div class="wx2-d"><span class="wx2-dn">${name}</span>${wxIcon(x.code, 1, 26)}<span class="pop">${x.pop >= 20 ? `${x.pop}%` : ""}</span>
          <span class="muted">${r0(x.min)}°</span><span class="wx2-bar"><i style="left:${Math.round(((x.min - lo) / span) * 100)}%;right:${Math.round(((hi - x.max) / span) * 100)}%"></i></span><b>${r0(x.max)}°</b></div>`;
      }).join("")}</div>` : ""}
    </section>`;
  }).join("");
  const picker = weather.length ? `<label class="wx-pick">Περιοχή
      <select id="wx-place">${weather.map((w) => `<option${w.place === chosen ? " selected" : ""}>${esc(w.place)}</option>`).join("")}</select></label>
    <button type="button" class="wb-locate" id="wx-locate">📍 Η περιοχή μου</button>` : "";
  const body = `${WX_DEFS}${picker}${towns || `<p class="empty">Δεν υπάρχουν ακόμη στοιχεία καιρού.</p>`}${fireSection(fire)}
    <h2 class="section-head">Ζωντανές κάμερες</h2>${camsGroup()}
    <script>(function(){${WX_CLIENT}
      var sel=document.getElementById("wx-place");if(!sel)return;
      function show(p,save){var ok=false;document.querySelectorAll("section.wx").forEach(function(s){var on=s.dataset.place===p;s.hidden=!on;ok=ok||on});
        if(!ok)return;sel.value=p;history.replaceState(null,"","/kairos?p="+encodeURIComponent(p));if(save){try{localStorage.setItem("wxPlace",p)}catch(e){}}}
      sel.onchange=function(){show(sel.value,true)};
      document.getElementById("wx-locate").onclick=function(){wxLocate(function(p){show(p,false)})};
      // A town in the address (from the front page) wins; else the visitor's own choice or area.
      var hash={argous_mykinon:"Άργος","argous-mykinon":"Άργος",nafplieon:"Ναύπλιο",epidavrou:"Λυγουριό",ermionidas:"Κρανίδι"}[location.hash.slice(1)];
      if(hash)show(hash,false);else if(!new URLSearchParams(location.search).get("p")){var w=wxWanted();if(w)show(w,false)}})()</script>
    <p class="note">Πρόγνωση: <a href="https://open-meteo.com/" rel="noopener">Open-Meteo</a> (CC BY 4.0), ανανέωση κάθε 15 λεπτά.
      Για επίσημες προειδοποιήσεις δείτε την <a href="https://www.emy.gr/" rel="noopener">ΕΜΥ</a>.</p>`;
  const townLinks = `<h2 class="section-head">Καιρός ανά περιοχή</h2>
    <nav class="chips wrap" aria-label="Καιρός ανά περιοχή">${WEATHER_ORDER.map((p) => `<a class="chip" href="/kairos/${slugGr(p)}"${ownPage && p === chosen ? ' aria-current="page"' : ""}>${esc(p)}</a>`).join("")}</nav>`;
  return ownPage
    ? layout({ title: `Καιρός ${chosen}`, heading: `Καιρός ${chosen}`, sub: "Σήμερα και 7 ημέρες", body: body + townLinks, path: `/kairos/${slugGr(chosen)}`,
        active: "home", description: `Ο καιρός σήμερα στο ${chosen} Αργολίδας: θερμοκρασία, βροχή, άνεμος και πρόγνωση 7 ημερών.` })
    : layout({ title: "Καιρός", heading: "Καιρός", sub: "Αργολίδα", body: body + townLinks, path: "/kairos", active: "home",
        description: "Ο καιρός σήμερα σε όλη την Αργολίδα: Άργος, Ναύπλιο, Κρανίδι, Λυγουριό, Πόρτο Χέλι και άλλες περιοχές." });
}

// Client-side: the weather point the visitor wants. A place picked on /kairos wins; otherwise the point
// nearest to their saved position (only after they allowed location once); otherwise Άργος.
const WX_CLIENT = `var WXP=${JSON.stringify(WEATHER_POINTS)};
function wxNearest(lat,lon){var b=null,bd=1e9;WXP.forEach(function(p){var d=Math.pow(p[1]-lat,2)+Math.pow((p[2]-lon)*0.79,2);if(d<bd){bd=d;b=p[0]}});return b}
function wxWanted(){try{var m=localStorage.getItem("wxPlace");if(m)return m;var g=localStorage.getItem("wxGeo");if(g){g=g.split(",");return wxNearest(+g[0],+g[1])}}catch(e){}return null}
function wxLocate(cb){if(!navigator.geolocation)return;navigator.geolocation.getCurrentPosition(function(p){try{localStorage.setItem("wxGeo",p.coords.latitude.toFixed(3)+","+p.coords.longitude.toFixed(3));localStorage.removeItem("wxPlace")}catch(e){}cb(wxNearest(p.coords.latitude,p.coords.longitude))},function(){},{maximumAge:36e5,timeout:1e4})}`;

// Front page: one compact weather line for the four towns. Tap = weather page.
// Front page, mockup style: the weather as a big glass card (the visitor's own area swapped in by script).
function weatherHero(weather) {
  const seats = MUNICIPALITIES.map((m) => m.town);
  const first = weather.find((w) => seats.includes(w.place));
  if (!first) return "";
  const all = Object.fromEntries(weather.map((w) => {
    const d = w.d || {};
    const [label] = weatherOf(w.code, d.is_day ?? 1, d.precip || 0);
    return [w.place, { t: r0(w.temp_c), i: wxIcon(w.code, d.is_day ?? 1, 112, d.precip || 0), l: label,
      s: `${r0(w.temp_max)}° / ${r0(w.temp_min)}°${d.sea?.temp != null ? ` · θάλασσα ${r0(d.sea.temp)}°` : ""}`,
      h: (d.hours || []).slice(0, 5).map((h, i) => `<span class="wh-h${i ? "" : " on"}"><small>${i ? esc(h.t) : "Τώρα"}</small><b>${r0(h.temp)}°</b></span>`).join("") }];
  }));
  const m = all[first.place];
  const fx = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(first.code) ? "rain"
    : [71, 73, 75, 77, 85, 86].includes(first.code) ? "snow" : [0, 1].includes(first.code) ? "sun" : "cloud";
  const drops = fx === "rain" || fx === "snow" ? Array.from({ length: 14 }, (_, i) => `<i style="--x:${((i * 7.3 + 3) % 100).toFixed(1)}%;--d:${((i * 0.37) % 1.6).toFixed(2)}s;--s:${(0.9 + (i % 4) * 0.2).toFixed(1)}"></i>`).join("") : "";
  return `<a class="wx-hero glass" id="wxhero" href="/kairos" aria-label="Καιρός: περισσότερα">
    <span class="wh-fx fx-${fx}" aria-hidden="true"><svg class="wh-cl wh-cl1" viewBox="0 0 150 70"><path d="M30 60a22 22 0 0 1 4-43 30 30 0 0 1 56 6 18 18 0 0 1 30 14 12 12 0 0 1-6 23z"/></svg><svg class="wh-cl wh-cl2" viewBox="0 0 150 70"><path d="M30 60a22 22 0 0 1 4-43 30 30 0 0 1 56 6 18 18 0 0 1 30 14 12 12 0 0 1-6 23z"/></svg><span class="wh-rays"></span>${drops}</span>
    <span class="wh-top"><span class="wh-place">📍 <b>${esc(first.place)}</b></span><span class="chev">›</span></span>
    <span class="wh-main"><span class="wh-icon">${m.i}</span><span class="wh-txt"><b class="wh-temp">${m.t}°</b><span class="wh-label">${esc(m.l)}</span><small class="wh-sub">${esc(m.s)}</small></span></span>
    ${m.h ? `<span class="wh-hours">${m.h}</span>` : ""}
  </a>
  <script>(function(){${WX_CLIENT}
    var W=${JSON.stringify(all).replace(/</g, "\\u003c")},c=document.getElementById("wxhero");
    var tEl=c.querySelector(".wh-temp"),tEnd=parseInt(tEl.textContent,10);if(tEnd>0&&!matchMedia("(prefers-reduced-motion: reduce)").matches){var tN=0;tEl.textContent=tN+"°";var tI=setInterval(function(){tN++;tEl.textContent=tN+"°";if(tN>=tEnd)clearInterval(tI)},Math.max(30,700/Math.max(1,Math.abs(tEnd))))}
    function show(p){var w=W[p];if(!w)return;clearInterval(tI);c.querySelector(".wh-icon").innerHTML=w.i;c.querySelector(".wh-temp").textContent=w.t+"°";
      c.querySelector(".wh-place b").textContent=p;c.querySelector(".wh-label").textContent=w.l;c.querySelector(".wh-sub").textContent=w.s;
      var h=c.querySelector(".wh-hours");if(h)h.innerHTML=w.h;c.href="/kairos?p="+encodeURIComponent(p)}
    var p=wxWanted();if(p){show(p)}else if(navigator.permissions){navigator.permissions.query({name:"geolocation"}).then(function(s){
      if(s.state==="granted")wxLocate(show)}).catch(function(){})}})()</script>`;
}

// Front page: four glass cards (pharmacies, next bus, outages, nearest deadline), Smart Home style.
function dashCards(pharmacies, outages, deadlines, today) {
  const next = deadlines[0];
  const days = next ? Math.round((Date.parse(`${next.date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400e3) : null;
  return `<div class="dash">
    <a class="dash-card cb-green" href="/efimeries"><svg class="dc-ecg" viewBox="0 0 120 40" aria-hidden="true"><path d="M0 22h40l6-12 7 22 6-16 4 6h57"/></svg><span class="dash-top"><small>💊 Φαρμακεία</small><span class="dash-toggle${pharmacies.length ? " on" : ""}"></span></span>
      <span class="dash-cap">${pharmacies.length ? `<b class="dash-big">${pharmacies.length}</b><span class="dash-sub">εφημερεύουν σήμερα</span>` : `<b class="dash-line">Εφημερεύοντα</b><span class="dash-sub">δείτε τη λίστα</span>`}</span></a>
    <a class="dash-card cb-amber" href="/dromologia" id="dash-bus"><span class="dash-top"><small>🚌 ΚΤΕΛ</small></span>
      <span class="dash-cap"><b class="dash-big dash-mins">—</b><span class="dash-sub dash-bus-txt">Επόμενη αναχώρηση</span></span></a>
    <a class="dash-card cb-violet" href="/diakopes"><span class="dash-top"><small>⚡ Διακοπές</small></span>
      <span class="dash-cap"><b class="dash-big">${outages || "0"}</b><span class="dash-sub">${outages === 1 ? "νερού ή ρεύματος σήμερα" : outages ? "νερού ή ρεύματος σήμερα" : "καμία γνωστή σήμερα"}</span></span></a>
    <a class="dash-card cb-red" href="/epidomata"><span class="dc-liq" style="--fill:${next ? Math.max(18, 100 - Math.min(days, 30) * 2.7).toFixed(0) : 18}%" aria-hidden="true"><svg viewBox="0 0 400 20" preserveAspectRatio="none"><path d="M0 10q25-10 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0v10H0z"/></svg></span><span class="dash-top"><small class="amber">⏳ Προθεσμία</small></span>
      <span class="dash-cap">${next ? `<span class="dash-line">${esc(next.title)}</span><span class="dash-cd"><b class="amber">${days}</b> <span class="dash-sub">${days === 1 ? "ημέρα" : "ημέρες"} · ${esc(dm(next.date))}</span></span>`
        : `<span class="dash-sub">Καμία κοντινή προθεσμία</span>`}</span></a>
  </div>
  <script>(function(){try{var r=JSON.parse(localStorage.getItem("busRoute")||"null");if(!r||!r.apo)r={apo:"Ναύπλιο",pros:""};
    fetch("/api/next-bus?apo="+encodeURIComponent(r.apo)+"&pros="+encodeURIComponent(r.pros||"")).then(function(x){return x.json()}).then(function(d){
      var a=document.getElementById("dash-bus");a.href="/dromologia?apo="+encodeURIComponent(r.apo)+(r.pros?"&pros="+encodeURIComponent(r.pros):"");
      var t=a.querySelector(".dash-bus-txt"),m=a.querySelector(".dash-mins");
      if(!d.length){t.textContent="Κανένα άλλο σήμερα από "+r.apo;m.textContent="—";return}
      m.textContent=d[0].time;t.textContent=(d[0].minutes<100?"σε "+d[0].minutes+"′ · ":"")+d[0].origin+" → "+d[0].destination;
      var il=document.getElementById("bus-island");if(!il||d[0].minutes>90)return;il.href=a.href;
      il.querySelector("b").textContent=d[0].time+" · σε "+d[0].minutes+"′";il.querySelector("small").textContent=d[0].origin+" → "+d[0].destination;
      addEventListener("scroll",function(){var on=scrollY>a.getBoundingClientRect().height+a.offsetTop;if(on!==il.classList.contains("on")){il.classList.toggle("on",on);il.hidden=false}},{passive:true})})}catch(e){}})()</script>
  <a class="bus-island" id="bus-island" hidden><span class="bi-dot"></span><span class="bi-txt"><b></b><small></small></span></a>`;
}



function weatherBar(weather) {
  const seats = MUNICIPALITIES.map((m) => m.town);
  const [first, ...others] = weather.filter((w) => seats.includes(w.place));
  if (!first) return "";
  // Every point, for the script that swaps in the visitor's own area.
  const all = Object.fromEntries(weather.map((w) => {
    const d = w.d || {};
    const [label, icon] = weatherOf(w.code, d.is_day ?? 1, d.precip || 0);
    return [w.place, { t: r0(w.temp_c), i: icon, l: `${label}${d.pop_today != null ? ` · ☔${d.pop_today}%` : ""}` }];
  }));
  const main = all[first.place];
  return `<a class="wbar" id="wbar" href="/kairos" aria-label="Καιρός: περισσότερα">
    <span class="wb-main"><span class="wb-icon">${main.i}</span><span class="wb-temp">${main.t}°</span>
      <span class="wb-txt"><b>${esc(first.place)}</b><small>${esc(main.l)}</small></span></span>
    <span class="wb-others">${others.map((w) => `<span><small>${esc(w.place)}</small>${all[w.place].i} ${all[w.place].t}°</span>`).join("")}</span>
    <span class="chev">›</span>
  </a>
  <script>(function(){${WX_CLIENT}
    var W=${JSON.stringify(all).replace(/</g, "\\u003c")},bar=document.getElementById("wbar");
    function show(p){var w=W[p];if(!w)return;bar.querySelector(".wb-icon").textContent=w.i;bar.querySelector(".wb-temp").textContent=w.t+"°";
      bar.querySelector(".wb-txt b").textContent=p;bar.querySelector(".wb-txt small").textContent=w.l;bar.href="/kairos?p="+encodeURIComponent(p)}
    var p=wxWanted();if(p){show(p)}else if(navigator.permissions){navigator.permissions.query({name:"geolocation"}).then(function(s){
      if(s.state==="granted")wxLocate(show)}).catch(function(){})}})()</script>`;
}


function pharmacyStrip(pharmacies) {
  const areas = [...new Set(pharmacies.map((p) => p.area))].slice(0, 4).join(", ");
  return `<a class="strip strip-green" href="/efimeries"><span class="strip-icon">${ICON.cross}</span>
    <span class="strip-text">${pharmacies.length ? `<b>${pharmacies.length}</b> εφημερεύοντα φαρμακεία σήμερα<small>${esc(areas)}</small>`
      : "Εφημερεύοντα φαρμακεία"}</span><span class="chev">›</span></a>`;
}

function outageStrip(n) {
  if (!n) return "";
  return `<a class="strip" href="/diakopes"><span class="strip-icon">${ICON.bolt}</span>
    <span class="strip-text"><b>${n}</b> ${n === 1 ? "διακοπή νερού ή ρεύματος" : "διακοπές νερού ή ρεύματος"} σήμερα</span>
    <span class="chev">›</span></a>`;
}

function powerRow(o) {
  const mun = MUN_BY_SLUG[o.municipality];
  return `<div class="row"><span class="row-icon">⚡</span><span class="row-main">
    <span class="row-kicker">${esc(mun ? mun.short : o.muni_label)} · ${esc(o.starts_at)} – ${esc(o.ends_at.split(" ").pop())}</span>
    <span class="row-title">${esc(o.area)}</span>
    ${o.reason ? `<span class="row-sub">${esc(o.reason)}</span>` : ""}
    ${outageBar(o.starts_at, o.ends_at)}
  </span></div>`;
}

// Progress of a planned outage through its time window ("DD/MM/YYYY HH:MM", Athens time) as a glowing bar.
function outageBar(start, end) {
  const toMin = (t) => { const m = /(\d\d)\/(\d\d)\/(\d{4}) (\d\d):(\d\d)/.exec(t || ""); return m ? Date.UTC(+m[3], m[2] - 1, +m[1], +m[4], +m[5]) / 60000 : null; };
  const n = nowAthensIso(), now = Date.UTC(+n.slice(0, 4), n.slice(5, 7) - 1, +n.slice(8, 10), +n.slice(11, 13), +n.slice(14, 16)) / 60000;
  const s = toMin(start), e = toMin(end);
  if (s == null || e == null || e <= s) return "";
  const p = Math.max(0, Math.min(1, (now - s) / (e - s)));
  const hm = (m) => (m >= 60 ? `${Math.floor(m / 60)}ω ${Math.round(m % 60)}′` : `${Math.round(m)}′`);
  const label = now < s ? `Ξεκινά σε ${hm(s - now)}` : now > e ? "Ολοκληρώθηκε" : `Σε εξέλιξη · απομένουν ${hm(e - now)}`;
  return `<span class="pw-bar${now >= s && now <= e ? " live" : ""}"><span class="pw-track"><i style="width:${(p * 100).toFixed(1)}%"></i></span><small>${label}</small></span>`;
}

function noticeRow(a) {
  const water = /νερ|ύδρευ|υδροδ|ΔΕΥΑ|ΔΕΥΑ/i.test(`${a.title} ${a.source_name}`);
  return `<div class="row"><span class="row-icon">${water ? "💧" : "⚡"}</span><span class="row-main">
    <span class="row-kicker">${esc(a.place || MUN_BY_SLUG[a.municipality]?.short || "Αργολίδα")} · ${esc(timeAgo(a.published_at))}</span>
    <a class="row-title story-link" href="${storyHref(a)}"${linkAttrs(a)}>${esc(a.title)}</a>
    <span class="row-sub">${esc(abstract(a.summary))}</span>
    <span class="row-sub">${esc(a.source_name)} · <a href="${safeUrl(a.url)}" rel="noopener nofollow" target="_blank">Ανακοίνωση ↗</a></span>
  </span></div>`;
}

function alertBanner(alerts, compact = false) {
  if (!alerts.length) return "";
  return `<section class="alerts${compact ? " compact" : ""}" aria-label="Έκτακτα">${alerts.map((a) => `
    <a class="alert" href="${storyHref(a)}"${linkAttrs(a)}>
      <span class="alert-icon">!</span>
      <span class="alert-body"><span class="alert-kicker">Έκτακτο · ${esc(timeAgo(a.published_at))}</span>
      <span class="alert-title">${esc(a.title)}</span><span class="alert-sum">${esc(abstract(a.summary))}</span></span>
    </a>`).join("")}</section>`;
}

// Deaths and accidents: compact, collapsed list — people check it once in a while.
function quietSection(rows) {
  if (!rows.length) return "";
  return `<details class="quiet">
    <summary><span>Αστυνομικά &amp; Ατυχήματα</span><span class="muted">${rows.length} ›</span></summary>
    <div class="group">${rows.map((a) => `<div class="row quiet-row">
      <span class="row-main">
        <span class="row-kicker">${esc(a.category)}${a.place ? ` · ${esc(a.place)}` : ""} · ${esc(timeAgo(a.published_at))}</span>
        <a class="row-title story-link" href="${storyHref(a)}"${linkAttrs(a)}>${esc(a.title)}</a>
        <span class="row-sub">${esc(abstract(a.summary))}</span>
        <span class="row-sub">${esc(a.source_name)} · <a href="${safeUrl(a.url)}" rel="noopener nofollow" target="_blank">Πρωτότυπο ↗</a></span>
      </span></div>`).join("")}</div>
    <p class="note"><a href="/kat/astynomika-atyximata">Όλα τα αστυνομικά &amp; ατυχήματα ›</a></p>
  </details>`;
}

// Front page: the next two weeks as a small calendar. Days with events are marked; tapping a day shows
// its events underneath (the first day that has events is open). Works as plain links without script.
function eventsCalendar(events, today, shows = [], names = "") {
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i));
  const byVenue = Object.fromEntries(VENUES.map((v) => [v.key, v]));
  const showsOn = (d) => {  // one entry per title + venue, with all its times that day
    const groups = [];
    for (const r of shows.filter((x) => x.date === d)) {
      const g = groups.find((x) => x.title === r.title && x.venue === r.venue);
      g ? g.times.push(r.time) : groups.push({ ...r, times: [r.time] });
    }
    return groups;
  };
  const byDay = Object.fromEntries(days.map((d) => [d, { ev: events.filter((e) => e.event_date === d), sh: showsOn(d) }]));
  const count = (d) => byDay[d].ev.length + byDay[d].sh.length;
  const first = days.find(count) || today;
  const short = ["Κ", "Δ", "Τ", "Τ", "Π", "Π", "Σ"];
  const label = (d) => (d === today ? "Σήμερα" : d === addDays(today, 1) ? "Αύριο"
    : `${DAYS[new Date(d + "T12:00:00Z").getUTCDay()]} ${Number(d.slice(8))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`);
  const [y, m, dd] = today.split("-").map(Number);
  const head = `<div class="ev-head"><b>${DAYS[new Date(Date.UTC(y, m - 1, dd)).getUTCDay()]} ${dd} ${MONTHS[m - 1]}</b>
    <small>${names ? `Γιορτάζουν: ${esc(names)}` : "Καμία γνωστή γιορτή"}</small></div>`;
  const showRow = (g) => {
    const v = byVenue[g.venue] || { name: g.venue, town: "" };
    const [icon, kind] = SHOW_KINDS[g.kind] || SHOW_KINDS.other;
    return `<a class="ev-line" href="${showHref(g.venue, g.title)}">
      <span class="ev-icon" aria-hidden="true">${icon}</span><span class="ev-t">${esc(g.title)}</span>
      <span class="ev-w">${esc(g.times.join(", "))} · ${esc(v.name)}</span></a>`;
  };
  return `<h2 class="section-head"><a href="/imerologio">Ημερολόγιο ›</a></h2>
  <div class="ev-box">
  ${head}
  <div class="ev-cal" role="tablist" aria-label="Εκδηλώσεις, σινεμά και θέατρο των επόμενων δύο εβδομάδων">
    ${days.map((d) => {
      const n = count(d);
      const wd = new Date(d + "T12:00:00Z").getUTCDay();
      return `<button type="button" role="tab" class="ev-day${n ? " has" : ""}${wd === 0 || wd === 6 ? " we" : ""}${d === today ? " today" : ""}"
        data-day="${d}" aria-selected="${d === first}"${n ? "" : " disabled"} aria-label="${esc(label(d))}: ${n}">
        <small>${short[wd]}</small><b>${Number(d.slice(8))}</b>${byDay[d].ev.length ? `<i></i>` : "<i class=\"none\"></i>"}</button>`;
    }).join("")}
  </div>
  ${days.map((d) => {
    const { ev, sh } = byDay[d];
    if (!ev.length && !sh.length && d !== first) return "";
    return `<div class="ev-list" data-day="${d}"${d === first ? "" : " hidden"}>
    <p class="ev-list-h">${esc(label(d))}</p>
    ${!ev.length && !sh.length ? `<p class="row muted">Τίποτα προγραμματισμένο τις επόμενες δύο εβδομάδες.</p>` : ""}
    ${ev.map((e) => `<a class="ev-line" href="${storyHref(e)}"${linkAttrs(e)}>
      <span class="ev-icon" aria-hidden="true">${eventIcon(e)}</span><span class="ev-t">${e.featured ? `<span class="feat" title="Προβεβλημένη">★</span> ` : ""}${esc(e.title)}</span>
      <span class="ev-w">${esc(e.place || MUN_BY_SLUG[e.municipality]?.short || "Αργολίδα")}</span></a>`).join("")}
    ${sh.map(showRow).join("")}
  </div>`;
  }).join("")}
  <a class="ev-add" href="/steile-ekdilosi">＋ Στείλτε μας εκδήλωση</a>
  </div>
  <script>(function(){var c=document.querySelector(".ev-cal");c.addEventListener("click",function(ev){var b=ev.target.closest(".ev-day.has");if(!b)return;
    c.querySelectorAll(".ev-day").forEach(function(x){x.setAttribute("aria-selected",x===b)});
    document.querySelectorAll(".ev-list").forEach(function(l){l.hidden=l.dataset.day!==b.dataset.day})})})()</script>`;
}

// The duty day runs 08:00 → 08:00; the bar shows when the pharmacy is open in it and where "now" is.
function dutyBar(d, hhmm) {
  if (!d) return "";
  const pos = (t) => (((Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) - 480 + 1440) % 1440) / 1440) * 100;
  const end = d.h24 ? 100 : pos(d.to) || 100;
  const hm = (m) => (m >= 60 ? `${Math.floor(m / 60)}ω ${m % 60}′` : `${m}′`);
  const label = d.h24 ? "24ωρο" : d.open ? `Ανοιχτό · κλείνει σε ${hm(d.left)}` : `Κλειστό · ήταν ${d.from}–${d.to}`;
  return `<span class="duty${d.open ? " open" : ""}"><b class="duty-st">${label}</b>
    <span class="duty-track"><i style="left:${pos(d.from).toFixed(1)}%;width:${(end - pos(d.from)).toFixed(1)}%"></i><u style="left:${pos(hhmm).toFixed(1)}%"></u></span>
    <span class="duty-ticks"><span>08</span><span>14</span><span>20</span><span>02</span><span>08</span></span></span>`;
}

function pharmacyRow(p) {
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name}, ${p.address || p.area}`)}`;
  const hhmm = nowAthensIso().slice(11, 16);
  const d = p.later ? null : dutyHours(p.hours, hhmm);
  return `<div class="row">
    <span class="row-main">
      <span class="row-kicker">${esc(p.area)}${p.hours && !d ? ` · ${esc(p.hours)}` : ""}</span>
      <span class="row-title">${esc(p.name)}</span>
      ${p.address ? `<span class="row-sub">${esc(p.address)}</span>` : ""}
      ${dutyBar(d, hhmm)}
    </span>
    <span class="actions">
      <a class="icon-btn" href="${esc(maps)}" rel="noopener" target="_blank" aria-label="Χάρτης">${ICON.map}</a>
      <a class="icon-btn green hold-call" href="tel:${esc(p.phone)}" aria-label="Κλήση ${esc(fmtPhone(p.phone))} (κρατήστε πατημένο)">${ICON.phone}</a>
    </span>
  </div>`;
}

function healthRow(h) {
  return `<div class="row">
    <span class="row-main">
      <span class="row-title">${esc(h.name)}</span>
      <span class="row-sub">${esc(h.address)}${h.phone ? ` · ${esc(fmtPhone(h.phone))}` : ""}</span>
      ${h.note ? `<span class="row-note">${esc(h.note)}</span>` : ""}
    </span>
    ${h.phone ? `<span class="actions"><a class="icon-btn green" href="tel:${esc(h.phone)}" aria-label="Κλήση">${ICON.phone}</a></span>` : ""}
  </div>`;
}

const ICON = {
  home: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  news: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h13v14H6a2 2 0 0 1-2-2V5zm13 4h3v8a2 2 0 0 1-2 2h-1M7 9h7M7 13h7M7 16h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  cross: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  calendar: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  alert: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 2.8 19.5h18.4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 10v4.5M12 17v.3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  info: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 11v6M12 7.5v.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  phone: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" fill="currentColor"/></svg>`,
  bolt: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  map: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="9.5" r="2.5" fill="currentColor"/></svg>`,
};

const DEFAULT_DESC = "Ειδήσεις από όλη την Αργολίδα: Άργος, Ναύπλιο, Επίδαυρος, Ερμιονίδα. Εφημερεύοντα φαρμακεία, καιρός, εκδηλώσεις.";

// Everything that used to fill the footer: news sources, all pages, data sources, sister site, design credits.
function aboutPage() {
  const pages = [["/steile", "Στείλτε μας είδηση"], ["/steile-ekdilosi", "Στείλτε μας εκδήλωση"], ["/eidopoiiseis", "Ειδοποιήσεις"], ["/kat", "Αρχείο"],
    ["/evdomada", "Η εβδομάδα"], ["/anazitisi", "Αναζήτηση"], ["/douleies", "Θέσεις εργασίας"], ["/ekloges", "Εκλογές"], ["/simera", "Τι κάνουμε σήμερα"],
    ["/xamena", "Χαμένα &amp; βρεθέντα"], ["/provlima", "Αναφορά προβλήματος"], ["/xrisima", "Χρήσιμα"], ["/xartis", "Χάρτης"], ["/odigos", "Οδηγός"],
    ["/dimos", "Δήμοι"], ["/kairos", "Καιρός"], ["/oroi", "Όροι &amp; απόρρητο"]];
  const body = `
    <h2 class="section-head">Πηγές ειδήσεων</h2>
    <div class="group prose"><p>Ειδήσεις από ${SOURCES.map((s) => `<a href="${esc(s.url)}" rel="noopener">${esc(s.name)}</a>`).join(", ")} σε δικές μας περιλήψεις, με σύνδεσμο στο πρωτότυπο.</p>
      <p>Φαρμακεία: Φαρμακευτικός Σύλλογος Αργολίδας · Καιρός: Open-Meteo.</p></div>
    <h2 class="section-head">Όλες οι σελίδες</h2>
    <nav class="chips chips-wrap" aria-label="Σελίδες">${pages.map(([h, l]) => `<a class="chip" href="${h}">${l}</a>`).join("")}</nav>
    <h2 class="section-head">Από τους ίδιους</h2>
    <div class="group prose"><p><a href="https://asfales.gr" rel="noopener">asfales.gr</a> — ανακλήσεις τροφίμων και προϊόντων</p>
      <p>Σχεδιασμός &amp; κατασκευή: <a href="https://argolix.gr/?utm_source=argolikes&amp;utm_medium=about" rel="noopener">argolix.gr</a> — ιστοσελίδες για επιχειρήσεις της Αργολίδας</p></div>
    <h2 class="section-head">Αναφορές δημιουργών</h2>
    <div class="group prose"><p class="credits">Στοιχεία σχεδίασης από το Figma Community: <a href="https://www.figma.com/community/file/1354359385796677513" rel="noopener">Smart Home App Design</a> και <a href="https://www.figma.com/community/file/1102953368834419129" rel="noopener">Movie Ticket Booking App Design</a> (Sourasith), <a href="https://www.figma.com/community/file/1100826294536456295" rel="noopener">Weather App UI Design</a> (Aksonvady), <a href="https://www.figma.com/community/file/1160051068328867627" rel="noopener">Traveling Mobile app</a> (Pickolab Studio) · άδεια <a href="https://creativecommons.org/licenses/by/4.0/deed.el" rel="noopener license">CC BY 4.0</a>, με αλλαγές.</p>
      <p>Φωτογραφίες τόπων και θηραμάτων: Wikimedia Commons (ο δημιουργός και η άδεια κάτω από κάθε φωτογραφία).</p></div>`;
  return layout({ title: "Πηγές & πληροφορίες", heading: "Πηγές & πληροφορίες", sub: "argolikes.gr", body, path: "/sxetika",
    description: "Από πού προέρχονται οι ειδήσεις και τα στοιχεία του argolikes.gr, όλες οι σελίδες και οι αναφορές δημιουργών." });
}

// Each part of the site has its colour block and its object in the full-bleed page hero.
const SECTIONS = [
  [/^\/(nea|kat|evdomada|anazitisi|a\/)/, "news", "📰"], [/^\/(ekdiloseis|imerologio)/, "events", "📅"], [/^\/sinema/, "events", "🎭"],
  [/^\/efimeries/, "pharm", "💊"], [/^\/ektakta/, "alert", "⚠️"], [/^\/diakopes/, "alert", "⚡"], [/^\/kairos/, "sky", "🌤️"],
  [/^\/dromologia/, "amber", "🚌"], [/^\/vouna/, "sky", "❄️"], [/^\/paralies/, "teal", "🏖️"], [/^\/ekdromes/, "teal", "🧭"],
  [/^\/ypaithros/, "green", "🌾"], [/^\/douleies/, "brown", "💼"], [/^\/epidomata/, "amber", "💶"], [/^\/xrisima/, "blue", "📋"],
  [/^\/odigos/, "orange", "🏪"], [/^\/dimos/, "blue", "🏛️"], [/^\/ekloges/, "violet", "📊"], [/^\/(xamena|provlima|steile)/, "orange", "📣"],
  [/^\/eidopoiiseis/, "orange", "🔔"], [/^\/simera/, "violet", "✨"], [/^\/en/, "blue", "🌐"],
  [/^\/xartis/, "teal", "🗺️"], [/^\/(oroi|sxetika)/, "blue", "ℹ️"],
];
const sectionOf = (path) => (SECTIONS.find(([re]) => re.test(path || "")) || [null, "blue", "✨"]).slice(1);

function layout({ title, heading = "", sub = "", body, active = null, description = DEFAULT_DESC, path = null, ogType = "website", head = "", noindex = false }) {
  const pageTitle = title ? `${title} — ${SITE.name}` : `${SITE.name} — Ειδήσεις Αργολίδας`;
  const canonical = path ? `${SITE.url}${path}` : null;
  const tabs = [["/", "Αρχική", "home", ICON.home], ["/nea", "Ειδήσεις", "news", ICON.news],
    ["/ekdiloseis", "Εκδηλώσεις", "events", ICON.calendar], ["/efimeries", "Εφημερίες", "duties", ICON.cross],
    ["/ektakta", "Έκτακτα", "alerts", ICON.alert]];
  const tabLinks = (cls) => tabs.map(([href, label, key, icon]) =>
    `<a href="${href}" class="${cls}"${key === active ? ' aria-current="page"' : ""}>${icon}<span>${label}</span></a>`).join("");
  return glassify(`<!DOCTYPE html>
<html lang="el">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#eef3fc">
<script>try{if(!sessionStorage.getItem("splash"))document.documentElement.classList.add("splash")}catch(e){}</script>
<script>try{if(localStorage.getItem("theme")!=="light"){document.documentElement.dataset.theme="dark";document.querySelector('meta[name=theme-color]').content="#14181e"}}catch(e){document.documentElement.dataset.theme="dark"}</script>
<title>${esc(pageTitle)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:title" content="${esc(title || pageTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="${esc(SITE.name)}">
<meta property="og:locale" content="el_GR">
<meta property="og:url" content="${esc(canonical || SITE.url)}">
<meta property="og:image" content="${SITE.url}/og-image.png">
<meta name="twitter:card" content="summary_large_image">
${canonical ? `<link rel="canonical" href="${esc(canonical)}">` : ""}
${noindex ? `<meta name="robots" content="noindex, follow">` : `<meta name="robots" content="max-image-preview:large">`}
<link rel="alternate" type="application/rss+xml" title="${esc(SITE.name)}" href="${SITE.url}/rss.xml">
${head}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="stylesheet" href="/styles.css?v=83">
<script defer src="/festive.js?v=3"></script>
${BEACON ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='${esc(JSON.stringify({ token: BEACON }))}'></script>` : ""}
</head>
<body class="amb hero-${sectionOf(path)[0]}">${GI_DEFS}
<div id="splash" class="splash-screen" aria-hidden="true" onclick="this.remove()">
  <img src="/favicon.svg" alt="" width="112" height="112">
  <span class="sp-wm">argolikes<span>.gr</span></span>
  <span class="sp-tag">Ό,τι συμβαίνει στην Αργολίδα</span>
  <span class="sp-sub">Ειδήσεις · Έκτακτα · Εφημερίες · Διακοπές · Εκδηλώσεις</span>
</div>
<script>(function(){var d=document.documentElement;if(!d.classList.contains("splash"))return;
  try{sessionStorage.setItem("splash","1")}catch(e){}
  var t=matchMedia("(prefers-reduced-motion: reduce)").matches?600:2200;  // ms on screen (tap closes it sooner)
  setTimeout(function(){d.classList.add("splash-out");setTimeout(function(){d.classList.remove("splash","splash-out");var s=document.getElementById("splash");if(s)s.remove()},400)},t);})();</script>
<header class="topbar">
  <div class="topbar-in">
    <a class="brand" href="/" aria-label="${esc(SITE.name)} — ειδήσεις και χρηστικά της Αργολίδας"><img src="/favicon.svg" alt="" width="42" height="42">
      <span class="brand-text"><span class="wm">argolikes<span>.gr</span></span><span class="tag">Ειδήσεις &amp; χρηστικά Αργολίδας</span></span></a>
    <div class="top-right">
      <nav class="toplinks">${tabLinks("toplink")}</nav>
      <a class="theme-btn" href="/eidopoiiseis" aria-label="Ειδοποιήσεις"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/></svg></a>
      <button class="theme-btn" type="button" aria-label="Αλλαγή φωτεινού / σκούρου θέματος" onclick="toggleTheme()">
        <svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>
        <svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
      </button>
      <a class="theme-btn lang-btn" href="/en" lang="en" aria-label="English">EN</a>
    </div>
  </div>
</header>
<script>/* hold to call: press and hold the call button ~0.8s; keyboard and screen readers still call at once */
(function(){var t;document.addEventListener("pointerdown",function(e){var a=e.target.closest&&e.target.closest(".hold-call");if(!a)return;
a.classList.remove("called");a.classList.add("holding");t=setTimeout(function(){a.classList.remove("holding");a.classList.add("called");location.href=a.href},800)});
["pointerup","pointercancel","pointerleave"].forEach(function(n){document.addEventListener(n,function(){clearTimeout(t);var h=document.querySelector(".hold-call.holding");if(h)h.classList.remove("holding")},true)});
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest(".hold-call");if(a&&e.detail>0){e.preventDefault();if(!a.classList.contains("called")){a.classList.add("hint");setTimeout(function(){a.classList.remove("hint")},1400)}}})})()</script>
<script>function toggleTheme(){var d=document.documentElement,dark=d.dataset.theme!=="dark";if(dark){d.dataset.theme="dark"}else{delete d.dataset.theme}document.querySelector('meta[name=theme-color]').content=dark?"#14181e":"#eef3fc";try{localStorage.setItem("theme",dark?"dark":"light")}catch(e){}}</script>
<main class="page hero-${sectionOf(path)[0]}">
  ${heading ? (() => { const [sec, obj] = sectionOf(path); return `<div class="hero hero-${sec}">
    <span class="hero-light" aria-hidden="true"></span><span class="hero-beam" aria-hidden="true"></span>
    <div class="hero-copy"><p class="hero-sub">${esc(sub)}</p><h1>${esc(heading)}</h1></div>
    <div class="hero-obj" aria-hidden="true" data-parallax=".18"><span class="hero-obj-in">${glassTile(obj) || ""}</span><span class="hero-shadow"></span></div>
  </div>`; })() : ""}
  ${body}
  <script>(function(){if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;var els=[].slice.call(document.querySelectorAll("[data-parallax]")),t=0;
    if(!els.length)return;function f(){t=0;var y=scrollY;els.forEach(function(e){e.style.transform="translate3d(0,"+(y*e.dataset.parallax).toFixed(1)+"px,0)"})}
    addEventListener("scroll",function(){if(!t)t=requestAnimationFrame(f)},{passive:true})})()</script>
  <footer class="foot">
    <p><a href="/sxetika">Πηγές, σύνδεσμοι &amp; πληροφορίες</a> · <a href="/oroi">Όροι &amp; απόρρητο</a> ·
      Κατασκευή: <a href="https://argolix.gr/?utm_source=argolikes&amp;utm_medium=footer" rel="noopener">argolix.gr</a></p>
  </footer>
</main>
<nav class="tabbar" aria-label="Κύρια πλοήγηση">${tabLinks("tab")}</nav>
<div class="a2hs" id="a2hs" hidden role="dialog" aria-label="Προσθήκη στην αρχική οθόνη">
  <img src="/icon-192.png" alt="" width="40" height="40">
  <span class="a2hs-t"><b>Βάλτε το argolikes.gr στην αρχική οθόνη</b><small id="a2hs-how">Ανοίγει σαν εφαρμογή και μπορεί να σας ειδοποιεί για έκτακτα.</small></span>
  <button type="button" class="a2hs-go" id="a2hs-go" hidden>Προσθήκη</button>
  <button type="button" class="a2hs-x" id="a2hs-x" aria-label="Κλείσιμο">✕</button>
</div>
<script>
(function(){try{
  var standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone, mobile=/Android|iPhone|iPad|iPod/.test(navigator.userAgent);
  if(standalone||!mobile||localStorage.getItem("a2hs")==="no")return;
  var v=+(localStorage.getItem("visits")||0)+1;localStorage.setItem("visits",v);if(v<2)return;  // from the second visit on
  var box=document.getElementById("a2hs"),go=document.getElementById("a2hs-go"),ev=null;
  function close(){box.hidden=true;localStorage.setItem("a2hs","no")}
  document.getElementById("a2hs-x").onclick=close;
  if(/iPhone|iPad|iPod/.test(navigator.userAgent)){document.getElementById("a2hs-how").textContent="Στο Safari πατήστε Κοινή χρήση ⬆️ και μετά «Προσθήκη στην οθόνη Αφετηρίας».";box.hidden=false}
  addEventListener("beforeinstallprompt",function(e){e.preventDefault();ev=e;go.hidden=false;box.hidden=false});
  go.onclick=function(){if(ev){ev.prompt();ev.userChoice.finally(close)}};
}catch(e){}})();
</script>
<script>
(function(){try{
  // Counts clicks on links that leave the site (by destination site) and on business links; no cookies, no personal data.
  function P(t,k){if(navigator.doNotTrack==="1")return;navigator.sendBeacon("/api/click",new Blob([JSON.stringify({t:t,k:k})],{type:"application/json"}))}
  document.addEventListener("toggle",function(e){var d=e.target;if(d.open&&d.getAttribute&&d.getAttribute("data-biz"))P("biz",d.getAttribute("data-biz"))},true);
  document.addEventListener("click",function(e){
    var a=e.target.closest&&e.target.closest("a[href]");if(!a)return;
    var b=a.getAttribute("data-biz");if(b)return P("biz",b);
    if(a.protocol==="tel:"||a.protocol==="mailto:")return P("out",a.protocol.slice(0,-1));
    if((a.protocol==="http:"||a.protocol==="https:")&&a.hostname!==location.hostname)P("out",a.hostname.replace(/^www\./,""));
  },true);
}catch(e){}})();
</script>
</body>
</html>`);
}

// ---------- helpers ----------
// Browser security headers for every page the Worker builds (static files get the same from public/_headers).
const SECURITY_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "permissions-policy": "geolocation=(self), camera=(), microphone=(), payment=()",
  "content-security-policy": "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
};

function html(body, status = 200) {
  return new Response(body, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=60", ...SECURITY_HEADERS },
  });
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// Commons photos through our own origin, cached at the edge for a month: Wikimedia throttles bursts of
// thumbnails from one visitor (half the hunting and excursion photos failed), and the edge asks it once.
function imgTarget(u) {
  try {
    const x = new URL(u);
    return x.protocol === "https:" && ["upload.wikimedia.org", "thumb.wikimedia.org"].includes(x.hostname)
      && x.pathname.startsWith("/wikipedia/commons/") ? x.href : null;
  } catch { return null; }
}
const photoSrc = (u) => imgTarget(u) ? `/img?u=${encodeURIComponent(imgTarget(u))}` : u;

async function imgProxy(url) {
  const target = imgTarget(url.searchParams.get("u") || "");
  if (!target) return new Response("Not allowed", { status: 400 });
  const cache = caches.default, key = new Request(url.toString());
  const hit = await cache.match(key);
  if (hit) return hit;
  const r = await fetch(target, { headers: { "User-Agent": "argolikes.gr/1.0 (https://argolikes.gr; info@argolikes.gr)" },
    cf: { cacheTtl: 2592000, cacheEverything: true } });
  const type = r.headers.get("content-type") || "";
  if (!r.ok || !type.startsWith("image/")) return new Response("Unavailable", { status: 502, headers: { "cache-control": "no-store" } });
  const out = new Response(r.body, { headers: { "content-type": type, "cache-control": "public, max-age=2592000, immutable",
    "x-content-type-options": "nosniff" } });
  await cache.put(key, out.clone());
  return out;
}

// hotlinked photos: retry once (Wikimedia throttles bursts of thumbnails), then remove so the icon behind shows
const IMG_RETRY = `onerror="if(!this.dataset.r){this.dataset.r=1;this.src+=(this.src.includes('?')?'&amp;':'?')+'r=1'}else{this.remove()}"`;
function safeUrl(u) {
  return /^https?:\/\//i.test(u || "") ? esc(u) : "#";
}

function longDate(iso) { // "Σάββατο 5 Δεκεμβρίου"
  const [y, m, d] = iso.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${DAYS[dow]} ${d} ${MONTHS[m - 1]}`;
}

function timeAgo(isoUtc, now = Date.now()) { // "πριν 25 λεπ." / "πριν 3 ώρ." / "χθες" / "3/12"
  const mins = Math.max(0, Math.round((now - Date.parse(isoUtc)) / 60000));
  if (mins < 60) return `πριν ${Math.max(1, mins)}′`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `πριν ${hours} ${hours === 1 ? "ώρα" : "ώρες"}`;
  if (hours < 48) return "χθες";
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "numeric", month: "numeric" })
    .formatToParts(new Date(isoUtc)).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}`;
}

function nowAthensIso(d = new Date()) { // "YYYY-MM-DDTHH:MM" in Athens time
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, year: "numeric", month: "2-digit",
    day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

function shortDateTime(isoUtc) { // "31/7/2026"
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "numeric", month: "numeric", year: "numeric" })
    .formatToParts(new Date(isoUtc)).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year}`;
}

function fmtPhone(p) {
  return /^\d{10}$/.test(p || "") ? `${p.slice(0, 5)} ${p.slice(5)}` : p;
}

export const _test = { longDate, timeAgo, esc, safeUrl, weatherOf, todayAthens, imgTarget, photoSrc };
