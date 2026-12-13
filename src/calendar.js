import { NAMEDAYS } from "./namedays.js";

// Year calendar: public holidays (αργίες), feasts with namedays, school breaks. Computed for any year from
// the Orthodox Easter date, so it needs no yearly update. Dates are "YYYY-MM-DD" strings (Athens calendar).

const iso = (dt) => dt.toISOString().slice(0, 10);
const ymd = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const plus = (s, n) => { const dt = ymd(s); dt.setUTCDate(dt.getUTCDate() + n); return iso(dt); };
const weekday = (s) => ymd(s).getUTCDay(); // 0 = Sunday
const isWeekend = (s) => weekday(s) === 0 || weekday(s) === 6;
const nextWeekday = (s) => { let d = s; while (isWeekend(d)) d = plus(d, 1); return d; };
const prevWeekday = (s) => { let d = s; while (isWeekend(d)) d = plus(d, -1); return d; };
const lastSunday = (y, m) => { let d = iso(new Date(Date.UTC(y, m, 0))); while (weekday(d) !== 0) d = plus(d, -1); return d; };

// Meeus' Julian Easter, moved to the Gregorian calendar (+13 days for 1900–2099).
export function orthodoxEaster(y) {
  const a = y % 4, b = y % 7, c = y % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7;
  const month = Math.floor((d + e + 114) / 31), day = ((d + e + 114) % 31) + 1;
  return plus(iso(new Date(Date.UTC(y, month - 1, day))), 13);
}

// kind: "argia" public holiday · "giorti" feast or remembrance · "topiki" local feast · "sxoleio" school dates
// · "magazia" Sunday with shops open · "allo" other.
// school: true = schools closed that day.
const FIXED = [
  ["01-01", "argia", "Πρωτοχρονιά · Αγίου Βασιλείου", "Βασίλης, Βασιλική"],
  ["01-06", "argia", "Θεοφάνεια", "Φώτης, Φωτεινή, Θεοφάνης"],
  ["01-07", "giorti", "Αγίου Ιωάννη του Προδρόμου", "Γιάννης, Ιωάννα"],
  ["01-17", "giorti", "Αγίου Αντωνίου", "Αντώνης, Αντωνία"],
  ["01-18", "giorti", "Αγίου Αθανασίου", "Θανάσης, Αθανασία"],
  ["01-30", "giorti", "Τριών Ιεραρχών · γιορτή των γραμμάτων", "", true],
  ["02-02", "giorti", "Υπαπαντή του Κυρίου", ""],
  ["02-10", "giorti", "Αγίου Χαραλάμπους", "Χαράλαμπος, Χαρίκλεια"],
  ["03-25", "argia", "Εθνική επέτειος · Ευαγγελισμός", "Βαγγέλης, Ευαγγελία"],
  ["05-05", "giorti", "Αγίας Ειρήνης", "Ειρήνη"],
  ["05-21", "giorti", "Αγίων Κωνσταντίνου και Ελένης", "Κώστας, Ελένη"],
  ["06-29", "giorti", "Αγίων Πέτρου και Παύλου", "Πέτρος, Παύλος"],
  ["07-17", "giorti", "Αγίας Μαρίνας", "Μαρίνα"],
  ["07-20", "giorti", "Προφήτη Ηλία", "Ηλίας"],
  ["07-26", "giorti", "Αγίας Παρασκευής", "Παρασκευή, Βούλα"],
  ["07-27", "giorti", "Αγίου Παντελεήμονος", "Παντελής"],
  ["08-06", "giorti", "Μεταμόρφωση του Σωτήρος", "Σωτήρης"],
  ["08-15", "argia", "Κοίμηση της Θεοτόκου", "Μαρία, Παναγιώτης, Δέσποινα"],
  ["09-08", "giorti", "Γενέθλιο της Θεοτόκου", ""],
  ["09-14", "giorti", "Ύψωση του Τιμίου Σταυρού", "Σταύρος, Σταυρούλα"],
  ["10-26", "giorti", "Αγίου Δημητρίου", "Δημήτρης, Δήμητρα"],
  ["10-28", "argia", "Επέτειος του «Όχι»", ""],
  ["11-08", "giorti", "Ταξιαρχών Μιχαήλ και Γαβριήλ", "Μιχάλης, Γαβριήλ, Άγγελος"],
  ["11-17", "giorti", "Επέτειος του Πολυτεχνείου", "", true],
  ["11-21", "giorti", "Εισόδια της Θεοτόκου", ""],
  ["11-25", "giorti", "Αγίας Αικατερίνης", "Κατερίνα"],
  ["11-30", "giorti", "Αγίου Ανδρέα", "Αντρέας"],
  ["12-04", "giorti", "Αγίας Βαρβάρας", "Βαρβάρα"],
  ["12-06", "giorti", "Αγίου Νικολάου", "Νίκος, Νικολέτα"],
  ["12-12", "giorti", "Αγίου Σπυρίδωνα", "Σπύρος"],
  ["12-24", "giorti", "Παραμονή Χριστουγέννων", ""],
  ["12-25", "argia", "Χριστούγεννα", "Χρήστος, Χριστίνα"],
  ["12-26", "argia", "Σύναξη της Θεοτόκου", ""],
  ["12-27", "giorti", "Αγίου Στεφάνου", "Στέφανος"],
  ["12-31", "giorti", "Παραμονή Πρωτοχρονιάς", ""],
];

