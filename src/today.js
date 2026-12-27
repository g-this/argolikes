// "Τι κάνουμε σήμερα": ideas for today from the weather, the season and what is already on the site.

// Public live cameras in Argolida (links to the provider's page; we never embed or copy the picture).
export const CAMS = [
  { label: "Παραλία Δρεπάνου, Ναύπλιο", provider: "SkylineWebcams", url: "https://www.skylinewebcams.com/webcam/ellada/peloponnese/argolis/drepano-beach.html" },
  { label: "Πανόραμα από Φιχτιά προς Άργος & Ναύπλιο", provider: "SkylineWebcams", url: "https://www.skylinewebcams.com/webcam/ellada/peloponnese/argos/argos-mykines.html" },
];

const rainy = (wx) => wx.code >= 51 || wx.pop >= 60;

// wx: {code, max, pop} for Argos/Nafplio today; events: today's articles; shows: today's films/plays;
// free: free entry at state sites; sea: sea temperature (°C) or null. Returns cards, best first.
export function suggestions({ wx, month, events = [], shows = [], free = false, sea = null }) {
  const out = [];
  for (const e of events.slice(0, 3)) {
    out.push({ kind: "event", icon: "🎉", title: e.title, sub: e.place || "Εκδήλωση σήμερα", href: `/a/${encodeURIComponent(e.id)}` });
  }
  const summer = month >= 6 && month <= 9;
  const wet = wx && rainy(wx);
  const indoor = [];
  if (shows.length) {
    const s = shows[0];
    indoor.push({ kind: "indoor", icon: "🎬", title: `Σινεμά / θέατρο: ${s.title}`, sub: [s.time, s.venue].filter(Boolean).join(" · ") + (shows.length > 1 ? ` · και άλλα ${shows.length - 1}` : ""), href: "/sinema" });
  }
  indoor.push({ kind: free ? "culture" : "indoor", icon: "🏛️", title: free ? "Δωρεάν είσοδος σε μουσεία & αρχαιολογικούς χώρους" : "Μουσείο: Ναύπλιο, Άργος, Μυκήνες",
    sub: "Αρχαιολογικό Ναυπλίου, Πελοποννησιακό Λαογραφικό, Μυκήνες — δείτε ωράρια", href: "/ekdromes#mouseia" });
  if (wet) {
    out.push(...indoor);
    out.push({ kind: "indoor", icon: "☕", title: "Βόλτα στα στεγασμένα της παλιάς πόλης", sub: "Καφές και γλυκό στο Ναύπλιο ή στην αγορά του Άργους", href: "/odigos?k=Φαγητό %26 καφές" });
    return out;
  }
  if (wx && summer && wx.max >= 26) {
    out.push({ kind: "beach", icon: "🏖️", title: "Μέρα για θάλασσα", sub: `Έως ${Math.round(wx.max)}°${sea != null ? ` · θάλασσα ${Math.round(sea)}°` : ""} · δείτε σημαίες και ποιότητα νερού`, href: "/paralies" });
  }
  if (wx && wx.max >= 30) {
    out.push({ kind: "outdoor", icon: "🌅", title: "Βραδινή βόλτα στην Αρβανιτιά ή στο λιμάνι", sub: "Μεσημέρι μέσα: πολλή ζέστη", href: "/kairos" });
  } else {
    out.push({ kind: "outdoor", icon: summer ? "🚶" : "🥾", title: summer ? "Πρωινή βόλτα: Παλαμήδι, Ακροναυπλία" : "Περπάτημα ή εκδρομή κοντά",
      sub: summer ? "Ανεβείτε νωρίς, πριν τη ζέστη" : `Έως ${wx ? Math.round(wx.max) : "–"}° · ιδέες για εκδρομές`, href: summer ? "/ekdromes#mouseia" : "/ekdromes" });
  }
  out.push(...indoor.filter((x) => x.kind === "culture" || x.icon === "🎬"));
  if (month >= 11 || month <= 3) out.push({ kind: "outdoor", icon: "⛷️", title: "Χιόνι στα βουνά", sub: "Μαίναλο, Ζήρεια, Χελμός: χιόνι και κάμερες", href: "/vouna" });
  return out;
}
