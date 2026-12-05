// Cloudflare Worker: renders the pages from D1. No dependencies.
import { MUNICIPALITIES, SITE, SOURCES } from "./config.js";
import { EMERGENCY, HEALTH } from "./health.js";
import { quoteOf } from "./quotes.js";

const TZ = "Europe/Athens";
const DAYS = ["Κυριακή", "Δευτέρα", "Τρίτη", "Τετάρτη", "Πέμπτη", "Παρασκευή", "Σάββατο"];
const MONTHS = ["Ιανουαρίου", "Φεβρουαρίου", "Μαρτίου", "Απριλίου", "Μαΐου", "Ιουνίου",
  "Ιουλίου", "Αυγούστου", "Σεπτεμβρίου", "Οκτωβρίου", "Νοεμβρίου", "Δεκεμβρίου"];
const MONTHS_SHORT = ["ΙΑΝ", "ΦΕΒ", "ΜΑΡ", "ΑΠΡ", "ΜΑΪ", "ΙΟΥΝ", "ΙΟΥΛ", "ΑΥΓ", "ΣΕΠ", "ΟΚΤ", "ΝΟΕ", "ΔΕΚ"];
const MUN_BY_SLUG = Object.fromEntries(MUNICIPALITIES.map((m) => [m.slug, m]));

// One colour per category (pill + card accent).
const CAT_COLOR = {
  "Κοινωνία": "blue", "Αυτοδιοίκηση": "indigo", "Πολιτική": "indigo", "Οικονομία": "teal",
  "Αγροτικά": "green", "Πολιτισμός": "purple", "Εκδηλώσεις": "pink", "Αθλητικά": "orange",
  "Υγεία": "teal", "Παιδεία": "blue", "Τουρισμός": "teal", "Περιβάλλον": "green",
  "Αστυνομικά": "gray", "Καιρός": "blue", "Ιστορία": "brown",
  "Έκτακτο": "red", "Διακοπές": "orange", "Ατυχήματα": "gray", "Πένθη": "gray",
};
const ALERT = "Έκτακτο";
const QUIET = ["Πένθη", "Ατυχήματα"]; // own low-key section, not in the main feed
const OUTAGE = "Διακοπές"; // own page (/diakopes), not in the main feed

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    try {
      if (path === "/") return html(await homePage(env.DB));
      if (path === "/efimeries") return html(await dutiesPage(env.DB, MUN_BY_SLUG[url.searchParams.get("dimos")] || null));
      if (path === "/diakopes") return html(await outagesPage(env.DB));
      if (path === "/oroi") return html(termsPage());
      return html(notFoundPage(), 404);
    } catch (e) {
      console.error(e);
      return html(layout({ title: "Σφάλμα", body: `<p class="empty">Προσωρινό σφάλμα. Δοκιμάστε ξανά σε λίγο.</p>` }), 500);
    }
  },
};

// ---------- data ----------
function todayAthens(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d); // YYYY-MM-DD
}

// Pharmacy duties run 08:00 -> 08:00, so before 08:00 show the previous day's duty.
function dutyDayAthens() {
  return todayAthens(new Date(Date.now() - 8 * 3600e3));
}

async function loadCommon(db) {
  const [pharmacies, weather] = await Promise.all([
    db.prepare("SELECT * FROM pharmacies WHERE date = ? ORDER BY municipality, area, name").bind(dutyDayAthens()).all(),
    db.prepare("SELECT * FROM weather").all(),
  ]);
  return { pharmacies: pharmacies.results, weather: weather.results };
}

