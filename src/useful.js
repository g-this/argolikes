// Static "Χρήσιμα" data. Every number has its source noted; check again before changing.
// Readers can report mistakes to contact@argolikes.gr (shown on the page).

export const PHONES = [
  { group: "Δήμοι", items: [
    { label: "Δήμος Ναυπλιέων", phone: "2752360900" },              // vrisko.gr / travel.gr, checked 2026-12-06
    { label: "Δήμος Ερμιονίδας", phone: "2754360000" },             // Δήμος Ερμιονίδας, προκήρυξη 2021 (sadas-pea.gr)
    { label: "Δήμος Άργους-Μυκηνών — γραμματεία", phone: "2751360000" }, // argos.gov.gr/epikoinonia, checked 2026-12-06
    { label: "Δήμος Επιδαύρου", url: "https://epidavros.gr/municipality/" }, // no verified switchboard number yet
  ] },
  { group: "Δήμος Άργους-Μυκηνών", items: [                         // all: argos.gov.gr (Υπηρεσίες / ΚΕΠ), checked 2026-12-06
    { label: "ΚΕΠ Άργους", phone: "2751360791" },
    { label: "ΚΕΠ Νέας Κίου", phone: "2751051634" },
    { label: "ΚΕΠ Κουτσοποδίου", phone: "2751360925" },
    { label: "ΚΕΠ Μυκηνών", phone: "2751361209" },
    { label: "Πολιτική Προστασία", phone: "2751360758" },
    { label: "ΚΑΠΗ", phone: "2751062093" },
    { label: "Βοήθεια στο Σπίτι", phone: "2751067549" },
    { label: "Κοινωνικό Παντοπωλείο", phone: "2751022755" },
    { label: "Κέντρο Κοινότητας", phone: "2751181390" },
  ] },
  { group: "Αστυνομία", items: [
    { label: "Άμεση δράση", phone: "100" },
    { label: "Αστυνομικό Τμήμα Ναυπλίου", phone: "2752098705" },     // travel.gr, checked 2026-12-06
    { label: "Τουριστική Αστυνομία Ναυπλίου", phone: "2752098728" }, // travel.gr
    { label: "Αστυνομικό Τμήμα Ερμιόνης", phone: "2754031207" },     // greeka.com
    { label: "Αστυνομία Πόρτο Χελίου", phone: "2754021210" },        // greeka.com
  ] },
  { group: "Λιμάνια", items: [
    { label: "Λιμενικό — έκτακτα", phone: "108" },
    { label: "Λιμενικό Ναυπλίου", phone: "2752097728" },             // gtp.gr
    { label: "Λιμενικό Ερμιόνης", phone: "2754031243" },             // greeka.com
    { label: "Λιμενικό Πόρτο Χελίου", phone: "2754053333" },         // greeka.com
  ] },
  { group: "Νερό & ρεύμα", items: [
    { label: "ΔΕΔΔΗΕ — βλάβες ρεύματος", phone: "11500" },
    { label: "ΔΕΥΑ Ερμιονίδας", phone: "2754022945" },               // ΔΕΥΑΕΡ, έγγραφο 22/8/2024 (hellenicparliament.gr)
    { label: "ΔΕΥΑ Ναυπλιέων", url: "https://deyan.gr/" },
    { label: "ΔΕΥΑ Άργους-Μυκηνών — βλάβες", phone: "2751023939" },   // deya-arm.gr/epikoinonia
    { label: "ΔΕΥΑ Άργους-Μυκηνών — καταναλωτές", phone: "2751068278" }, // deya-arm.gr/epikoinonia
  ] },
  { group: "Συγκοινωνίες", items: [
    { label: "ΚΤΕΛ Αργολίδας — εκδοτήριο Ναυπλίου", phone: "2752027323" }, // ktelargolida.gr
    { label: "ΚΤΕΛ Αργολίδας — γραφεία", phone: "2752027423" },            // ktelargolida.gr
  ] },
];