// Days after Easter (negative = before).
const MOVABLE = [
  [-59, "giorti", "Τσικνοπέμπτη", ""],
  [-48, "argia", "Καθαρά Δευτέρα", ""],
  [-7, "giorti", "Κυριακή των Βαΐων", ""],
  [-3, "giorti", "Μεγάλη Πέμπτη", ""],
  [-2, "argia", "Μεγάλη Παρασκευή", ""],
  [-1, "giorti", "Μεγάλο Σάββατο", ""],
  [0, "argia", "Πάσχα", "Αναστάσης, Αναστασία"],
  [1, "argia", "Δευτέρα του Πάσχα", ""],
  [5, "giorti", "Ζωοδόχου Πηγής", "Ζωή"],
  [39, "giorti", "Ανάληψη", ""],
  [49, "giorti", "Πεντηκοστή", ""],
  [50, "argia", "Αγίου Πνεύματος", "", "Αργία για Δημόσιο, τράπεζες και σχολεία· όχι υποχρεωτική στον ιδιωτικό τομέα"],
];

// Local feasts of Argolida (patron saints). Nafplio: shops close on 1/2.
const LOCAL = [
  ["02-01", "Ναύπλιο: Αγίου Αναστασίου, πολιούχου", "Τοπική γιορτή· τα καταστήματα του Ναυπλίου μένουν κλειστά"],
  ["05-03", "Άργος: Αγίου Πέτρου, πολιούχου", "Τοπική γιορτή του Άργους"],
];

// Easter-relative namedays (days after Easter).
const EASTER_NAMEDAYS = [
  [-43, ["Θεόδωρος", "Θεοδώρα"]], [-42, ["Ορθοδοξία"]], [-35, ["Γρηγόριος"]], [-8, ["Λάζαρος"]],
  [-7, ["Βάιος", "Βάια", "Δάφνη"]], [0, ["Αναστάσιος", "Αναστασία", "Λάμπρος"]], [2, ["Ραφαήλ", "Νικόλαος", "Ειρήνη"]],
  [5, ["Ζωή", "Πηγή", "Ζήσης"]], [7, ["Θωμάς"]], [50, ["Τριάδα"]],
];

// Everyone celebrating on this day: fixed namedays, Easter-relative ones, and Αγίου Γεωργίου (moves after Easter
// when 23/4 falls before it).
export function namedaysOn(date) {
  const y = Number(date.slice(0, 4)), E = orthodoxEaster(y), md = date.slice(5);
  const george = `${y}-04-23` < E ? plus(E, 1) : `${y}-04-23`;
  const fixed = (NAMEDAYS[md] || []).filter((n) => !(md === "04-23" && george !== date && /^Γε[ωώ]ργ/.test(n)));
  const out = [...fixed];
  if (date === george && !out.some((n) => /^Γε[ωώ]ργ/.test(n))) out.push("Γεώργιος", "Γεωργία");
  for (const [n, names] of EASTER_NAMEDAYS) if (plus(E, n) === date) out.push(...names.filter((x) => !out.includes(x)));
  return out;
}