// ---------- pages ----------
async function homePage(db) {
  const today = todayAthens();
  const quiet = QUIET.map(() => "?").join(",");
  const hidden = [...QUIET, OUTAGE];
  const hiddenMarks = hidden.map(() => "?").join(",");
  const nowLocal = nowAthensIso();
  const since = new Date(Date.now() - 24 * 3600e3).toISOString().replace(/\.\d+Z$/, "Z");
  const [articles, events, alerts, quietRows, nameday, outageCount, common] = await Promise.all([
    db.prepare(`SELECT * FROM articles WHERE status = 'published' AND category NOT IN (${hiddenMarks})
                ORDER BY published_at DESC LIMIT 40`).bind(...hidden).all(),
    db.prepare(`SELECT * FROM articles WHERE status = 'published' AND event_date >= ?
                ORDER BY event_date LIMIT 8`).bind(today).all(),
    db.prepare(`SELECT * FROM articles WHERE status = 'published' AND category = ? AND published_at >= ?
                ORDER BY published_at DESC LIMIT 3`).bind(ALERT, since).all(),
    db.prepare(`SELECT * FROM articles WHERE status = 'published' AND category IN (${quiet})
                ORDER BY published_at DESC LIMIT 12`).bind(...QUIET).all(),
    db.prepare("SELECT value FROM meta WHERE key = ?").bind(`nameday:${today}`).all(),
    db.prepare(`SELECT
        (SELECT COUNT(*) FROM power_outages WHERE end_iso >= ? AND substr(start_iso, 1, 10) <= ?) +
        (SELECT COUNT(*) FROM articles WHERE status = 'published' AND category = ? AND published_at >= ?) AS n`)
      .bind(nowLocal, today, OUTAGE, since).all(),
    loadCommon(db),
  ]);
  const alertIds = new Set(alerts.results.map((a) => a.id));
  const [lead, ...rest] = articles.results.filter((a) => !alertIds.has(a.id));

  const body = `
    ${alertBanner(alerts.results)}
    <section class="widgets" aria-label="Σήμερα">
      ${weatherWidget(common.weather)}
      ${calendarWidget(today, nameday.results[0]?.value)}
      ${dutyWidget(common.pharmacies)}
    </section>
    ${outageStrip(outageCount.results[0]?.n || 0)}
    ${lead ? leadCard(lead) : `<p class="empty">Δεν υπάρχουν ακόμη ειδήσεις. Η πρώτη ενημέρωση έρχεται σύντομα.</p>`}
    ${eventsRow(events.results)}
    ${rest.length ? `<h2 class="section-head">Τελευταία νέα</h2><div class="feed">${rest.map(card).join("")}</div>` : ""}
    ${quietSection(quietRows.results)}`;
  return layout({ heading: "Αργολίδα", sub: longDate(today), body, active: "news" });
}

