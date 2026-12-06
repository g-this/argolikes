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
  "Εγγραφές & Voucher": "purple",
};
// Category archive URLs: /kat/<slug>
const CAT_SLUG = {
  "Κοινωνία": "koinonia", "Αυτοδιοίκηση": "aftodioikisi", "Πολιτική": "politiki", "Οικονομία": "oikonomia",
  "Αγροτικά": "agrotika", "Πολιτισμός": "politismos", "Εκδηλώσεις": "ekdiloseis", "Αθλητικά": "athlitika",
  "Υγεία": "ygeia", "Παιδεία": "paideia", "Τουρισμός": "tourismos", "Περιβάλλον": "perivallon",
  "Αστυνομικά": "astynomika", "Καιρός": "kairos", "Ιστορία": "istoria", "Έκτακτο": "ektakto",
  "Διακοπές": "diakopes", "Ατυχήματα": "atyximata", "Πένθη": "penthi", "Εγγραφές & Voucher": "eggrafes-voucher",
};
const CAT_BY_SLUG = Object.fromEntries(Object.entries(CAT_SLUG).map(([c, s]) => [s, c]));
const PAGE_SIZE = 20;
// Push services browsers use; subscriptions to any other host are refused.
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/,
  /\.notify\.windows\.com$/, /^android\.googleapis\.com$/];
let BEACON = ""; // Cloudflare Web Analytics token (wrangler var CF_BEACON_TOKEN), set per request
const ALERT = "Έκτακτο";
const QUIET = ["Πένθη", "Ατυχήματα"]; // own low-key section, not in the main feed
const OUTAGE = "Διακοπές"; // own page (/diakopes), not in the main feed

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    BEACON = env.CF_BEACON_TOKEN || "";
    try {
      if (path.startsWith("/api/")) return await api(request, env, path);
      if (path === "/") return html(await homePage(env.DB));
      if (path.startsWith("/a/")) {
        const page = await articlePage(env.DB, decodeURIComponent(path.slice(3)));
        return page ? html(page) : html(notFoundPage(), 404);
      }
      if (path === "/kairos") return html(await weatherPage(env.DB));
      if (path === "/ekdiloseis") return html(await eventsPage(env.DB, MUN_BY_SLUG[url.searchParams.get("dimos")] || null));
      if (path === "/ektakta") return html(await alertsPage(env.DB));
      if (path.startsWith("/ics/")) return await eventIcs(env.DB, decodeURIComponent(path.slice(5)));
      if (path === "/kat") return html(categoriesPage());
      if (path === "/kat/ola" || path.startsWith("/kat/")) {
        const slug = path.slice(5);
        const cat = slug === "ola" ? null : CAT_BY_SLUG[slug];
        if (slug !== "ola" && !cat) return html(notFoundPage(), 404);
        return html(await categoryPage(env.DB, cat, slug, Math.max(1, parseInt(url.searchParams.get("p")) || 1)));
      }
      if (path === "/sitemap.xml") return await sitemap(env.DB);
      if (path === "/eidopoiiseis") return html(notifyPage(env.VAPID_PUBLIC_KEY || ""));
      if (path === "/steile") {
        if (request.method === "POST") return html(await submitTip(request, env));
        return html(tipPage());
      }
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
  const [pharmacies, weather, detail] = await Promise.all([
    db.prepare("SELECT * FROM pharmacies WHERE date = ? ORDER BY municipality, area, name").bind(dutyDayAthens()).all(),
    db.prepare("SELECT * FROM weather").all(),
    db.prepare("SELECT place, data FROM weather_detail").all(),
  ]);
  const details = Object.fromEntries(detail.results.map((r) => [r.place, safeJson(r.data)]));
  const order = MUNICIPALITIES.map((m) => m.town);
  const rows = weather.results.map((w) => ({ ...w, d: details[w.place] || null }))
    .sort((a, b) => order.indexOf(a.place) - order.indexOf(b.place));
  return { pharmacies: pharmacies.results, weather: rows };
}

