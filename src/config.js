// Edit these before going live. Nothing here is secret (the repo is public).
export const SITE = {
  name: "argolikes.gr",                     // site name
  url: "https://argolikes.gr",               // your domain, used for canonical/OG links
  contactEmail: "contact@argolikes.gr",    // shown on Πληροφορίες for corrections/removals; make sure this mailbox exists
  // Provider details required by Greek law (π.δ. 131/2003 άρθρο 4), shown on /oroi. Fill in yours.
  owner: "",       // full name or company name
  address: "",     // postal address
  vat: "",         // ΑΦΜ, if the site is a business activity (paid business guide)
  taxOffice: "",   // ΔΟΥ
  phone: "",       // optional
};

export const MUNICIPALITIES = [
  { slug: "argous-mykinon", name: "Δήμος Άργους-Μυκηνών", short: "Άργος-Μυκήνες", town: "Άργος" },
  { slug: "nafplieon", name: "Δήμος Ναυπλιέων", short: "Ναύπλιο", town: "Ναύπλιο" },
  { slug: "epidavrou", name: "Δήμος Επιδαύρου", short: "Επίδαυρος", town: "Λυγουριό" },
  { slug: "ermionidas", name: "Δήμος Ερμιονίδας", short: "Ερμιονίδα", town: "Κρανίδι" },
];

export const SOURCES = [
  { name: "argolika.gr", url: "https://argolika.gr/" },
  { name: "anagnostis.org", url: "https://www.anagnostis.org/" },
  { name: "argolikeseidhseis.gr", url: "https://www.argolikeseidhseis.gr/" },
  { name: "argolida24.gr", url: "https://argolida24.gr/" },
  { name: "argolidaplanet.com", url: "https://argolidaplanet.com/" },
  { name: "argonafplia.gr", url: "https://www.argonafplia.gr/" },
  { name: "Δήμος Άργους-Μυκηνών", url: "https://argos.gov.gr/" },
  { name: "Δήμος Ναυπλιέων", url: "https://nafplio.gr/" },
  { name: "Δήμος Επιδαύρου", url: "https://epidavros.gr/municipality/" },
  { name: "Δήμος Ερμιονίδας", url: "https://www.ermionida.gr/" },
  { name: "Π.Ε. Αργολίδας", url: "https://www.ppel.gov.gr/" },
  { name: "ΔΕΥΑ Ναυπλιέων", url: "https://deyan.gr/" },
  { name: "ΔΕΥΑ Ερμιονίδας", url: "https://deyaer.wordpress.com/" },
  { name: "ΔΕΥΑ Άργους-Μυκηνών", url: "https://deya-arm.gr/" },
  { name: "ΚΤΕΛ Αργολίδας", url: "https://www.ktelargolida.gr/" },
  { name: "Δ/νση Δευτεροβάθμιας Εκπ. Αργολίδας", url: "https://dide.arg.sch.gr/" },
  { name: "Δ/νση Πρωτοβάθμιας Εκπ. Αργολίδας", url: "https://blogs.sch.gr/dipearg/" },
  { name: "Επιμελητήριο Αργολίδας", url: "https://www.arcci.gr/" },
  { name: "ΑΑΔΕ", url: "https://aade.gr/deltia-typoy-anakoinoseis" },
  { name: "ΟΠΕΚΑ", url: "https://opeka.gov.gr/" },
];

// Cinemas, theatres, cultural venues (keys match ingest/config.py VENUES).
export const VENUES = [
  { key: "cinevalia", name: "Cine Valia", town: "Άργος", type: "Σινεμά & θέατρο", url: "https://www.cinevalia.gr/",
    phone: "6994720566", address: "Χειμερινός: Εθν. Αντιστάσεως & Αγ. Κωνσταντίνου · Θερινός: Ικτίνου 4" },
  { key: "cine-nafplio", name: "Cine Nafplio", town: "Ναύπλιο", type: "Σινεμά", url: "https://www.cine-nafplio.gr/",
    phone: "2752021466", address: "25ης Μαρτίου 2 (χειμερινός) · 25ης Μαρτίου & Κυρηνείας (θερινός)" },
  { key: "fougaro", name: "Φουγάρο", town: "Ναύπλιο", type: "Πολιτιστικό κέντρο", url: "https://fougaro.gr/el/events" },
  { key: "aefestival", name: "Φεστιβάλ Αθηνών Επιδαύρου", town: "Επίδαυρος", type: "Αρχαίο & Μικρό Θέατρο (καλοκαίρι)",
    url: "https://aefestival.gr/" },
  { key: "nafplionfestival", name: "Φεστιβάλ Ναυπλίου", town: "Ναύπλιο", type: "Μουσική (Ιούλιος)",
    url: "https://www.nafplionfestival.gr/" },
  // No online programme: listed with its phone only.
  { key: "star-portoheli", name: "Star Cinema (θερινό)", town: "Πόρτο Χέλι", type: "Θερινό σινεμά (καλοκαίρι)",
    phone: "2754053326" },
];

// Weather points in display order (seats first; the front-page bar uses the first four), with the same
// coordinates as ingest/config.py WEATHER_PLACES, to pick the point nearest to the visitor.
export const WEATHER_POINTS = [
  ["Άργος", 37.6333, 22.7300], ["Ναύπλιο", 37.5675, 22.8017], ["Λυγουριό", 37.6150, 23.0350], ["Κρανίδι", 37.3800, 23.1600],
  ["Κιβέρι", 37.5190, 22.7370], ["Αχλαδόκαμπος", 37.5280, 22.5810], ["Τολό", 37.5200, 22.8600],
  ["Αρχαία Επίδαυρος", 37.6370, 23.1580], ["Πόρτο Χέλι", 37.3220, 23.1450], ["Ερμιόνη", 37.3850, 23.2470],
];
export const WEATHER_ORDER = WEATHER_POINTS.map(([p]) => p);
