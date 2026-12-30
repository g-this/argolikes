// Mountains (winter) and excursions in the Peloponnese. Hand-picked; facts from the places' own pages
// and travel guides. Keep it short and factual; links go to the place or a guide about it.

// cams[].img: the camera's latest still as snowreport.gr publishes it (shown with a link to their live player).
// Same keys as ingest/config.py MOUNTAINS (the live snow data comes from there).
export const MOUNTAIN_INFO = [
  {
    key: "mainalo", name: "Χιονοδρομικό Κέντρο Μαινάλου", place: "Οστρακίνα, Αρκαδία · 1.600 μ.",
    distance: "περίπου 90 χλμ. από το Ναύπλιο",
    todo: ["Σκι σε πίστες με 4 αναβατήρες, ιδανικό και για εκμάθηση", "Πίστα για snowtubes και πάρκο για snowmobiles",
      "Ενοικίαση εξοπλισμού και σαλέ", "Ορειβατικό καταφύγιο στο οροπέδιο της Οστρακίνας",
      "Βόλτα στη Βυτίνα και στο Λεβίδι (16 χλμ.)"],
    cams: [
      { label: "Βάση χιονοδρομικού", url: "https://www.snowreport.gr/snowcam/mainalo/aetos.html", img: "https://www.snowreport.gr/snowcam/mainalo/aetos.jpg" },
      { label: "Ακτούρος", url: "https://www.snowreport.gr/snowcam/mainalo/live.html", img: "https://www.snowreport.gr/snowcam/mainalo/current.jpg" }],
    lat: 37.65129, lon: 22.26646,
  },
  {
    key: "kalavryta", name: "Χιονοδρομικό Κέντρο Καλαβρύτων", place: "Χελμός, Αχαΐα · 1.700–2.340 μ.",
    distance: "κοντά στα Καλάβρυτα",
    todo: ["13 πίστες (πράσινες, μπλε, κόκκινες, μαύρες) και 8 αναβατήρες, 25 χλμ. διαδρομών",
      "Snowboard, βόλτες με snowmobile", "Σαλέ με εστιατόριο, ενοικίαση εξοπλισμού και σχολές σκι",
      "Βραδιές σκι συνήθως τα Σάββατα"],
    cams: [
      { label: "Βάση χιονοδρομικού", url: "https://www.snowreport.gr/snowcam/kalavrita/live.html", img: "https://www.snowreport.gr/snowcam/kalavrita/artemis.jpg" },
      { label: "Πανόραμα Χελμού", url: "https://www.snowreport.gr/snowcam/kalavrita/live2.html", img: "https://www.snowreport.gr/snowcam/kalavrita/helmospanorama.jpg" },
      { label: "Ανεράδα", url: "https://www.snowreport.gr/snowcam/kalavrita/anerada.html", img: "https://www.snowreport.gr/snowcam/kalavrita/anerada.jpg" },
      { label: "Πίστα «Χάρος» (meteology)", url: "https://www.meteology.gr/kamera_kalavryta_en.html" },
      { label: "Κάτω Λουσοί", url: "https://www.snowreport.gr/snowcam/kalavrita/katolousoi.html", img: "https://www.snowreport.gr/snowcam/kalavrita/katolousoi.jpg" }],
    lat: 38.00608, lon: 22.19678,
  },
  {
    key: "ziria", name: "Χιονοδρομικό Κέντρο Ζήρειας", place: "Τρίκαλα Κορινθίας · 1.500 μ.",
    distance: "35 χλμ. από το Ξυλόκαστρο",
    todo: ["Μικρός συρόμενος αναβατήρας με δύο πίστες (μία baby), ιδανικό για αρχάριους",
      "Σαλέ, ενοικίαση εξοπλισμού και snowmobile", "Μονοπάτια προς Μικρή και Μεγάλη Ζήρεια και την κοιλάδα της Φλαμπουρίτσας",
      "Λίμνη Δασίου κοντά στο κέντρο", "Φαγητό στα Τρίκαλα Κορινθίας (12 χλμ.)"],
    cams: [
      { label: "Χιονοδρομικό Ζήρειας", url: "https://www.snowreport.gr/snowcam/ziria/live.html", img: "https://www.snowreport.gr/snowcam/ziria/live.jpg" },
      { label: "Πανοραμικά Τρίκαλα Κορινθίας (Windy)", url: "https://www.windy.com/webcams/1349953209" }],
    lat: 37.94633, lon: 22.431,
  },
  {
    key: "vytina", name: "Βυτίνα", place: "Μαίναλο, Αρκαδία · 1.000 μ.",
    distance: "16 χλμ. από το χιονοδρομικό του Μαινάλου",
    todo: ["Ελατόφυτο χωριό για βόλτα και φαγητό, κοντά στο χιονοδρομικό", "Συνδυάζεται με Λεβίδι, Δημητσάνα και Στεμνίτσα"],
    lat: 37.6667, lon: 22.1967,
  },
  {
    key: "dimitsana", name: "Δημητσάνα", place: "Γορτυνία, Αρκαδία · 950 μ.",
    distance: "48 χλμ. από την Τρίπολη",
    todo: ["Υπαίθριο Μουσείο Υδροκίνησης, 2 χλμ. έξω από το χωριό", "Μονοπάτι Δημητσάνα–Στεμνίτσα, εύκολο και για αρχάριους",
      "Λιθόστρωτα σοκάκια, Εκκλησιαστικό Μουσείο και Βιβλιοθήκη"],
    lat: 37.5961, lon: 22.0405,
  },
  {
    key: "taygetos", name: "Ταΰγετος", place: "Λακωνία – Μεσσηνία · κορυφή Προφήτης Ηλίας 2.405 μ.",
    distance: "πρόγνωση στα 1.600 μ.",
    todo: ["Το ψηλότερο βουνό της Πελοποννήσου", "Χειμερινή ορειβασία μόνο με εμπειρία, εξοπλισμό και ενημέρωση για τον καιρό"],
    cams: [],
    lat: 36.95389, lon: 22.35222,
  },
  {
    key: "parnonas", name: "Πάρνωνας", place: "Αρκαδία – Λακωνία · κορυφή Μεγάλη Τούρλα 1.935 μ.",
    distance: "πρόγνωση στα 1.400 μ.",
    todo: ["Ελατοδάση και ορεινά χωριά της Κυνουρίας και της Λακωνίας", "Χειμερινή ορειβασία μόνο με εμπειρία και εξοπλισμό"],
    cams: [],
    lat: 37.106, lon: 22.73,
  },
  {
    key: "erymanthos", name: "Ερύμανθος", place: "Αχαΐα – Ηλεία · κορυφή Ωλενός 2.224 μ.",
    distance: "πρόγνωση στα 1.700 μ.",
    todo: ["Ορεινά χωριά της Αχαΐας κοντά στα Καλάβρυτα", "Χειμερινή ορειβασία μόνο με εμπειρία και εξοπλισμό"],
    cams: [],
    lat: 37.988197, lon: 21.83422,
  },
];