function safeJson(s) {
  try { return JSON.parse(s); } catch { return null; }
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
    ${alerts.results.length ? `<h2 class="section-head"><a href="/ektakta">Έκτακτα ›</a></h2>` : ""}
    ${alertBanner(alerts.results, true)}
    <h2 class="section-head">Σήμερα</h2>
    <section class="widgets" aria-label="Σήμερα">
      ${weatherWidget(common.weather)}
      ${calendarWidget(today, nameday.results[0]?.value)}
    </section>
    ${pharmacyStrip(common.pharmacies)}
    ${outageStrip(outageCount.results[0]?.n || 0)}
    <h2 class="section-head">Κύριο θέμα</h2>
    ${lead ? leadCard(lead) : `<p class="empty">Δεν υπάρχουν ακόμη ειδήσεις. Η πρώτη ενημέρωση έρχεται σύντομα.</p>`}
    ${eventsRow(events.results)}
    ${rest.length ? `<h2 class="section-head">Τελευταία νέα</h2><div class="feed">${rest.map(card).join("")}</div>` : ""}
    ${catChips(null)}
    <a class="more-link" href="/kat/ola">Όλες οι ειδήσεις, με τις παλαιότερες ›</a>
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
  const body = `
    ${chips(mun?.slug ?? "all")}
    <p class="banner">Στοιχεία από τον <a href="https://fsargolidas.gr/efimeries-farmakeion/" rel="noopener">Φαρμακευτικό Σύλλογο Αργολίδας</a>.
      Επιβεβαιώστε τηλεφωνικά πριν μετακινηθείτε.</p>
    ${groups}
    <p class="note">Νοσοκομεία, κέντρα υγείας και τηλέφωνα ανάγκης: <a href="/ektakta#nosokomeia">Έκτακτα ›</a></p>`;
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
      <a class="row row-link" href="https://civilprotection.gov.gr/xartis" rel="noopener"><span class="row-main"><span class="row-title">Κίνδυνος πυρκαγιάς &amp; 112</span><span class="row-sub">Πολιτική Προστασία, μέσω ειδήσεων</span></span><span class="chev">›</span></a>
      <a class="row row-link" href="https://www.eortologio.gr/" rel="noopener"><span class="row-main"><span class="row-title">Εορτολόγιο</span><span class="row-sub">eortologio.gr</span></span><span class="chev">›</span></a>
    </div>
    <div class="group prose">
      <h3>Διορθώσεις &amp; αφαίρεση</h3>
      <p>Αν είστε εκδότης ή αναφέρεστε σε κάποια είδηση και θέλετε διόρθωση ή αφαίρεση, γράψτε στο
      <a href="mailto:${esc(SITE.contactEmail)}">${esc(SITE.contactEmail)}</a>.</p>
      <h3>Απόρρητο</h3>
      <p>Δεν χρησιμοποιούμε cookies ούτε διαφημιστικούς ιχνηλάτες. Μετράμε τις επισκέψεις ανώνυμα με το
      Cloudflare Web Analytics, που δεν χρησιμοποιεί cookies και δεν αναγνωρίζει επισκέπτες. Η επιλογή φωτεινού/σκούρου
      θέματος αποθηκεύεται μόνο στη συσκευή σας. Η φιλοξενία γίνεται στην Cloudflare.</p>
      <p><b>Ειδοποιήσεις:</b> αν τις ενεργοποιήσετε, κρατάμε μόνο τη διεύθυνση ειδοποίησης του browser σας, ώστε να σας
      στέλνουμε έκτακτα. Τη διαγράφουμε όταν τις απενεργοποιήσετε.</p>
      <p><b>Μηνύματα αναγνωστών:</b> ό,τι στέλνετε από τη φόρμα «Στείλτε μας είδηση» το βλέπει μόνο η ομάδα του site.
      Τα στοιχεία επικοινωνίας δεν δημοσιεύονται. Για διαγραφή γράψτε στο email παραπάνω.</p>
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
      <p class="story-text">${esc(a.summary)}</p>
      <a class="source-btn" href="${safeUrl(a.url)}" rel="noopener nofollow" target="_blank">
        <span><span class="source-k">Πηγή</span><b>${esc(a.source_name)}</b></span><span class="nowrap">Πρωτότυπο ↗</span></a>
      <p class="note">Ο τίτλος και η περίληψη είναι δικά μας, γραμμένα με τη βοήθεια τεχνητής νοημοσύνης από την είδηση της πηγής.
        Για πλήρη ενημέρωση διαβάστε το πρωτότυπο. <a href="/oroi">Πώς δουλεύουμε</a></p>
      <button type="button" class="share-btn" onclick="shareStory(this)" data-title="${esc(a.title)}">Κοινοποίηση</button>
    </article>
    ${more.results.length ? `<h2 class="section-head">Περισσότερα: ${esc(a.category)}</h2>
      <div class="feed">${more.results.map(card).join("")}</div>
      ${slug ? `<a class="more-link" href="/kat/${slug}">Όλες οι ειδήσεις: ${esc(a.category)} ›</a>` : ""}` : ""}
    <script>function shareStory(b){var u=location.href,t=b.dataset.title;if(navigator.share){navigator.share({title:t,url:u}).catch(function(){})}
      else if(navigator.clipboard){navigator.clipboard.writeText(u).then(function(){b.textContent="Ο σύνδεσμος αντιγράφηκε"})}}</script>`;
  return layout({ title: a.title, description: a.summary, path: storyUrl(a), ogType: "article", body, active: "news" });
}

// ---------- Εκδηλώσεις ----------
function addDays(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

async function eventsPage(db, mun) {
  const today = todayAthens();
  const { results } = await db.prepare(`SELECT * FROM articles WHERE status = 'published' AND event_date >= ?
                                        ${mun ? "AND municipality = ?" : ""} ORDER BY event_date, published_at LIMIT 100`)
    .bind(...(mun ? [today, mun.slug] : [today])).all();
  const tomorrow = addDays(today, 1), week = addDays(today, 7);
  const groups = [["Σήμερα", (d) => d === today], ["Αύριο", (d) => d === tomorrow],
    ["Επόμενες 7 ημέρες", (d) => d > tomorrow && d <= week], ["Αργότερα", (d) => d > week]];
  const sections = groups.map(([label, test]) => {
    const rows = results.filter((e) => test(e.event_date));
    return rows.length ? `<h2 class="section-head">${label}</h2><div class="group">${rows.map(eventRow).join("")}</div>` : "";
  }).join("");
  const items = [["all", "/ekdiloseis", "Όλοι οι δήμοι"], ...MUNICIPALITIES.map((m) => [m.slug, `/ekdiloseis?dimos=${m.slug}`, m.short])];
  const body = `
    <nav class="chips" aria-label="Δήμοι">${items.map(([key, href, label]) =>
      `<a href="${href}" class="chip"${key === (mun?.slug ?? "all") ? ' aria-current="page"' : ""}>${esc(label)}</a>`).join("")}</nav>
    ${sections || `<p class="empty">Δεν υπάρχουν προγραμματισμένες εκδηλώσεις${mun ? " σε αυτόν τον δήμο" : ""}.</p>`}
    <a class="more-link" href="/kat/ekdiloseis">Παλαιότερες εκδηλώσεις ›</a>`;
  return layout({ title: "Εκδηλώσεις", heading: "Εκδηλώσεις", sub: "Τι γίνεται στην Αργολίδα", body,
    path: mun ? `/ekdiloseis?dimos=${mun.slug}` : "/ekdiloseis", active: "events" });
}

function eventRow(e) {
  const [, m, d] = e.event_date.split("-").map(Number);
  return `<div class="row ev-row">
    <span class="cal"><span class="cal-m">${MONTHS_SHORT[m - 1]}</span><span class="cal-d">${d}</span></span>
    <span class="row-main">
      <a class="row-title story-link" href="${storyUrl(e)}">${esc(e.title)}</a>
      <span class="row-sub">${esc(e.place || MUN_BY_SLUG[e.municipality]?.short || "Αργολίδα")} · ${esc(e.source_name)}</span>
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
async function alertsPage(db) {
  const since24 = new Date(Date.now() - 24 * 3600e3).toISOString().replace(/\.\d+Z$/, "Z");
  const since30 = new Date(Date.now() - 30 * 86400e3).toISOString().replace(/\.\d+Z$/, "Z");
  const since7 = new Date(Date.now() - 7 * 86400e3).toISOString().replace(/\.\d+Z$/, "Z");
  const [active, earlier, quakes] = await Promise.all([
    db.prepare(`SELECT * FROM articles WHERE status = 'published' AND category = ? AND published_at >= ?
                ORDER BY published_at DESC`).bind(ALERT, since24).all(),
    db.prepare(`SELECT * FROM articles WHERE status = 'published' AND category = ? AND published_at >= ? AND published_at < ?
                ORDER BY published_at DESC LIMIT 20`).bind(ALERT, since30, since24).all(),
    db.prepare("SELECT * FROM quakes WHERE time >= ? ORDER BY time DESC LIMIT 20").bind(since7).all(),
  ]);
  const body = `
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

    ${earlier.results.length ? `<h2 class="section-head">Προηγούμενα έκτακτα (30 ημέρες)</h2>
      <div class="feed">${earlier.results.map(card).join("")}</div>` : ""}

    <h2 class="section-head" id="nosokomeia">Νοσοκομεία &amp; Κέντρα Υγείας</h2>
    <p class="banner">Για επείγον καλέστε το <a href="tel:166"><b>166</b></a>. Η γενική εφημερία μοιράζεται μεταξύ
      των μονάδων Άργους και Ναυπλίου· τηλεφωνήστε πριν μετακινηθείτε.</p>
    <div class="group">${HEALTH.map(healthRow).join("")}</div>

    <h2 class="section-head">Τηλέφωνα ανάγκης</h2>
    <div class="group">${EMERGENCY.map((e) => `<a class="row row-link" href="tel:${e.phone}">
      <span class="row-main"><span class="row-title">${esc(e.label)}</span></span>
      <span class="badge-num">${e.phone}</span></a>`).join("")}</div>`;
  return layout({ title: "Έκτακτα", heading: "Έκτακτα", sub: "Σεισμοί, πυρκαγιές, 112, κλειστοί δρόμοι", body,
    path: "/ektakta", active: "alerts" });
}

function catChips(active) {
  const cats = Object.keys(CAT_SLUG);
  return `<nav class="chips cat-chips" aria-label="Κατηγορίες">
    <a href="/kat/ola" class="chip"${active === "ola" ? ' aria-current="page"' : ""}>Όλες</a>
    ${cats.map((c) => `<a href="/kat/${CAT_SLUG[c]}" class="chip"${active === CAT_SLUG[c] ? ' aria-current="page"' : ""}>${esc(c)}</a>`).join("")}
  </nav>${active ? `<script>(function(){var c=document.querySelector(".cat-chips [aria-current]");if(c)c.parentNode.scrollLeft=c.offsetLeft-16})()</script>` : ""}`;
}

function categoriesPage() {
  const body = `<div class="group">${Object.entries(CAT_SLUG).map(([c, slug]) => `<a class="row row-link" href="/kat/${slug}">
    <span class="row-main"><span class="row-title"><span class="dot c-${CAT_COLOR[c] || "gray"}"></span>${esc(c)}</span></span><span class="chev">›</span></a>`).join("")}</div>`;
  return layout({ title: "Κατηγορίες", heading: "Κατηγορίες", sub: "Αρχείο ειδήσεων", body, path: "/kat", active: "news" });
}

// Archive: newest first, PAGE_SIZE per page, ?p=2 for older.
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
  const body = `
    ${catChips(slug)}
    ${rows.length ? `<div class="feed">${rows.map(card).join("")}</div>` : `<p class="empty">Δεν υπάρχουν ειδήσεις σε αυτή τη σελίδα.</p>`}
    ${pager}`;
  const name = cat || "Όλες οι ειδήσεις";
  return layout({ title: page > 1 ? `${name} — σελίδα ${page}` : name, heading: name, sub: "Αρχείο",
    path: page > 1 ? `${base}?p=${page}` : base, body, active: "news" });
}