async function dutiesPage(db, mun) {
  const today = todayAthens();
  const { pharmacies } = await loadCommon(db);
  const shown = mun ? [mun] : MUNICIPALITIES;
  const groups = shown.map((m) => {
    const rows = pharmacies.filter((p) => p.municipality === m.slug);
    return `<h2 class="section-head">${esc(m.name)}</h2>
      <div class="group">${rows.length ? rows.map(pharmacyRow).join("") :
        `<p class="row muted">Δεν υπάρχουν στοιχεία για σήμερα.</p>`}</div>`;
  }).join("");
  const health = mun ? HEALTH.filter((h) => h.municipality === mun.slug) : HEALTH;
  const body = `
    ${chips(mun?.slug ?? "all")}
    <p class="banner">Στοιχεία από τον <a href="https://fsargolidas.gr/efimeries-farmakeion/" rel="noopener">Φαρμακευτικό Σύλλογο Αργολίδας</a>.
      Επιβεβαιώστε τηλεφωνικά πριν μετακινηθείτε.</p>
    ${groups}
    ${health.length ? `<h2 class="section-head" id="nosokomeia">Νοσοκομεία &amp; Κέντρα Υγείας</h2>
    <div class="group">${health.map(healthRow).join("")}</div>` : ""}
    <h2 class="section-head">Τηλέφωνα ανάγκης</h2>
    <div class="group">${EMERGENCY.map((e) => `<a class="row row-link" href="tel:${e.phone}">
      <span class="row-main"><span class="row-title">${esc(e.label)}</span></span>
      <span class="badge-num">${e.phone}</span></a>`).join("")}</div>`;
  return layout({ title: "Εφημερίες", heading: "Εφημερίες", sub: longDate(today), body, active: "duties" });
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
    <p class="note">Από ΔΕΥΑ Ναυπλιέων, ΔΕΥΑ Ερμιονίδας, Δήμο Ερμιονίδας, τοπικά και πανελλαδικά ειδησεογραφικά sites (μέσω Google News). Η πηγή κάθε ανακοίνωσης αναφέρεται δίπλα της.</p>

    <h2 class="section-head">Ποιότητα νερού — τελευταίες αναλύσεις</h2>
    ${Object.keys(byProvider).length ? Object.entries(byProvider).map(([provider, rows]) => `
      <p class="sub-head">${esc(provider)}</p>
      <div class="group">${rows.map((t) => `<a class="row row-link" href="${safeUrl(t.url)}" rel="noopener" target="_blank">
        <span class="row-main"><span class="row-title">${esc(t.title)}</span>
        <span class="row-sub">${esc(shortDateTime(t.published_at))}</span></span><span class="chev">↗</span></a>`).join("")}</div>`).join("") :
      `<div class="group"><p class="row muted">Δεν έχουν βρεθεί ακόμη αναλύσεις.</p></div>`}
    <p class="note">Οι αναλύσεις είναι έγγραφα των ΔΕΥΑ. Για ερμηνεία των αποτελεσμάτων απευθυνθείτε στην ΔΕΥΑ της περιοχής σας.</p>`;
  return layout({ title: "Διακοπές", heading: "Νερό & Ρεύμα", sub: longDate(today), body, active: "outages" });
}

function termsPage() {
  const body = `
    <div class="group prose">
      <h3>Πώς γράφονται οι ειδήσεις</h3>
      <p>Παρακολουθούμε δημόσιες ειδήσεις τοπικών μέσων της Αργολίδας. Για κάθε είδηση γράφουμε
      <strong>δικό μας σύντομο τίτλο και περίληψη</strong>, με τη βοήθεια τεχνητής νοημοσύνης (Google Gemini),
      και παραπέμπουμε πάντα στο πρωτότυπο άρθρο με σύνδεσμο και το όνομα της πηγής. Δεν αναδημοσιεύουμε
      κείμενα ή φωτογραφίες άλλων μέσων. Κάθε περίληψη ελέγχεται αυτόματα ώστε να μην επαναλαμβάνει φράσεις της πηγής.</p>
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
      <a class="row row-link" href="https://www.eortologio.gr/" rel="noopener"><span class="row-main"><span class="row-title">Εορτολόγιο</span><span class="row-sub">eortologio.gr</span></span><span class="chev">›</span></a>
    </div>
    <div class="group prose">
      <h3>Διορθώσεις &amp; αφαίρεση</h3>
      <p>Αν είστε εκδότης ή αναφέρεστε σε κάποια είδηση και θέλετε διόρθωση ή αφαίρεση, γράψτε στο
      <a href="mailto:${esc(SITE.contactEmail)}">${esc(SITE.contactEmail)}</a>.</p>
      <h3>Απόρρητο</h3>
      <p>Δεν χρησιμοποιούμε cookies, διαφημιστικούς ή αναλυτικούς ιχνηλάτες, ούτε εξωτερικές γραμματοσειρές.
      Η φιλοξενία γίνεται στην Cloudflare.</p>
    </div>`;
  return layout({ title: "Πληροφορίες", heading: "Πληροφορίες", sub: "Πηγές, όροι & απόρρητο", body, active: "info" });
}

function notFoundPage() {
  return layout({ title: "Δεν βρέθηκε", heading: "Δεν βρέθηκε", body: `<p class="empty">Η σελίδα δεν υπάρχει. <a href="/">Αρχική ›</a></p>` });
}

// ---------- components ----------
function chips(active) {
  const items = [["all", "/efimeries", "Όλοι οι δήμοι"], ...MUNICIPALITIES.map((m) => [m.slug, `/efimeries?dimos=${m.slug}`, m.short])];
  return `<nav class="chips" aria-label="Δήμοι">${items.map(([key, href, label]) =>
    `<a href="${href}" class="chip"${key === active ? ' aria-current="page"' : ""}>${esc(label)}</a>`).join("")}</nav>`;
}

function pill(a) {
  const color = CAT_COLOR[a.category] || "gray";
  return `<span class="pill c-${color}">${esc(a.category || "Νέα")}</span>`;
}

function meta(a) {
  return `<span class="meta">${a.place ? `${esc(a.place)} · ` : ""}${esc(timeAgo(a.published_at))}</span>`;
}

function sourceLine(a) {
  return `<div class="src">
    <span>${esc(a.source_name)} · <span class="ai">Περίληψη ΤΝ</span></span>
    <a href="${safeUrl(a.url)}" rel="noopener nofollow" target="_blank">Πρωτότυπο ↗</a>
  </div>`;
}

function leadCard(a) {
  const color = CAT_COLOR[a.category] || "gray";
  return `<article class="lead g-${color}" id="a-${esc(a.id.slice(0, 8))}">
    <div class="lead-top">${pill(a)}${meta(a)}</div>
    <h2>${esc(a.title)}</h2>
    <p>${esc(a.summary)}</p>
    ${sourceLine(a)}
  </article>`;
}

function card(a) {
  return `<article class="card" id="a-${esc(a.id.slice(0, 8))}">
    <div class="card-top">${pill(a)}${meta(a)}</div>
    <h3>${esc(a.title)}</h3>
    <p>${esc(a.summary)}</p>
    ${sourceLine(a)}
  </article>`;
}

const WEATHER = [ // WMO code -> [max code, label, emoji]
  [0, "Αίθριος", "☀️"], [2, "Λίγα σύννεφα", "🌤️"], [3, "Συννεφιά", "☁️"], [48, "Ομίχλη", "🌫️"],
  [57, "Ψιχάλες", "🌦️"], [67, "Βροχή", "🌧️"], [77, "Χιόνι", "🌨️"], [82, "Μπόρες", "🌦️"],
  [86, "Χιονόπτωση", "❄️"], [99, "Καταιγίδα", "⛈️"],
];
function weatherOf(code) {
  return WEATHER.find(([max]) => code <= max) || [0, "", ""];
}

function weatherWidget(weather) {
  if (!weather.length) return "";
  const order = MUNICIPALITIES.map((m) => m.town);
  const [first, ...others] = [...weather].sort((a, b) => order.indexOf(a.place) - order.indexOf(b.place));
  const [, label, icon] = weatherOf(first.code);
  return `<div class="widget small w-weather">
    <p class="w-label">${esc(first.place)}</p>
    <div class="w-now"><span class="w-temp">${Math.round(first.temp_c)}°</span><span class="w-icon">${icon}</span></div>
    <p class="w-place">${esc(label)} · ${Math.round(first.temp_min)}°/${Math.round(first.temp_max)}°</p>
    <ul class="w-mini">${others.map((w) =>
      `<li><span>${esc(w.place)}</span><span>${weatherOf(w.code)[2]} ${Math.round(w.temp_c)}°</span></li>`).join("")}</ul>
  </div>`;
}

// Tear-off calendar: front = date + namedays, tap = saying of the day.
function calendarWidget(today, names) {
  const [y, m, d] = today.split("-").map(Number);
  const dow = DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const q = quoteOf(today);
  return `<button type="button" class="widget small w-cal" aria-pressed="false"
      onclick="this.classList.toggle('flipped');this.setAttribute('aria-pressed',this.classList.contains('flipped'))">
    <span class="cal-face front">
      <span class="cal-head">${MONTHS_SHORT[m - 1]} ${y}</span>
      <span class="cal-day">${d}</span>
      <span class="cal-dow">${dow}</span>
      <span class="cal-names">${names ? `<b>Γιορτάζουν:</b> ${esc(names)}` : "Καμία γνωστή γιορτή"}</span>
      <span class="cal-hint">Απόφθεγμα ημέρας ›</span>
    </span>
    <span class="cal-face back">
      <span class="cal-head">Το απόφθεγμα της ημέρας</span>
      <span class="q-t">«${esc(q.t)}»</span>
      <span class="q-m">${esc(q.m)}</span>
      <span class="q-a">— ${esc(q.a)}</span>
    </span>
  </button>`;
}

function dutyWidget(pharmacies) {
  const hospitals = HEALTH.filter((h) => h.phone);
  return `<div class="widget w-duty">
    <a class="w-duty-head" href="/efimeries"><span class="w-label">Εφημερίες σήμερα</span><span class="w-more">Όλες ›</span></a>
    <p class="w-big">${pharmacies.length}<span> φαρμακεία</span></p>
    <ul class="w-list">${pharmacies.slice(0, 3).map((p) =>
      `<li><span>${esc(p.area)}</span><a class="trunc" href="tel:${esc(p.phone)}">${esc(p.name)}</a></li>`).join("") ||
      `<li><span>Δεν υπάρχουν ακόμη στοιχεία</span></li>`}</ul>
    <p class="w-sub">Νοσοκομεία</p>
    <ul class="w-list">${hospitals.map((h) =>
      `<li><span>${esc(h.address.split(", ").pop())}</span><a href="tel:${esc(h.phone)}">${esc(fmtPhone(h.phone))}</a></li>`).join("")}</ul>
  </div>`;
}

function outageStrip(n) {
  if (!n) return "";
  return `<a class="strip" href="/diakopes"><span class="strip-icon">${ICON.bolt}</span>
    <span class="strip-text"><b>${n}</b> ${n === 1 ? "διακοπή νερού ή ρεύματος" : "διακοπές νερού ή ρεύματος"} σήμερα</span>
    <span class="chev">›</span></a>`;
}

function powerRow(o) {
  const mun = MUN_BY_SLUG[o.municipality];
  return `<div class="row"><span class="row-main">
    <span class="row-kicker">${esc(mun ? mun.short : o.muni_label)} · ${esc(o.starts_at)} – ${esc(o.ends_at.split(" ").pop())}</span>
    <span class="row-title">${esc(o.area)}</span>
    ${o.reason ? `<span class="row-sub">${esc(o.reason)}</span>` : ""}
  </span></div>`;
}

function noticeRow(a) {
  return `<div class="row"><span class="row-main">
    <span class="row-kicker">${esc(a.place || MUN_BY_SLUG[a.municipality]?.short || "Αργολίδα")} · ${esc(timeAgo(a.published_at))}</span>
    <span class="row-title">${esc(a.title)}</span>
    <span class="row-sub">${esc(a.summary)}</span>
    <span class="row-sub">${esc(a.source_name)} · <a href="${safeUrl(a.url)}" rel="noopener nofollow" target="_blank">Ανακοίνωση ↗</a></span>
  </span></div>`;
}

function alertBanner(alerts) {
  if (!alerts.length) return "";
  return `<section class="alerts" aria-label="Έκτακτα">${alerts.map((a) => `
    <a class="alert" href="${safeUrl(a.url)}" rel="noopener nofollow" target="_blank">
      <span class="alert-icon">!</span>
      <span class="alert-body"><span class="alert-kicker">Έκτακτο · ${esc(timeAgo(a.published_at))}</span>
      <span class="alert-title">${esc(a.title)}</span><span class="alert-sum">${esc(a.summary)}</span></span>
    </a>`).join("")}</section>`;
}

// Deaths and accidents: compact, collapsed list — people check it once in a while.
function quietSection(rows) {
  if (!rows.length) return "";
  return `<details class="quiet">
    <summary><span>Πένθη &amp; Ατυχήματα</span><span class="muted">${rows.length} ›</span></summary>
    <div class="group">${rows.map((a) => `<div class="row quiet-row">
      <span class="row-main">
        <span class="row-kicker">${esc(a.category)}${a.place ? ` · ${esc(a.place)}` : ""} · ${esc(timeAgo(a.published_at))}</span>
        <span class="row-title">${esc(a.title)}</span>
        <span class="row-sub">${esc(a.summary)}</span>
        <span class="row-sub">${esc(a.source_name)} · <a href="${safeUrl(a.url)}" rel="noopener nofollow" target="_blank">Πρωτότυπο ↗</a></span>
      </span></div>`).join("")}</div>
  </details>`;
}

function eventsRow(events) {
  if (!events.length) return "";
  return `<h2 class="section-head">Εκδηλώσεις</h2>
  <div class="events">${events.map((e) => {
    const [, m, d] = e.event_date.split("-").map(Number);
    return `<a class="event" href="#a-${esc(e.id.slice(0, 8))}">
      <span class="cal"><span class="cal-m">${MONTHS_SHORT[m - 1]}</span><span class="cal-d">${d}</span></span>
      <span class="event-t">${esc(e.title)}</span>
      ${e.place ? `<span class="meta">${esc(e.place)}</span>` : ""}
    </a>`;
  }).join("")}</div>`;
}

function pharmacyRow(p) {
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name}, ${p.address || p.area}`)}`;
  return `<div class="row">
    <span class="row-main">
      <span class="row-kicker">${esc(p.area)}${p.hours ? ` · ${esc(p.hours)}` : ""}</span>
      <span class="row-title">${esc(p.name)}</span>
      ${p.address ? `<span class="row-sub">${esc(p.address)}</span>` : ""}
    </span>
    <span class="actions">
      <a class="icon-btn" href="${esc(maps)}" rel="noopener" target="_blank" aria-label="Χάρτης">${ICON.map}</a>
      <a class="icon-btn green" href="tel:${esc(p.phone)}" aria-label="Κλήση ${esc(fmtPhone(p.phone))}">${ICON.phone}</a>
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
  news: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h13v14H6a2 2 0 0 1-2-2V5zm13 4h3v8a2 2 0 0 1-2 2h-1M7 9h7M7 13h7M7 16h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  cross: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  info: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 11v6M12 7.5v.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  phone: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" fill="currentColor"/></svg>`,
  bolt: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  map: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="9.5" r="2.5" fill="currentColor"/></svg>`,
};

function layout({ title, heading = "", sub = "", body, active = null }) {
  const pageTitle = title ? `${title} — ${SITE.name}` : `${SITE.name} — Ειδήσεις Αργολίδας`;
  const tabs = [["/", "Ειδήσεις", "news", ICON.news], ["/efimeries", "Εφημερίες", "duties", ICON.cross],
    ["/diakopes", "Διακοπές", "outages", ICON.bolt], ["/oroi", "Πληροφορίες", "info", ICON.info]];
  const tabLinks = (cls) => tabs.map(([href, label, key, icon]) =>
    `<a href="${href}" class="${cls}"${key === active ? ' aria-current="page"' : ""}>${icon}<span>${label}</span></a>`).join("");
  return `<!DOCTYPE html>
