// Local preview without Cloudflare: runs the Worker against an in-memory SQLite "D1"
// filled with FICTIONAL sample rows. Usage: node dev/preview.mjs [port]
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { extname, join } from "node:path";
import worker from "../src/worker.js";

const root = new URL("..", import.meta.url).pathname;
const sqlite = new DatabaseSync(":memory:");
sqlite.exec(readFileSync(join(root, "schema.sql"), "utf8"));

// Minimal D1 shim: prepare(sql).bind(...).all()
const DB = {
  prepare(sql) {
    let args = [];
    const stmt = { bind: (...a) => { args = a; return stmt; }, all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
                   run: async () => sqlite.prepare(sql).run(...args) };
    return stmt;
  },
};

const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens" }).format(new Date());
const iso = (h) => new Date(Date.now() - h * 3600e3).toISOString().replace(/\.\d+Z$/, "Z");
const ins = sqlite.prepare(`INSERT INTO articles (id,url,source,source_name,published_at,fetched_at,status,title,summary,category,municipality,place,event_date,ai_model)
  VALUES (?,?,?,?,?,?, 'published', ?,?,?,?,?,?, 'sample')`);
const samples = [ // fictional examples for layout only
  ["Νέο πρόγραμμα αποκατάστασης για τα παλιά αρχοντικά της πόλης", "Ο δήμος παρουσίασε σχέδιο για την αποκατάσταση δώδεκα διατηρητέων κτιρίων στο ιστορικό κέντρο. Οι εργασίες αναμένεται να ξεκινήσουν την άνοιξη και θα χρηματοδοτηθούν από ευρωπαϊκά κονδύλια. Οι ιδιοκτήτες θα ενημερωθούν με επιστολή τις επόμενες εβδομάδες.", "Αυτοδιοίκηση & Πολιτική", "nafplieon", "Ναύπλιο", null],
  ["Ξεκίνησε η συγκομιδή πορτοκαλιών με καλές τιμές παραγωγού", "Οι παραγωγοί του κάμπου αναφέρουν ικανοποιητική ποιότητα καρπού φέτος. Οι πρώτες παραδόσεις στα συσκευαστήρια έγιναν αυτή την εβδομάδα.", "Οικονομία & Αγροτικά", "argous-mykinon", "Άργος", null],
  ["Χριστουγεννιάτικη συναυλία της φιλαρμονικής στην κεντρική πλατεία", "Η δημοτική φιλαρμονική θα δώσει ανοιχτή συναυλία με γιορτινά τραγούδια. Η είσοδος είναι ελεύθερη για όλους.", "Εκδηλώσεις", "ermionidas", "Κρανίδι", "EVENT"],
  ["Αναβαθμίζεται ο δρόμος προς το αρχαίο θέατρο", "Ξεκινούν εργασίες ασφαλτόστρωσης και νέας σήμανσης στο οδικό τμήμα που οδηγεί στον αρχαιολογικό χώρο. Αναμένονται μικρές καθυστερήσεις στην κυκλοφορία.", "Πολιτισμός & Τουρισμός", "epidavrou", "Λυγουριό", null],
  ["Τοπική ομάδα προκρίθηκε στην επόμενη φάση του κυπέλλου", "Με γκολ στο δεύτερο ημίχρονο η ομάδα πήρε τη νίκη και συνεχίζει στη διοργάνωση. Ο επόμενος αγώνας ορίστηκε για τις αρχές του μήνα.", "Αθλητικά", "argous-mykinon", "Νέα Κίος", null],
  ["Δωρεάν προληπτικές εξετάσεις για κατοίκους της περιοχής", "Κινητή μονάδα θα βρίσκεται στο λιμάνι για δύο ημέρες. Απαιτείται ραντεβού μέσω του δημαρχείου.", "Υγεία & Παιδεία", "ermionidas", "Πόρτο Χέλι", null],
  ["Ημερίδα για τη διαχείριση του νερού στον κάμπο", "Φορείς και αγρότες θα συζητήσουν τρόπους εξοικονόμησης νερού άρδευσης. Η εκδήλωση είναι ανοιχτή στο κοινό.", "Εκδηλώσεις", "argolida", "Άργος", "EVENT"],
  ["Ξεκινούν οι εγγραφές στους δημοτικούς βρεφονηπιακούς σταθμούς", "Οι αιτήσεις γίνονται ηλεκτρονικά έως το τέλος του μήνα. Οι δικαιούχοι voucher ΕΕΤΑΑ μπορούν να επιλέξουν σταθμό από τη λίστα του δήμου.", "Εγγραφές & Voucher", "argous-mykinon", "Άργος", null],
  ["Επαναλειτουργεί η δημοτική βιβλιοθήκη μετά τις εργασίες", "Η βιβλιοθήκη ανοίγει ξανά με νέο αναγνωστήριο και διευρυμένο ωράριο τα απογεύματα.", "Πολιτισμός & Τουρισμός", "nafplieon", "Τολό", null],
];
samples.forEach(([t, s, c, mun, place, ev], i) => {
  const eventDate = ev ? new Date(Date.now() + (i + 2) * 86400e3).toISOString().slice(0, 10) : null;
  ins.run(`sample${i}xxxxxxxx`, `https://example.org/${i}`, "sample", "παράδειγμα", iso(i * 2 + 1), iso(0), t, s, c, mun, place, eventDate);
});
// fictional benefit with a deadline, and a farming notice from an official source
ins.run("samplebenefit01", "https://example.org/b1", "aade", "ΑΑΔΕ", iso(3), iso(0), "Άνοιξε η πλατφόρμα για το επίδομα θέρμανσης",
  "Οι δικαιούχοι υποβάλλουν αίτηση στην πλατφόρμα myΘέρμανση της ΑΑΔΕ. Η προκαταβολή πληρώνεται πριν από τα Χριστούγεννα.", "Επιδόματα & Προθεσμίες", "argolida", null, null);