// season: "winter" (shown first November–March), "summer" (first June–September) or "all".
export const EXCURSIONS = [
  {
    name: "Χιονοδρομικό Καλαβρύτων", place: "Χελμός, Αχαΐα", season: "winter", tags: ["⛷️ Σκι", "👨‍👩‍👧 Με παιδιά"],
    text: "Το μεγαλύτερο χιονοδρομικό της Πελοποννήσου, με σχολές σκι για αρχάριους. Χιόνι και καιρός τώρα στη σελίδα «Βουνό & χιόνι».",
    href: "/vouna",
  },
  {
    name: "Οδοντωτός & φαράγγι Βουραϊκού", place: "Καλάβρυτα – Διακοπτό", season: "winter", tags: ["👨‍👩‍👧 Με παιδιά", "🚂 Τρένο"],
    text: "Ο ιστορικός οδοντωτός του 1896 διασχίζει το φαράγγι με σήραγγες και καταρράκτες. Στην Κάτω Ζαχλωρού, βόλτα δίπλα στις γραμμές μέσα στα πλατάνια.",
    url: "https://www.travel.gr/experiences/travel/anakalyptontas-ta-kalavryta-kai-to-fa/",
  },
  {
    name: "Σπήλαιο των Λιμνών", place: "Καστριά, Καλάβρυτα", season: "winter", tags: ["👨‍👩‍👧 Με παιδιά"],
    text: "Σπήλαιο με 13 υπόγειες λίμνες, 17 χλμ. από τα Καλάβρυτα. Τον χειμώνα και την άνοιξη έχει περισσότερο νερό και πέτρινους «καταρράκτες». Ελέγξτε ωράριο πριν πάτε.",
    url: "https://www.travel.gr/experiences/activities/eco-travel/spilaio-limnon-sta-kalavryta-ena-apo-t/",
  },
  {
    name: "Χιονοδρομικό Μαινάλου", place: "Αρκαδία", season: "winter", tags: ["⛷️ Σκι", "👨‍👩‍👧 Με παιδιά"],
    text: "Παιχνίδι στο χιόνι, snowtubes και εκμάθηση σκι, με βόλτα στη Βυτίνα.",
    href: "/vouna",
  },
  {
    name: "Δημητσάνα & Μουσείο Υδροκίνησης", place: "Γορτυνία, Αρκαδία", season: "winter", tags: ["👨‍👩‍👧 Με παιδιά", "🥾 Περπάτημα"],
    text: "Το υπαίθριο μουσείο δείχνει πώς η δύναμη του νερού κινούσε τα παλιά εργαστήρια· πάτε και με τα πόδια από το χωριό. Το μονοπάτι προς Στεμνίτσα είναι εύκολο.",
    url: "https://www.travel.gr/experiences/4-empeiries-gia-oloys-se-4-choria-tis-arka/",
  },
  {
    name: "Λίμνη Δασίου & Τρίκαλα Κορινθίας", place: "Ορεινή Κορινθία", season: "winter", tags: ["🥾 Περπάτημα"],
    text: "Λίμνη κοντά στο χιονοδρομικό της Ζήρειας, μονοπάτια στην κοιλάδα της Φλαμπουρίτσας (Natura 2000) και φαγητό στα Τρίκαλα.",
    url: "https://www.cnn.gr/taksidi/story/163095/xeimerini-apodrasi-stin-oreini-korinthia",
  },
  {
    name: "Φάρμα Άμπελος Βοχαϊκού", place: "Κορινθία", season: "all", tags: ["👨‍👩‍👧 Με παιδιά"],
    text: "Φάρμα με διασωθέντα ζώα που γνωρίζουν τα παιδιά, παιδική χαρά, φουσκωτά και χώρος για μπάλα. Ανοιχτή κάθε Σαββατοκύριακο· τις γιορτές στολίζεται.",
    url: "https://ampelosvochaikou.gr/", phone: "6936721917",
  },
  {
    name: "Railbiking: ποδήλατο στις ράγες", place: "Κακιά Σκάλα, Μέγαρα (στον δρόμο για Κόρινθο)", season: "all", tags: ["👨‍👩‍👧 Με παιδιά", "🚲 Δράση"],
    text: "Ποδηλατοδρεζίνες πάνω στην παλιά γραμμή του τρένου για την Πελοπόννησο, με θέα στον Σαρωνικό. Η βόλτα κρατά 2–2,5 ώρες, για παιδιά από 8 ετών, με οικογενειακές τιμές.",
    url: "https://www.unlimited-adrenaline.gr/railbiking-in-greece/p/en/575", illustrative: true,
  },
  {
    name: "Διώρυγα της Κορίνθου", place: "Ισθμός, Κορινθία", season: "all", tags: ["🚲 Δράση"],
    text: "Η παλιά γέφυρα για θέα και φωτογραφίες, και δραστηριότητες στο κανάλι: διάπλους με καγιάκ ή σανίδα, μπάντζι τζάμπινγκ.",
    url: "https://www.cnn.gr/taksidi/story/142593/o-isthmos-tis-korinthoy-den-einai-mono-mia-dioryga",
  },
  {
    name: "Μέγα Σπήλαιο & Αγία Λαύρα", place: "Καλάβρυτα", season: "all", tags: ["🏛️ Ιστορία"],
    text: "Τα δύο κορυφαία αξιοθέατα της περιοχής των Καλαβρύτων: το μοναστήρι στον βράχο και η μονή της Επανάστασης του 1821.",
    url: "https://www.discovergreece.com/el/mainland/peloponnese/kalavryta",
  },
  {
    name: "Στεμνίτσα", place: "Γορτυνία, Αρκαδία", season: "all", tags: ["🏛️ Ιστορία"],
    text: "Χωριό των αργυροχρυσοχόων: εργαστήρια με τοπικές δημιουργίες και Λαογραφικό Μουσείο με αναπαραστάσεις παλιών εργαστηρίων.",
    url: "https://www.skai.gr/news/travel/oreini-arkadia-grafika-xoria-kai-krymmenoi-thisayroi",
  },
  {
    name: "Ακροκόρινθος & Δερβενάκια", place: "Κορινθία – Αργολίδα", season: "all", tags: ["🏛️ Ιστορία"],
    text: "Το οχυρωμένο κάστρο πάνω από την αρχαία Κόρινθο με απίστευτη θέα, και τα Δερβενάκια με το μνημείο της μάχης του 1822, στον δρόμο για το Άργος.",
    url: "https://www.travel.gr/experiences/akrokorinthos-kai-dervenakia-dyo-yper/",
  },
  {
    name: "Σπήλαιο Φράγχθι", place: "Κοιλάδα, Ερμιονίδα", season: "all", tags: ["👨‍👩‍👧 Με παιδιά", "🥾 Περπάτημα"],
    text: "Προϊστορικό σπήλαιο δίπλα στη θάλασσα. Με μεγαλύτερα παιδιά κατεβαίνετε με μικρή πεζοπορία από τους Φούρνους· με μικρότερα, με καραβάκι από την Κοιλάδα, κατόπιν συνεννόησης με τον Δήμο Ερμιονίδας.",
    phone: "2754360028",
  },
];