async function sitemap(db) {
  const { results } = await db.prepare(`SELECT id, published_at FROM articles WHERE status = 'published'
                                        ORDER BY published_at DESC LIMIT 5000`).all();
  const fixed = ["/", "/ekdiloseis", "/ektakta", "/kairos", "/efimeries", "/diakopes", "/kat", "/kat/ola", "/oroi", "/steile", "/eidopoiiseis",
    ...Object.values(CAT_SLUG).map((s) => `/kat/${s}`)];
  const urls = [...fixed.map((p) => `<url><loc>${SITE.url}${p}</loc></url>`),
    ...results.map((a) => `<url><loc>${SITE.url}${esc(storyUrl(a))}</loc><lastmod>${esc(a.published_at.slice(0, 10))}</lastmod></url>`)];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>`,
    { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
}

// ---------- push notifications (Έκτακτο only) ----------
function notifyPage(vapidKey) {
  const body = `
    <div class="group prose">
      <h3>Ειδοποιήσεις για Έκτακτα</h3>
      <p>Λάβετε ειδοποίηση στο κινητό ή στον υπολογιστή μόνο για έκτακτα στην Αργολίδα: σεισμούς, πυρκαγιές,
      μηνύματα 112, κλειστούς δρόμους, πλημμύρες. Όχι για τις υπόλοιπες ειδήσεις.</p>
      <p id="push-status" class="muted">Έλεγχος…</p>
      <button type="button" id="push-btn" class="primary-btn" hidden></button>
      <p class="note" id="ios-hint" hidden>Στο iPhone/iPad: πατήστε <b>Κοινή χρήση</b> → <b>Προσθήκη στην οθόνη Αφετηρίας</b>,
        ανοίξτε το argolikes.gr από το εικονίδιο και ενεργοποιήστε τις ειδοποιήσεις από εκεί.</p>
      <p class="note">Δεν ζητάμε όνομα, email ή τοποθεσία. Κρατάμε μόνο τη διεύθυνση ειδοποίησης που δίνει ο browser σας
        και τη διαγράφουμε μόλις τις απενεργοποιήσετε.</p>
    </div>
    <script>
    (function(){
      var KEY=${JSON.stringify(vapidKey)}, st=document.getElementById("push-status"), btn=document.getElementById("push-btn");
      function b64(s){s=s.replace(/-/g,"+").replace(/_/g,"/");var r=atob(s+"===".slice((s.length+3)%4)),a=new Uint8Array(r.length);for(var i=0;i<r.length;i++)a[i]=r.charCodeAt(i);return a}
      var ios=/iP(hone|ad|od)/.test(navigator.userAgent), standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone;
      if(!("serviceWorker" in navigator)||!("PushManager" in window)||!KEY){
        st.textContent=KEY?"Αυτός ο browser δεν υποστηρίζει ειδοποιήσεις.":"Οι ειδοποιήσεις δεν έχουν ενεργοποιηθεί ακόμη στο site.";
        if(ios&&!standalone)document.getElementById("ios-hint").hidden=false;return}
      function post(u,sub){return fetch(u,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({endpoint:sub.endpoint})})}
      navigator.serviceWorker.register("/sw.js").then(function(reg){return reg.pushManager.getSubscription().then(function(sub){render(reg,sub)})});
      function render(reg,sub){
        btn.hidden=false;
        if(Notification.permission==="denied"){st.textContent="Οι ειδοποιήσεις είναι μπλοκαρισμένες στις ρυθμίσεις του browser.";btn.hidden=true;return}
        st.textContent=sub?"Οι ειδοποιήσεις είναι ενεργές σε αυτή τη συσκευή.":"Οι ειδοποιήσεις είναι ανενεργές.";
        btn.textContent=sub?"Απενεργοποίηση":"Ενεργοποίηση ειδοποιήσεων";
        btn.onclick=function(){btn.disabled=true;
          var p=sub?sub.unsubscribe().then(function(){return post("/api/push/unsubscribe",sub)}).then(function(){return null})
                   :reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(KEY)}).then(function(s){return post("/api/push/subscribe",s).then(function(r){if(!r.ok)throw 0;return s})});
          p.then(function(s){btn.disabled=false;render(reg,s)}).catch(function(){btn.disabled=false;st.textContent="Δεν ήταν δυνατή η αλλαγή. Δοκιμάστε ξανά."})}
      }
    })();
    </script>`;
  return layout({ title: "Ειδοποιήσεις", heading: "Ειδοποιήσεις", sub: "Μόνο για έκτακτα", body, path: "/eidopoiiseis" });
}

async function api(request, env, path) {
  const json = (data, status = 200) => new Response(JSON.stringify(data),
    { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  if (path === "/api/alert/latest") {
    const since = new Date(Date.now() - 24 * 3600e3).toISOString().replace(/\.\d+Z$/, "Z");
    const { results } = await env.DB.prepare(`SELECT * FROM articles WHERE status = 'published' AND category = ?
                                              AND published_at >= ? ORDER BY published_at DESC LIMIT 1`).bind(ALERT, since).all();
    const a = results[0];
    return json(a ? { title: `Έκτακτο: ${a.title}`, body: a.summary, url: storyUrl(a) }
                  : { title: "argolikes.gr", body: "Νέα ενημέρωση για την Αργολίδα", url: "/" });
  }
  if (request.method !== "POST") return json({ error: "method" }, 405);
  if (path === "/api/push/subscribe" || path === "/api/push/unsubscribe") {
    let endpoint = "";
    try { endpoint = String((await request.json()).endpoint || ""); } catch { /* bad body */ }
    let host = "";
    try { const u = new URL(endpoint); if (u.protocol === "https:") host = u.hostname; } catch { /* bad url */ }
    if (!host || endpoint.length > 1000 || !PUSH_HOSTS.some((re) => re.test(host))) return json({ error: "endpoint" }, 400);
    if (path.endsWith("/subscribe")) {
      await env.DB.prepare("INSERT OR IGNORE INTO push_subs (endpoint, created_at) VALUES (?, ?)")
        .bind(endpoint, new Date().toISOString()).run();
    } else {
      await env.DB.prepare("DELETE FROM push_subs WHERE endpoint = ?").bind(endpoint).run();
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
  if (env.TIPS_EMAIL) {
    try { await emailTip(env, tip); } catch (e) { console.error("tip email failed", e); } // saved in D1 anyway
  }
  return thanksPage();
}

// Needs a send_email binding named TIPS_EMAIL (Cloudflare Email Routing) — see ΟΔΗΓΙΕΣ.md.
async function emailTip(env, tip) {
  const { EmailMessage } = await import("cloudflare:email");
  const from = `tips@${new URL(SITE.url).hostname}`;
  const text = [`Μήνυμα:\n${tip.message}`, `Περιοχή: ${tip.area || "-"}`, `Σύνδεσμος: ${tip.link || "-"}`,
    `Επικοινωνία: ${tip.contact || "-"}`].join("\n\n");
  const b64 = (str) => btoa(String.fromCharCode(...new TextEncoder().encode(str)));
  const raw = [`From: argolikes.gr <${from}>`, `To: <${env.TIPS_EMAIL_TO}>`,
    `Subject: =?UTF-8?B?${b64("Νέα είδηση από αναγνώστη")}?=`, `Message-ID: <${crypto.randomUUID()}@${new URL(SITE.url).hostname}>`,
    `Date: ${new Date().toUTCString()}`, "MIME-Version: 1.0", "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64", "", b64(text).replace(/.{76}/g, "$&\r\n")].join("\r\n");
  await env.TIPS_EMAIL.send(new EmailMessage(from, env.TIPS_EMAIL_TO, raw));
}

function thanksPage() {
  return layout({ title: "Ευχαριστούμε", heading: "Ευχαριστούμε!", sub: "Λάβαμε το μήνυμά σας",
    body: `<p class="empty">Θα το ελέγξουμε σύντομα. <a href="/">Αρχική ›</a></p>` });
}

// ---------- components ----------
function chips(active) {
  const items = [["all", "/efimeries", "Όλοι οι δήμοι"], ...MUNICIPALITIES.map((m) => [m.slug, `/efimeries?dimos=${m.slug}`, m.short])];
  return `<nav class="chips" aria-label="Δήμοι">${items.map(([key, href, label]) =>
    `<a href="${href}" class="chip"${key === active ? ' aria-current="page"' : ""}>${esc(label)}</a>`).join("")}</nav>`;
}

function pill(a) {
  const color = CAT_COLOR[a.category] || "gray";
  const slug = CAT_SLUG[a.category];
  const label = esc(a.category || "Νέα");
  return slug ? `<a class="pill c-${color}" href="/kat/${slug}">${label}</a>` : `<span class="pill c-${color}">${label}</span>`;
}

function storyUrl(a) {
  return `/a/${encodeURIComponent(a.id)}`;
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
    <h2><a class="story-link" href="${storyUrl(a)}">${esc(a.title)}</a></h2>
    <p>${esc(a.summary)}</p>
    ${sourceLine(a)}
  </article>`;
}