export const TRANSPORT = [
  { label: "ΚΤΕΛ Αργολίδας — δρομολόγια", sub: "Όλες οι ώρες, ανά αφετηρία και ημέρα", url: "/dromologia" },
  { label: "Σιδηρόδρομος (Κόρινθος)", sub: "Hellenic Train — Προαστιακός προς Αθήνα", url: "https://www.hellenictrain.gr/" },
  { label: "Πλοία από Ερμιόνη / Πόρτο Χέλι", sub: "Γραμμές και δρομολόγια", url: "/xrisima#ploia" },
];

// Archaeological sites & museums. Opening hours change by season, so we link to the official page.
export const SITES = [
  { name: "Μυκήνες — αρχαιολογικός χώρος & μουσείο", place: "Μυκήνες" },
  { name: "Ασκληπιείο & θέατρο Επιδαύρου", place: "Λυγουριό" },
  { name: "Τίρυνθα — αρχαιολογικός χώρος", place: "Τίρυνθα" },
  { name: "Παλαμήδι", place: "Ναύπλιο" },
  { name: "Αρχαιολογικό Μουσείο Ναυπλίου", place: "Ναύπλιο" },
  { name: "Αρχαιολογικό Μουσείο Άργους", place: "Άργος" },
  { name: "Αρχαίο θέατρο Άργους", place: "Άργος" },
];
export const SITES_URL = "https://odysseus.culture.gr/";

// Free entry to state sites & museums (ΥΑ 117624, ΦΕΚ Β 1968/29.03.2024, as reported):
// 1st and 3rd Sunday Nov–Mar, 6/3, 25/3, 18/4, 18/5, 28/10, last weekend of September.
export function freeEntry(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const fixed = ["03-06", "03-25", "04-18", "05-18", "10-28"].includes(iso.slice(5));
  const sundayN = Math.ceil(d / 7);
  const winterSunday = dow === 0 && (m >= 11 || m <= 3) && (sundayN === 1 || sundayN === 3);
  const lastSunSept = 30 - new Date(Date.UTC(y, 8, 30)).getUTCDay();  // last Sunday of September
  const septWeekend = m === 9 && (d === lastSunSept || d === lastSunSept - 1);
  return fixed || winterSunday || septWeekend;
}

export function nextFreeEntry(iso) {
  let [y, m, d] = iso.split("-").map(Number);
  for (let i = 0; i < 400; i++) {
    const day = new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10);
    if (freeEntry(day)) return day;
  }
  return null;
}

// Λαϊκές αγορές: only days we could confirm. Others: readers can send them (/steile).
export const MARKETS = [
  { town: "Άργος", days: "Τετάρτη & Σάββατο", where: "Κοντά στη Δημοτική Αγορά" },
  { town: "Ναύπλιο", days: "Τετάρτη & Σάββατο", where: "Οδός 25ης Μαρτίου και Λεωφ. Κύπρου" },
];

// Εορταστικό ωράριο Χριστουγέννων 2026: Sundays shops may open (national framework, as reported).
// Weekday hours are set by each local trade association.
export const HOLIDAY_HOURS = {
  from: "2026-12-01", to: "2027-01-06",
  days: [
    ["2026-12-13", "Κυριακή", "11:00–16:00"], ["2026-12-20", "Κυριακή", "11:00–18:00"],
    ["2026-12-25", "Χριστούγεννα", "Αργία"], ["2026-12-26", "Σύναξη Θεοτόκου", "Αργία"],
    ["2026-12-27", "Κυριακή", "11:00–18:00"], ["2027-01-01", "Πρωτοχρονιά", "Αργία"], ["2027-01-06", "Θεοφάνεια", "Αργία"],
  ],
};

// Ferries from Ermionida. Timetables change by season and weather, so we link to a live timetable.
export const FERRIES = {
  routes: ["Πόρτο Χέλι ↔ Σπέτσες, Ύδρα, Πόρος, Πειραιάς", "Ερμιόνη ↔ Ύδρα, Πόρος, Σπέτσες, Πειραιάς"],
  operators: "Hellenic Seaways, Magic Sea Ferries και άλλοι",
  links: [
    { label: "Δρομολόγια από Πόρτο Χέλι", url: "https://openferry.com/el/destinations/greece/porto-heli" },
    { label: "Hellenic Seaways", url: "https://www.hellenicseaways.gr/" },
  ],
};