// ---------- Ύπαιθρος: κυνήγι, φωτιά, αγροτικά ----------
// Hunting season: from the yearly ΥΠΕΝ decision (new one every August; update these dates then).
export const HUNTING = {
  season: "2026–2027", start: "2026-08-20", end: "2027-02-28", rabbitEnd: "2027-03-10",
  decision: "ΥΠΕΝ/ΔΔΔ/88483/2815 – ΦΕΚ Β΄ 4804/03.08.2026",
  url: "https://www.odigostoupoliti.eu/kynigetiki-periodos-2026-2027-posa-kai-poia-thiramata-epitrepontai-gia-kathe-kynigo/",
};

// Game species for the mainland (Αργολίδα), from the Πίνακας Θηρεύσιμων Ειδών of the same decision.
// days "wss" = only Wednesday, Saturday, Sunday. limit = per hunter per outing ("" = no limit).
// The 20/8–14/9 period applies only in the bird passage zones (ζώνες διάβασης), so it is left out here.
export const GAME = [
  { name: "Λαγός", from: "2026-09-15", to: "2027-01-10", days: "wss", limit: "1" },
  { name: "Αγριόχοιρος", from: "2026-09-15", to: "2027-02-28", days: "wss", limit: "", note: "ομάδες έως 10 κυνηγών" },
  { name: "Αγριοκούνελο", from: "2026-09-15", to: "2027-02-28", limit: "" },
  { name: "Αλεπού", from: "2026-09-15", to: "2027-02-28", limit: "", note: "από 21/1 χωρίς σκύλο" },
  { name: "Μπεκάτσα", from: "2026-09-15", to: "2027-02-28", limit: "10", note: "όχι καρτέρι" },
  { name: "Τσίχλες & κότσυφας", from: "2026-09-15", to: "2027-02-28", limit: "25 συνολικά" },
  { name: "Φάσσα & αγριοπερίστερο", from: "2026-09-15", to: "2027-02-20", limit: "" },
  { name: "Ορτύκι", from: "2026-09-15", to: "2027-02-20", limit: "12", note: "δήλωση κάρπωσης" },
  { name: "Σιταρήθρα", from: "2026-09-15", to: "2027-02-10", limit: "10", note: "δήλωση κάρπωσης" },
  { name: "Πάπιες & φαλαρίδα", from: "2026-09-15", to: "2027-02-10", limit: "12 συνολικά", note: "δήλωση κάρπωσης" },
  { name: "Μπεκατσίνι & καλημάνα", from: "2026-09-15", to: "2027-02-10", limit: "10", note: "δήλωση κάρπωσης" },
  { name: "Φασιανός", from: "2026-09-15", to: "2026-12-31", days: "wss", limit: "1" },
  { name: "Πετροπέρδικα", from: "2026-10-01", to: "2026-12-15", days: "wss", limit: "2", note: "μόνο Ζήρεια, Γαλαξίδι, Φαλακρό" },
  { name: "Τρυγόνι", from: "2026-09-15", to: "2026-10-30", limit: "4", note: "έως να γεμίσει το εθνικό όριο" },
  { name: "Ψαρόνι, καρακάξα, κάργια, κουρούνα", from: "2026-09-15", to: "2027-02-28", limit: "" },
];