function card(a) {
  return `<article class="card" id="a-${esc(a.id.slice(0, 8))}">
    <div class="card-top">${pill(a)}${meta(a)}</div>
    <h3><a class="story-link" href="${storyUrl(a)}">${esc(a.title)}</a></h3>
    <p>${esc(a.summary)}</p>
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

const WIND_DIR = ["Β", "ΒΑ", "Α", "ΝΑ", "Ν", "ΝΔ", "Δ", "ΒΔ"];
const r0 = (n) => Math.round(n);

function weatherWidget(weather) {
  if (!weather.length) return "";
  const [first, ...others] = weather;
  const d = first.d || {};
  const [label, icon] = weatherOf(first.code, d.is_day ?? 1, d.precip || 0);
  const extras = [d.feels != null ? `Αίσθ. ${r0(d.feels)}°` : "", d.pop_today != null ? `☔${d.pop_today}%` : "",
    d.wind_bft != null ? `${d.wind_bft}Bf` : ""].filter(Boolean).join(" · ");
  return `<a class="widget small w-weather" href="/kairos" aria-label="Καιρός: περισσότερα">
    <span class="w-label">${esc(first.place)}</span>
    <span class="w-now"><span class="w-temp">${r0(first.temp_c)}°</span><span class="w-icon">${icon}</span></span>
    <span class="w-place">${esc(label)} · ${r0(first.temp_min)}°/${r0(first.temp_max)}°</span>
    ${extras ? `<span class="w-extra">${extras}</span>` : ""}
    <span class="w-mini">${others.map((w) => `<span><span>${esc(w.place)}</span><span>${weatherOf(w.code, w.d?.is_day ?? 1, w.d?.precip || 0)[1]} ${r0(w.temp_c)}°</span></span>`).join("")}</span>
  </a>`;
}

async function weatherPage(db) {
  const { weather } = await loadCommon(db);
  const towns = weather.map((w) => {
    const d = w.d || {};
    const [label, icon] = weatherOf(w.code, d.is_day ?? 1, d.precip || 0);
    const facts = [
      d.feels != null && ["Αίσθηση", `${r0(d.feels)}°`],
      d.wind_bft != null && ["Άνεμος", `${d.wind_bft} Bf ${WIND_DIR[Math.round((d.wind_dir || 0) / 45) % 8]}`],
      d.humidity != null && ["Υγρασία", `${d.humidity}%`],
      d.pop_today != null && ["Βροχή σήμερα", `${d.pop_today}%`],
    ].filter(Boolean);
    return `<section class="wx" id="${esc(w.municipality)}">
      <div class="wx-now">
        <div><p class="w-label">${esc(w.place)}</p><p class="wx-temp">${r0(w.temp_c)}°</p>
          <p class="wx-label">${esc(label)} · ${r0(w.temp_min)}°/${r0(w.temp_max)}°</p></div>
        <span class="wx-icon">${icon}</span>
      </div>
      ${facts.length ? `<div class="wx-facts">${facts.map(([k, v]) => `<span><small>${k}</small><b>${esc(v)}</b></span>`).join("")}</div>` : ""}
      ${d.hours?.length ? `<div class="wx-hours">${d.hours.map((h) => `<span class="wx-h"><small>${esc(h.t)}</small>
        <span>${weatherOf(h.code, h.day)[1]}</span><b>${r0(h.temp)}°</b>${h.pop >= 20 ? `<small class="pop">${h.pop}%</small>` : "<small>&nbsp;</small>"}</span>`).join("")}</div>` : ""}
      ${d.days?.length ? `<div class="wx-days">${d.days.map((x, i) => {
        const [y, m, dd] = x.date.split("-").map(Number);
        const name = i === 0 ? "Σήμερα" : i === 1 ? "Αύριο" : DAYS[new Date(Date.UTC(y, m - 1, dd)).getUTCDay()];
        return `<div class="wx-d"><span class="wx-dn">${name}</span><span>${weatherOf(x.code)[1]}</span>
          <span class="pop">${x.pop >= 20 ? `☔ ${x.pop}%` : ""}</span><span class="muted">${r0(x.min)}°</span><b>${r0(x.max)}°</b></div>`;
      }).join("")}</div>` : ""}
    </section>`;
  }).join("");
  const body = `${towns || `<p class="empty">Δεν υπάρχουν ακόμη στοιχεία καιρού.</p>`}
    <p class="note">Πρόγνωση: <a href="https://open-meteo.com/" rel="noopener">Open-Meteo</a> (CC BY 4.0), ανανέωση κάθε 15 λεπτά.
      Για επίσημες προειδοποιήσεις δείτε την <a href="https://www.emy.gr/" rel="noopener">ΕΜΥ</a>.</p>`;
  return layout({ title: "Καιρός", heading: "Καιρός", sub: "Αργολίδα", body, path: "/kairos", active: "news" });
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
  return `<div class="row"><span class="row-main">
    <span class="row-kicker">${esc(mun ? mun.short : o.muni_label)} · ${esc(o.starts_at)} – ${esc(o.ends_at.split(" ").pop())}</span>
    <span class="row-title">${esc(o.area)}</span>
    ${o.reason ? `<span class="row-sub">${esc(o.reason)}</span>` : ""}
  </span></div>`;
}

function noticeRow(a) {
  return `<div class="row"><span class="row-main">
    <span class="row-kicker">${esc(a.place || MUN_BY_SLUG[a.municipality]?.short || "Αργολίδα")} · ${esc(timeAgo(a.published_at))}</span>
    <a class="row-title story-link" href="${storyUrl(a)}">${esc(a.title)}</a>
    <span class="row-sub">${esc(a.summary)}</span>
    <span class="row-sub">${esc(a.source_name)} · <a href="${safeUrl(a.url)}" rel="noopener nofollow" target="_blank">Ανακοίνωση ↗</a></span>
  </span></div>`;
}

function alertBanner(alerts, compact = false) {
  if (!alerts.length) return "";
  return `<section class="alerts${compact ? " compact" : ""}" aria-label="Έκτακτα">${alerts.map((a) => `
    <a class="alert" href="${storyUrl(a)}">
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
        <a class="row-title story-link" href="${storyUrl(a)}">${esc(a.title)}</a>
        <span class="row-sub">${esc(a.summary)}</span>
        <span class="row-sub">${esc(a.source_name)} · <a href="${safeUrl(a.url)}" rel="noopener nofollow" target="_blank">Πρωτότυπο ↗</a></span>
      </span></div>`).join("")}</div>
    <p class="note"><a href="/kat/penthi">Όλα τα πένθη ›</a> · <a href="/kat/atyximata">Όλα τα ατυχήματα ›</a></p>
  </details>`;
}

function eventsRow(events) {
  if (!events.length) return "";
  return `<h2 class="section-head"><a href="/ekdiloseis">Εκδηλώσεις ›</a></h2>
  <div class="events">${events.map((e) => {
    const [, m, d] = e.event_date.split("-").map(Number);
    return `<a class="event" href="${storyUrl(e)}">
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
  calendar: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  alert: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 2.8 19.5h18.4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 10v4.5M12 17v.3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  info: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 11v6M12 7.5v.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  phone: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" fill="currentColor"/></svg>`,
  bolt: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  map: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="9.5" r="2.5" fill="currentColor"/></svg>`,
};

const DEFAULT_DESC = "Ειδήσεις από όλη την Αργολίδα: Άργος, Ναύπλιο, Επίδαυρος, Ερμιονίδα. Εφημερεύοντα φαρμακεία, καιρός, εκδηλώσεις.";

function layout({ title, heading = "", sub = "", body, active = null, description = DEFAULT_DESC, path = null, ogType = "website" }) {
  const pageTitle = title ? `${title} — ${SITE.name}` : `${SITE.name} — Ειδήσεις Αργολίδας`;
  const canonical = path ? `${SITE.url}${path}` : null;
  const tabs = [["/", "Ειδήσεις", "news", ICON.news], ["/ekdiloseis", "Εκδηλώσεις", "events", ICON.calendar],
    ["/ektakta", "Έκτακτα", "alerts", ICON.alert], ["/efimeries", "Εφημερίες", "duties", ICON.cross],
    ["/diakopes", "Διακοπές", "outages", ICON.bolt]];
  const tabLinks = (cls) => tabs.map(([href, label, key, icon]) =>
    `<a href="${href}" class="${cls}"${key === active ? ' aria-current="page"' : ""}>${icon}<span>${label}</span></a>`).join("");
  return `<!DOCTYPE html>
<html lang="el">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#f2f2f7">
<script>try{if(localStorage.getItem("theme")==="dark"){document.documentElement.dataset.theme="dark";document.querySelector('meta[name=theme-color]').content="#000000"}}catch(e){}</script>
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
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="stylesheet" href="/styles.css">
${BEACON ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='${esc(JSON.stringify({ token: BEACON }))}'></script>` : ""}
</head>
<body>
<header class="topbar">
  <div class="topbar-in">
    <a class="brand" href="/" aria-label="${esc(SITE.name)}"><img src="/favicon.svg" alt="" width="28" height="28"><span class="wm">argolikes<span>.gr</span></span></a>
    <div class="top-right">
      <nav class="toplinks">${tabLinks("toplink")}</nav>
      <a class="theme-btn" href="/oroi" aria-label="Πληροφορίες"${active === "info" ? ' aria-current="page"' : ""}>${ICON.info}</a>
      <a class="theme-btn" href="/eidopoiiseis" aria-label="Ειδοποιήσεις για έκτακτα"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/></svg></a>
      <button class="theme-btn" type="button" aria-label="Αλλαγή φωτεινού / σκούρου θέματος" onclick="toggleTheme()">
        <svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>
        <svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
      </button>
    </div>
  </div>
</header>
<script>function toggleTheme(){var d=document.documentElement,dark=d.dataset.theme!=="dark";if(dark){d.dataset.theme="dark"}else{delete d.dataset.theme}document.querySelector('meta[name=theme-color]').content=dark?"#000000":"#f2f2f7";try{localStorage.setItem("theme",dark?"dark":"light")}catch(e){}}</script>
<main class="page">
  ${heading ? `<div class="hero"><p class="hero-sub">${esc(sub)}</p><h1>${esc(heading)}</h1></div>` : ""}
  ${body}
  <footer class="foot">
    <p>Ειδήσεις από ${SOURCES.map((s) => `<a href="${esc(s.url)}" rel="noopener">${esc(s.name)}</a>`).join(", ")} σε δικές μας περιλήψεις, με σύνδεσμο στο πρωτότυπο.</p>
    <p><a href="/steile">Στείλτε μας είδηση</a> · <a href="/eidopoiiseis">Ειδοποιήσεις</a> · <a href="/kat">Αρχείο</a></p>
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