sqlite.prepare("INSERT INTO deadlines (article_id, deadline) VALUES (?, ?)").run("samplebenefit01", new Date(Date.now() + 2 * 86400e3).toISOString().slice(0, 10));
sqlite.prepare("INSERT INTO payments (article_id, pay_date) VALUES (?, ?)").run("samplebenefit01", "2027-01-27");
sqlite.prepare("INSERT INTO calendar_items (article_id, date, title) VALUES (?, ?, ?)").run("samplebenefit01", "2027-05-23", "Βουλευτικές εκλογές");
ins.run("samplefarm01", "https://example.org/f1", "ppel-argolida", "Π.Ε. Αργολίδας", iso(5), iso(0), "Οδηγίες για τους ψεκασμούς στα εσπεριδοειδή",
  "Η ΔΑΟΚ Αργολίδας υπενθυμίζει ποια φάρμακα δεν επιτρέπονται κατά την άνθηση, για την προστασία των μελισσών.", "Οικονομία & Αγροτικά", "argolida", null, null);
[ // fictional alert + quiet-section examples
  ["Σεισμός 4,6 — 31 χλμ. νοτιοανατολικά του Κρανιδίου", "Σεισμική δόνηση μεγέθους 4,6 καταγράφηκε με επίκεντρο θαλάσσια περιοχή. Τα στοιχεία είναι αρχικά και μπορεί να αναθεωρηθούν.", "Έκτακτο", "Κρανίδι", 0.5],
  ["Κλειστός ο δρόμος προς τη Νέα Επίδαυρο λόγω κατολίσθησης", "Η κυκλοφορία διακόπηκε προσωρινά σε τμήμα του δρόμου. Συνιστάται εναλλακτική διαδρομή.", "Έκτακτο", "Νέα Επίδαυρος", 3],
  ["Σύλληψη για κλοπές σε σπίτια στο Κουτσοπόδι", "Ένας 32χρονος συνελήφθη μετά από καταγγελίες κατοίκων. Η δικογραφία διαβιβάστηκε στον εισαγγελέα.", "Αστυνομικά & Ατυχήματα", "Κουτσοπόδι", 4],
  ["Τροχαίο με δύο τραυματίες στην εθνική οδό", "Δύο οδηγοί μεταφέρθηκαν στο νοσοκομείο με ελαφρά τραύματα μετά από σύγκρουση οχημάτων.", "Αστυνομικά & Ατυχήματα", "Μύλοι", 6],
].forEach(([t, s, c, place, h], i) =>
  ins.run(`extra${i}xxxxxxxxx`, `https://example.org/x${i}`, "sample", "παράδειγμα", iso(h), iso(0), t, s, c, "argolida", place, null));
