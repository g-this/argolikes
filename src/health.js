// Static health contacts. Only numbers checked against a public source are listed.
// Add a phone only after confirming it (e.g. on the hospital/6η ΥΠΕ site).

export const EMERGENCY = [
  { label: "Ενιαίος αριθμός έκτακτης ανάγκης", phone: "112" },
  { label: "ΕΚΑΒ", phone: "166" },
  { label: "Αστυνομία", phone: "100" },
  { label: "Πυροσβεστική", phone: "199" },
  { label: "Λιμενικό", phone: "108" },
];

export const HEALTH = [
  {
    name: "Γενικό Νοσοκομείο Αργολίδας — Νοσηλευτική Μονάδα Άργους",
    municipality: "argous-mykinon",
    address: "Κορίνθου 191, Άργος",
    phone: "2751360100", // source: vrisko.gr hospital-duty listing, checked 2026-12-05
  },
  {
    name: "Γενικό Νοσοκομείο Αργολίδας — Νοσηλευτική Μονάδα Ναυπλίου",
    municipality: "nafplieon",
    address: "Ασκληπιού & Κολοκοτρώνη, Ναύπλιο",
    phone: "2752361100", // source: xo.gr hospital-duty listing, checked 2026-12-05
  },
  {
    name: "Κέντρο Υγείας Λυγουριού",
    municipality: "epidavrou",
    address: "Λυγουριό",
    phone: null, // TODO: confirm phone before adding
  },
  {
    name: "Κέντρο Υγείας Κρανιδίου",
    municipality: "ermionidas",
    address: "Κρανίδι",
    // Source: parliamentary question of 6/4/2026 (hellenicparliament.gr). Remove when renovation ends.
    note: "Από 14/4/2026, λόγω ανακαίνισης, οι υπηρεσίες λειτουργούν προσωρινά στο Περιφερειακό Ιατρείο Ερμιόνης.",
    phone: null, // TODO: confirm phone before adding
  },
];