// ---------- Προθεσμίες & πληρωμές (σταθερό ημερολόγιο) ----------
// kind "πληρωμή" = money people receive; anything people must do or pay by a date is a "προθεσμία"/"δήλωση".
// Known dates from ΑΑΔΕ decisions; each shows once it falls before the end of the month two months ahead
// (from 13/12: everything until end of February) and drops out after its date. Announcements without a fixed
// calendar (new platforms, ΟΠΕΚΑ payments) come from the ingest into the deadlines table.
export const DEADLINES = [
  { date: "2026-12-18", kind: "πληρωμή", title: "Δώρο Χριστουγέννων ανέργων (ΔΥΠΑ)",
    sub: "Από 18/12 στην κάρτα του επιδόματος ανεργίας, χωρίς αίτηση· από 21/12 προπληρωμή επιδομάτων", url: "https://www.dypa.gov.gr/" },
  { date: "2026-12-21", kind: "προθεσμία", title: "Δώρο Χριστουγέννων εργαζομένων",
    sub: "Οι εργοδότες του ιδιωτικού τομέα το πληρώνουν έως 21/12", url: "https://www.gov.gr/" },
  { date: "2026-12-22", kind: "πληρωμή", title: "ΟΠΕΚΑ: επίδομα παιδιού (ΣΤ΄ δόση), Ελάχιστο Εγγυημένο, ενοίκιο, προνοιακά",
    sub: "Στα ΑΤΜ από το απόγευμα της 21/12", url: "https://opeka.gov.gr/" },
  { date: "2026-12-22", kind: "πληρωμή", title: "Συντάξεις Ιανουαρίου: ΟΑΕΕ, ΟΓΑ, ΕΤΑΑ, νέες από 2017, επικουρικές ιδιωτικού",
    sub: "Με την αύξηση του 2027· στα ΑΤΜ από το απόγευμα της προηγούμενης εργάσιμης", url: "https://www.efka.gov.gr/" },
  { date: "2026-12-24", kind: "πληρωμή", title: "Συντάξεις Ιανουαρίου: ΙΚΑ, ΝΑΤ, τράπεζες, ΔΕΗ, ΟΤΕ, Δημόσιο",
    sub: "Στα ΑΤΜ από το απόγευμα της 23/12", url: "https://www.efka.gov.gr/" },
  { date: "2026-12-23", kind: "πληρωμή", title: "Επίδομα θέρμανσης: προκαταβολή",
    sub: "Πίστωση στους δικαιούχους που έκαναν αίτηση στο myΘέρμανση", url: "https://www.aade.gr/" },
  { date: "2026-12-31", kind: "προθεσμία", title: "Τέλη κυκλοφορίας 2027",
    sub: "Πληρωμή μέσω myCAR· από Ιανουάριο πρόστιμο", url: "https://www.aade.gr/teli-kykloforias-horis-kodikoys-taxisnet" },
  { date: "2027-01-31", kind: "δήλωση", title: "Δήλωση Ε9",
    sub: "Για ακίνητα που αποκτήσατε ή μεταβιβάσατε το 2026", url: "https://www.aade.gr/" },
  { date: "2027-02-26", kind: "προθεσμία", title: "ΕΝΦΙΑ 2026: τελευταία δόση",
    sub: "Για όσους πληρώνουν σε 12 δόσεις", url: "https://www.aade.gr/" },
  { date: "2027-04-29", kind: "δήλωση", title: "Επίδομα θέρμανσης: καταχώριση αποδείξεων",
    sub: "Καυσόξυλα, πέλετ και λοιπά καύσιμα (όχι πετρέλαιο και ρεύμα)", url: "https://www.aade.gr/" },
  { date: "2027-05-28", kind: "πληρωμή", title: "Επίδομα θέρμανσης: κύρια πληρωμή",
    sub: "Με βάση τις αγορές της περιόδου", url: "https://www.aade.gr/" },
];

export function upcomingDeadlines(today) {
  const [y, m] = today.split("-").map(Number);
  const horizon = new Date(Date.UTC(y, m + 2, 0)).toISOString().slice(0, 10); // last day of month m+2
  return DEADLINES.filter((d) => d.date >= today && d.date <= horizon).sort((a, b) => a.date.localeCompare(b.date));
}