sqlite.prepare("INSERT INTO meta VALUES (?, ?)").run(`nameday:${today}`, "Διογένης, Σάββας, Σάβας, Σαββούλα");
sqlite.prepare("INSERT INTO fire_risk VALUES (?, ?, ?, 1, ?)").run(today, 4, "https://civilprotection.gov.gr/xartis", today);
const [yy, mm, dd] = today.split("-");
const po = sqlite.prepare("INSERT INTO power_outages VALUES (?,?,?,?,?,?,?,?,?,?)");
[["1", "08:00", "14:30", "nafplieon", "ΝΑΥΠΛΙΕΩΝ", "Πρόνοια: οδοί Παραδείγματος 1–40", "Εργασίες βελτίωσης δικτύου"],
 ["2", "09:00", "11:00", "argous-mykinon", "ΑΡΓΟΥΣ - ΜΥΚΗΝΩΝ", "Κουτσοπόδι, Φίχτι", "Συντήρηση"]]
  .forEach(([id, a, b, m, label, area, why]) => po.run(id, `${dd}/${mm}/${yy} ${a}`, `${dd}/${mm}/${yy} ${b}`,
    `${today}T${a}`, `${today}T23:59`, m, label, area, why, iso(0)));
ins.run("outage0xxxxxxxxx", "https://example.org/o0", "deyan", "ΔΕΥΑ Ναυπλιέων", iso(2), iso(0),
  "Διακοπή νερού στο Τολό έως τις 15:00", "Λόγω βλάβης σε αγωγό διακόπτεται η υδροδότηση στο Τολό. Η αποκατάσταση αναμένεται έως τις 15:00.",
  "Διακοπές", "nafplieon", "Τολό", null);
const wt = sqlite.prepare("INSERT INTO water_tests VALUES (?,?,?,?,?,?)");
[["w1", "ΔΕΥΑ Ναυπλιέων", "nafplieon", "Αναλύσεις νερού — Ναύπλιο (παράδειγμα)", 20],
 ["w2", "ΔΕΥΑ Ναυπλιέων", "nafplieon", "Αναλύσεις νερού — Άρια (παράδειγμα)", 35],
 ["w3", "ΔΕΥΑ Ερμιονίδας", "ermionidas", "Αναλύσεις νερού ύδρευσης — Κρανίδι (παράδειγμα)", 50]]
  .forEach(([id, p, m, t, days]) => wt.run(id, p, m, t, `https://example.org/${id}`, iso(days * 24)));