// Species that can be hunted on this date (Athens date "YYYY-MM-DD").
export function gameToday(today) {
  const [y, m, d] = today.split("-").map(Number);
  const wss = [0, 3, 6].includes(new Date(Date.UTC(y, m - 1, d)).getUTCDay());
  return GAME.filter((g) => today >= g.from && today <= g.to && (g.days !== "wss" || wss));
}

// Fire season (αντιπυρική περίοδος): 1 May – 31 October every year.
export function fireSeason(today) {
  const md = today.slice(5);
  return md >= "05-01" && md <= "10-31";
}
// Plot clearing reminder (καθαρισμός οικοπέδων): spring, before the fire season.
export function clearingSeason(today) {
  const md = today.slice(5);
  return md >= "03-01" && md <= "06-15";
}

// Words that mark a farming notice (spraying, pests, burning) or a hunting notice in official announcements.
export const FARM_WORDS = /ψεκασ|δακοκτον|ακριδ|μελισσ|φυτοπροστ|αλευρωδ|κλαδεμ|καυση|καψιμο|οπεκεπε|ενιαια αιτηση|ελαιοπαραγ|καλλιεργητ/;
export const HUNT_WORDS = /θηρα|κυνηγ/;

// Days left in a period, today and the last day included (0 once it has ended).
export function daysLeft(today, end) {
  const d = Math.round((Date.parse(end + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 86400e3) + 1;
  return Math.max(0, d);
}