<html lang="el">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#f2f2f7" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#000000" media="(prefers-color-scheme: dark)">
<title>${esc(pageTitle)}</title>
<meta name="description" content="Ειδήσεις από όλη την Αργολίδα: Άργος, Ναύπλιο, Επίδαυρος, Ερμιονίδα. Εφημερεύοντα φαρμακεία, καιρός, εκδηλώσεις.">
<meta property="og:title" content="${esc(pageTitle)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${esc(SITE.url)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="stylesheet" href="/styles.css">
</head>
<body>
<header class="topbar">
  <div class="topbar-in">
    <a class="brand" href="/" aria-label="${esc(SITE.name)}"><img src="/favicon.svg" alt="" width="28" height="28"><span class="wm">argolikes<span>.gr</span></span></a>
    <nav class="toplinks">${tabLinks("toplink")}</nav>
  </div>
</header>
<main class="page">
  ${heading ? `<div class="hero"><p class="hero-sub">${esc(sub)}</p><h1>${esc(heading)}</h1></div>` : ""}
  ${body}
  <footer class="foot">
    <p>Ειδήσεις από ${SOURCES.map((s) => `<a href="${esc(s.url)}" rel="noopener">${esc(s.name)}</a>`).join(", ")} σε δικές μας περιλήψεις, με σύνδεσμο στο πρωτότυπο.</p>
    <p>Φαρμακεία: Φαρμακευτικός Σύλλογος Αργολίδας · Καιρός: Open-Meteo · <a href="/oroi">Όροι &amp; απόρρητο</a></p>
  </footer>
</main>
<nav class="tabbar" aria-label="Κύρια πλοήγηση">${tabLinks("tab")}</nav>
</body>
</html>`;
}

// ---------- helpers ----------
function html(body, status = 200) {
  return new Response(body, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=60" },
  });
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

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

export const _test = { longDate, timeAgo, esc, safeUrl, weatherOf, todayAthens };