const ph = sqlite.prepare("INSERT INTO pharmacies VALUES (?,?,?,?,?,?,?,?)");
[["Φαρμακείο Παράδειγμα Α", "Άργος", "argous-mykinon", "Οδός Παραδείγματος 1, Άργος", "2751000000", "08:00–08:00"],
 ["Φαρμακείο Παράδειγμα Β", "Ναύπλιο", "nafplieon", "Οδός Παραδείγματος 2, Ναύπλιο", "2752000000", "08:00–08:00"],
 ["Φαρμακείο Παράδειγμα Γ", "Λυγουριό", "epidavrou", "Λυγουριό", "2753000000", "08:00–23:00"],
 ["Φαρμακείο Παράδειγμα Δ", "Κρανίδι", "ermionidas", "Κρανίδι", "2754000000", "08:00–23:00"]]
  // today and yesterday: before 08:00 the duty day is still yesterday's
  .forEach((r) => [today, new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens" }).format(new Date(Date.now() - 86400e3))]
    .forEach((d) => ph.run(d, r[0], r[1], r[2], r[3], r[4], r[5], iso(0))));
const w = sqlite.prepare("INSERT INTO weather VALUES (?,?,?,?,?,?,?)");
[["Άργος", "argous-mykinon", 14.2, 1, 17, 8], ["Ναύπλιο", "nafplieon", 15.1, 2, 17, 10],
 ["Λυγουριό", "epidavrou", 12.8, 3, 15, 7], ["Κρανίδι", "ermionidas", 15.6, 61, 16, 11],
 ["Αχλαδόκαμπος", "argous-mykinon", 7.4, 3, 10, 2], ["Πόρτο Χέλι", "ermionidas", 16.1, 2, 17, 12]]
  .forEach((r) => w.run(...r, iso(0)));
// Mountains (sample values).
const mt = sqlite.prepare("INSERT INTO mountains (key, data, updated) VALUES (?,?,?)");
[["mainalo", 0, 7.5, -1.4], ["kalavryta", 0, 12.0, -3.5], ["ziria", 12, 2.0, 0.6], ["vytina", 0, 0.4, 3.2], ["dimitsana", 0, 0, 4.1]].forEach(([k, cm, fall, t]) => mt.run(k, JSON.stringify({
  temp: t, code: 73, is_day: 1, wind_bft: 3, snow_cm: cm, snowfall_3d_cm: fall,
  days: [0, 1, 2, 3].map((i) => ({ date: iso(-i * 24).slice(0, 10), min: t - 4, max: t + 3, snow: i === 1 ? fall : 0 })) }), iso(0)));
sqlite.prepare("INSERT INTO snow_reports (key, data, updated) VALUES (?,?,?)").run("kalavryta", JSON.stringify({ snow_base_cm: null, snow_top_cm: null,
  lifts: "Styga, Thetis", status: "", last_snowfall: "", updated: "25/12/2026 09:36", source: "https://snowreport.gr/snowreporten.html" }), iso(0));
sqlite.prepare("INSERT INTO snow_reports (key, data, updated) VALUES (?,?,?)").run("ziria", JSON.stringify({ snow_base_cm: 10, snow_top_cm: 20,
  lifts: "", status: "Not enough", last_snowfall: "13/12/26", updated: "25/12/2026 09:36", source: "https://snowreport.gr/snowreporten.html" }), iso(0));
// KTEL timetables (sample rows).
const tt = sqlite.prepare("INSERT INTO timetables (page_id,idx,page_title,link,modified,origin,destination,via,days,times,notes,valid_from,valid_to,fetched_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
[[1, 0, "Ναύπλιο", "Τολό", "Άρια, Ασίνη", "weekdays", ["07:00", "10:30", "14:30", "16:30", "18:30", "20:30"], ""],
 [1, 1, "Ναύπλιο", "Τολό", "Άρια, Ασίνη", "sunday_holidays", ["10:30", "14:30", "18:30"], ""],
 [2, 0, "Ναύπλιο", "Αθήνα (Κηφισός)", "Άργος, Ισθμός", "daily", ["05:00", "06:30", "08:00", "09:00", "11:00", "13:00", "15:00", "17:00", "19:30"], ""],
 [3, 0, "Άργος", "Μύλοι", "", "weekdays", ["07:15", "13:30", "17:00"], "Μόνο σχολικές ημέρες το πρωί"],
 [4, 0, "Κρανίδι", "Ναύπλιο", "Λυγουριό", "mon_sat", ["06:15", "10:30", "14:35"], ""],
 // preview only: departures at any hour so the board has rows whenever the preview runs
 ...["Άργος", "Λυγουριό", "Κρανίδι", "Δρέπανο", "Επίδαυρος"].map((d, j) => [5 + j, 0, "Ναύπλιο", d, "", "daily",
   Array.from({ length: 48 }, (_, k) => `${String(Math.floor(k / 2)).padStart(2, "0")}:${k % 2 ? 31 + j * 5 : 2 + j * 6}`.replace(/:(\d)$/, ":0$1")), ""])]
  .forEach(([pid, i, o, d, via, days, times, notes]) => tt.run(pid, i, "Δρομολόγια", "https://www.ktelargolida.gr/", "2026-12-01", o, d, via, days, JSON.stringify(times), notes, "", "", iso(0)));
// Beaches (FICTIONAL sample values).
const bs = sqlite.prepare("INSERT INTO beaches (code,name,municipality,lat,lon,blue_flag,rating,rating_year,samples,info,weather,water_at,profile_at,updated) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
[["GRBW039236078101", "Κονδύλι", "nafplieon", 37.5287, 22.9373, 1, "Εξαιρετική", true],
 ["GRBW039236082101", "Τολό 1", "nafplieon", 37.5268, 22.8670, 0, "Εξαιρετική", true],
 ["GRBW039233002101", "Κιβέρι", "argous-mykinon", 37.5255, 22.7309, 0, "Καλή", false],
 ["GRBW039235045101", "Πόρτο Χέλι", "ermionidas", 37.3269, 23.1509, 0, "Εξαιρετική", true]]
  .forEach(([code, name, m, lat, lon, flag, rating, ok]) => bs.run(code, name, m, lat, lon, flag, rating, 2025,
    JSON.stringify([
      { date: "2026-10-12", ecoli: ok ? 12 : 820, entero: ok ? 4 : 90, ok, detail: "/el/eperservice/1/x",
        details: { point: "Μέσον ακτής", time: "11:37", fields: [["Κατάσταση Υδάτινης Επιφάνειας", "Ήρεμη"],
          ["Καιρικά φαινόμενα κατά τη δειγματοληψία", "Ήλιος"], ["Βροχόπτωση την προηγούμενη μέρα της δειγματοληψίας", "Όχι"],
          ["Διεύθυνση ανέμου", "Άπνοια"], ["Κατάλοιπα πίσσας", "ΌΧΙ"], ["Γυαλιά", "ΌΧΙ"], ["Πλαστικά", "Μικρή Ποσότητα"],
          ["Καουτσούκ", "ΌΧΙ"], ["Άλλα απορρίματα", "Μικρή Ποσότητα"]] } },
      { date: "2026-09-14", ecoli: 0, entero: 4, ok: true, detail: "/el/eperservice/2/x",
        details: { time: "10:05", fields: [["Κατάσταση Υδάτινης Επιφάνειας", "Ήρεμη"], ["Πλαστικά", "ΌΧΙ"]] } }]),
    JSON.stringify({ type: "Άμμος", facilities: ["WC", "Ντους"], shade: "Ομπρέλες", amea: flag === 1 }),
    JSON.stringify({ air: 24, code: 1, is_day: 1, wind_bft: 3, wind_dir: 300, sea: 21.4, wave: 0.3 }), iso(0), iso(0), iso(0)));
const wd = sqlite.prepare("INSERT INTO weather_detail VALUES (?,?,?)");
const hrs = (base, code) => Array.from({ length: 12 }, (_, i) => ({ t: `${String((13 + i) % 24).padStart(2, "0")}:00`,
  temp: base - Math.round(i / 3), code: i < 4 ? code : 3, pop: i < 4 ? 70 : 20, day: 13 + i < 17 ? 1 : 0 }));
const dys = (mx) => Array.from({ length: 6 }, (_, i) => ({ date: new Date(Date.now() + i * 86400e3).toISOString().slice(0, 10),
  code: [61, 3, 2, 0, 80, 1][i], max: mx + (i % 3), min: mx - 7 + (i % 2), pop: [80, 30, 10, 0, 60, 10][i], bft: [4, 3, 2, 2, 5, 3][i] }));
[["Άργος", 14, 0.6], ["Ναύπλιο", 15, 0], ["Λυγουριό", 13, 0], ["Κρανίδι", 16, 1.2]].forEach(([place, t, pr]) =>
  wd.run(place, JSON.stringify({ feels: t - 3, precip: pr, is_day: 1, wind_bft: 4, wind_dir: 20, humidity: 82, pop_today: 80,
    sunrise: "07:21", sunset: "17:09", sea: place === "Ναύπλιο" ? { temp: 17.8, wave: 0.6 } : undefined,
    air: { aqi: place === "Άργος" ? 72 : 35, pm10: 40, dust: place === "Άργος" ? 130 : 10 },
    hours: hrs(t, pr ? 61 : 3), days: dys(t + 2) }), iso(0)));
const fu = sqlite.prepare("INSERT INTO fuel VALUES (?,?,?,?,?,?,?)");
for (let i = 0; i < 8; i++) fu.run(new Date(Date.now() - i * 86400e3).toISOString().slice(0, 10), 1.749 + i * 0.003, 1.95, 1.52 - i * 0.002, 1.04, 1.712, 1.49);
const ge = sqlite.prepare("INSERT INTO geo VALUES (?,?,?,?)");
[["Άργος", 37.633, 22.73], ["Ναύπλιο", 37.567, 22.802], ["Λυγουριό", 37.615, 23.035], ["Κρανίδι", 37.38, 23.16],
 ["Τολό", 37.52, 22.86], ["Νέα Κίος", 37.585, 22.75]].forEach(([n, a, o]) => ge.run(n, a, o, iso(0)));
const bz = sqlite.prepare("INSERT INTO businesses (name, category, municipality, place, phone, description, approved, featured, created_at) VALUES (?,?,?,?,?,?,1,?,?)");
bz.run("Ταβέρνα Παράδειγμα", "Φαγητό & καφές", "nafplieon", "Τολό", "2752000001", "Ψάρι και μαγειρευτά δίπλα στη θάλασσα.", 1, iso(0));
bz.run("Υδραυλικός Παράδειγμα", "Τεχνίτες", "argous-mykinon", "Άργος", "6900000000", "Επισκευές, θερμοσίφωνες.", 0, iso(0));
const sh = sqlite.prepare("INSERT INTO shows (venue, title, kind, info, date, time, fetched_at) VALUES (?,?,?,?,?,?,?)");
const dayIso = (n) => new Date(Date.now() + n * 86400e3).toISOString().slice(0, 10);
[[0, "cinevalia", "Όβολος", "film", "Ελληνική ταινία, 1ω33", ["21:30"]], [0, "cinevalia", "Υπάρχει και φιλότιμο!", "theatre", "Κωμωδία, 1ω40", ["19:30"]],
 [0, "cine-nafplio", "Άγρια Νύχτα 2", "film", "Περιπέτεια, υπότιτλοι", ["19:00", "21:30"]], [0, "cine-nafplio", "Το Μαγεμένο Βασίλειο", "kids", "Μεταγλωττισμένη", ["16:30"]],
 [1, "cinevalia", "Το σόι της συμφοράς", "film", "Κωμωδία, 1ω38", ["19:30"]], [1, "fougaro", "Κουκλοθέατρο", "kids", "Βιβλιοθήκη", ["12:30"]],
 [215, "aefestival", "Αντιγόνη", "theatre", "Αρχαίο Θέατρο Επιδαύρου", ["21:00"]]]
  .forEach(([d, v, t, k, i, times]) => times.forEach((tm) => sh.run(v, t, k, i, dayIso(d), tm, iso(0))));
sqlite.prepare("INSERT INTO show_images VALUES (?,?,?,?)").run("cine-nafplio", "Άγρια Νύχτα 2", "https://invalid.example/poster.jpg", iso(0)); // fails to load: designed poster stays
// preview only: two events today, for the timeline
{ const t = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens" }).format(new Date());
  ["Παιδικό εργαστήρι στη βιβλιοθήκη", "Χορωδία στην πλατεία Συντάγματος"].forEach((title, k) =>
    ins.run(`today${k}xxxxxxxxx`, `https://example.org/t${k}`, "sample", "παράδειγμα", iso(1), iso(0), title, "Δοκιμαστική εκδήλωση.", "Εκδηλώσεις", "nafplieon", "Ναύπλιο", t)); }
const qk = sqlite.prepare("INSERT INTO quakes VALUES (?,?,?,?,?,?,?)");
[["q1", 0.5, 4.6, 10, 31, "Σεισμός 4,6 — 31 χλμ. νοτιοανατολικά του Κρανιδίου"],
 ["q2", 20, 2.8, 8, 64, "Σεισμός 2,8 — 64 χλμ. βόρεια του Άργους"],
 ["q3", 70, 3.7, 15, 112, "Σεισμός 3,7 — 112 χλμ. νοτίως του Ναυπλίου"]]
  .forEach(([id, h, m, d, km, t]) => qk.run(id, iso(h), m, d, km, t, "https://www.seismicportal.eu/"));

// PREVIEW_ADMIN=1 node dev/preview.mjs  -> /admin works locally with a fake Cloudflare Access login.
const adminEnv = {};
let adminToken = null;
if (process.env.PREVIEW_ADMIN) {
  const { subtle } = globalThis.crypto;
  const kp = await subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
  const jwk = { ...(await subtle.exportKey("jwk", kp.publicKey)), kid: "dev" };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u, ...r) => String(u).includes("/cdn-cgi/access/certs") ? new Response(JSON.stringify({ keys: [jwk] })) : realFetch(u, ...r);
  const b64u = (x) => Buffer.from(x).toString("base64url");
  const h = b64u(JSON.stringify({ alg: "RS256", kid: "dev" }));
  const pl = b64u(JSON.stringify({ aud: ["dev"], iss: "https://dev.cloudflareaccess.com", exp: Date.now() / 1000 + 86400, email: "preview@local" }));
  adminToken = `${h}.${pl}.${b64u(await subtle.sign("RSASSA-PKCS1-v1_5", kp.privateKey, new TextEncoder().encode(`${h}.${pl}`)))}`;
  Object.assign(adminEnv, { ACCESS_TEAM: "dev", ACCESS_AUD: "dev" });
  sqlite.prepare("INSERT INTO tips (created_at, message, area, contact) VALUES (?,?,?,?)").run(iso(1), "Πεσμένο δέντρο στον δρόμο προς Τολό, κλείνει τη μία λωρίδα.", "Τολό", "6900000000");
  sqlite.prepare("INSERT INTO business_leads (created_at, business, name, contact, message) VALUES (?,?,?,?,?)")
    .run(iso(2), "Φούρνος Παράδειγμα", "Μαρία Π.", "owner@example.gr", "Ενδιαφέρομαι για προβολή στο Λυγουριό.");
}

const port = Number(process.argv[2] || 8787);
createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  if (extname(url.pathname)) { // static assets first, like Cloudflare; otherwise the Worker (e.g. /sitemap.xml)
    try {
      const file = readFileSync(join(root, "public", url.pathname));
      const type = { ".css": "text/css", ".svg": "image/svg+xml", ".txt": "text/plain", ".js": "text/javascript",
        ".png": "image/png" }[extname(url.pathname)];
      res.writeHead(200, { "content-type": type || "application/octet-stream" }).end(file);
      return;
    } catch { /* fall through to the Worker */ }
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const headers = { ...req.headers };
  if (adminToken && url.pathname.startsWith("/admin")) { headers["cf-access-jwt-assertion"] = adminToken; headers.origin ||= `http://localhost:${port}`; }
  const init = { method: req.method, headers };
  if (!["GET", "HEAD"].includes(req.method)) init.body = Buffer.concat(chunks);
  const r = await worker.fetch(new Request(url, init), { DB, VAPID_PUBLIC_KEY: "BPreviewOnlyNotARealKey", ...adminEnv });
  res.writeHead(r.status, Object.fromEntries(r.headers)).end(await r.text());
}).listen(port, () => console.log(`preview on http://localhost:${port}`));