function yearEntries(y) {
  const E = orthodoxEaster(y), out = [];
  const add = (date, kind, title, names = "", sub = "", school = false) =>
    out.push({ date, kind, title, names, sub, school: school || kind === "argia" });
  for (const [md, kind, title, names, school] of FIXED) add(`${y}-${md}`, kind, title, names, "", school);
  for (const [n, kind, title, names, sub] of MOVABLE) add(plus(E, n), kind, title, names, sub);
  for (const [md, title, sub] of LOCAL) add(`${y}-${md}`, "topiki", title, "", sub);
  // Πρωτομαγιά in Holy Week or on Easter Monday moves, usually to the Tuesday after Easter.
  const may1 = `${y}-05-01`;
  if (may1 >= plus(E, -6) && may1 <= plus(E, 1)) {
    add(may1, "giorti", "Πρωτομαγιά", "", "Η αργία μεταφέρεται, συνήθως την Τρίτη του Πάσχα");
    add(plus(E, 2), "argia", "Πρωτομαγιά (αργία, μεταφέρθηκε από 1/5)");
  } else add(may1, "argia", "Πρωτομαγιά");
  // Αγίου Γεωργίου is celebrated on Easter Monday when 23/4 falls before Easter.
  const george = `${y}-04-23` < E ? plus(E, 1) : `${y}-04-23`;
  add(george, "giorti", "Αγίου Γεωργίου", "Γιώργος, Γεωργία", george !== `${y}-04-23` ? "Μεταφέρεται μετά το Πάσχα" : "");
  // Sundays when shops may open (optional for each shop): first two Sundays of the winter sales (which start on
  // the 2nd Monday of January), Palm Sunday, the Sunday after Black Friday, the two Sundays before Christmas and
  // the last Sunday of the year unless it is a public holiday. Summer-sales Sundays come from announcements.
  const shop = (d, why) => add(d, "magazia", "Ανοιχτά τα καταστήματα", "", `${why} · προαιρετικά, συνήθως 11:00–18:00`);
  let mon = `${y}-01-01`; while (weekday(mon) !== 1) mon = plus(mon, 1);
  const sales = plus(mon, 7);
  shop(plus(sales, 6), "1η Κυριακή χειμερινών εκπτώσεων");
  shop(plus(sales, 13), "2η Κυριακή χειμερινών εκπτώσεων");
  shop(plus(E, -7), "Κυριακή των Βαΐων");
  let fri = iso(new Date(Date.UTC(y, 11, 0))); while (weekday(fri) !== 5) fri = plus(fri, -1);
  shop(plus(fri, 2), "Κυριακή μετά τη Black Friday");
  let xs = `${y}-12-24`; while (weekday(xs) !== 0) xs = plus(xs, -1);
  shop(plus(xs, -7), "Πριν από τα Χριστούγεννα");
  shop(xs, "Πριν από τα Χριστούγεννα");
  const last = lastSunday(y, 12);
  if (last !== `${y}-12-25` && last !== `${y}-12-26` && last > xs) shop(last, "Τελευταία Κυριακή της χρονιάς");
  add(lastSunday(y, 3), "allo", "Αλλαγή ώρας: οι δείκτες μία ώρα μπροστά", "", "03:00 → 04:00");
  add(lastSunday(y, 10), "allo", "Αλλαγή ώρας: οι δείκτες μία ώρα πίσω", "", "04:00 → 03:00");
  // Schools (general rules of the Ministry of Education; the exact days are confirmed each year).
  add(`${y}-12-24`, "sxoleio", "Κλείνουν τα σχολεία για Χριστούγεννα", "", "Ανοίγουν ξανά μετά τα Θεοφάνεια");
  add(nextWeekday(`${y}-01-08`), "sxoleio", "Ανοίγουν τα σχολεία μετά τις γιορτές");
  add(plus(E, -6), "sxoleio", "Κλείνουν τα σχολεία για Πάσχα", "", "Έως την Κυριακή του Θωμά");
  add(nextWeekday(plus(E, 8)), "sxoleio", "Ανοίγουν τα σχολεία μετά το Πάσχα");
  add(prevWeekday(`${y}-06-15`), "sxoleio", "Τελευταία μέρα σε Δημοτικά & Νηπιαγωγεία", "",
    "Γυμνάσια και Λύκεια: λήξη μαθημάτων τέλη Μαΐου και εξετάσεις έως μέσα Ιουνίου, με απόφαση του υπουργείου");
  add(nextWeekday(`${y}-09-11`), "sxoleio", "Αγιασμός: ξεκινά η σχολική χρονιά", "", "Η ακριβής μέρα επιβεβαιώνεται από το υπουργείο");
  return out;
}

// Breaks as [from, to] inclusive, for the school year around `date`.
function breaks(y) {
  const E = orthodoxEaster(y);
  return [[`${y - 1}-12-24`, `${y}-01-07`], [`${y}-12-24`, `${y + 1}-01-07`], [plus(E, -6), plus(E, 7)],
    [plus(prevWeekday(`${y}-06-15`), 1), plus(nextWeekday(`${y}-09-11`), -1)]];
}

export function schoolClosed(date) {
  if (isWeekend(date)) return true;
  const y = Number(date.slice(0, 4));
  if (breaks(y).some(([a, b]) => date >= a && date <= b)) return true;
  return yearEntries(y).some((e) => e.date === date && e.school);
}

const ORDER = { argia: 0, sxoleio: 1, topiki: 2, magazia: 3, giorti: 4, allo: 5 };
export function calendarEntries(from, to) {
  const out = [];
  for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) out.push(...yearEntries(y));
  return out.filter((e) => e.date >= from && e.date <= to)
    .sort((a, b) => a.date.localeCompare(b.date) || ORDER[a.kind] - ORDER[b.kind]);
}
