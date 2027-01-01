// Front-page stories: weather, alerts, news (with the nearest deadlines), then snow in the mountains or,
// in fair weather, excursions. Inputs are already shaped by the worker; this only decides what to show.
const FAIR = new Set([0, 1, 2, 3]); // clear to overcast, no rain or snow
const daysTo = (today, date) => Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400e3);
const pic = (x) => (x.img ? { img: x.img, credit: x.credit || "" } : {});
const fmt = (iso) => iso.split("-").reverse().slice(0, 2).map(Number).join("/");

export function pickStories({ wx, news = [], alerts = [], deadlines = [], snow = [], trips = [], shows = [], today }) {
  const out = [];
  if (wx) out.push({ key: "kairos", icon: "☁️", label: "Καιρός", color: "blue", slides: [{
    big: `${wx.temp}°`, title: wx.label, sub: `${wx.place} · ${wx.max}° / ${wx.min}°`, href: "/kairos", ...(wx.svg ? { svg: wx.svg } : {}) }] });
  if (alerts.length) out.push({ key: "ektakta", icon: "⚠️", label: "Έκτακτα", color: "red",
    slides: alerts.slice(0, 3).map((a) => ({ title: a.title, sub: a.sub || "Έκτακτο", href: a.href, glyph: "⚠️" })) });
  const dl = deadlines.slice(0, 2).map((d) => {
    const n = daysTo(today, d.date);
    return { big: String(n), title: d.title, sub: `Προθεσμία · ${n === 1 ? "αύριο" : `σε ${n} ημέρες`} · ${fmt(d.date)}`, href: d.href || "/epidomata", glyph: "⏳" };
  });
  const nn = news.slice(0, 3).map((a) => ({ title: a.title, sub: a.sub || "Ειδήσεις", href: a.href, glyph: "📰" }));
  if (nn.length || dl.length) out.push({ key: "nea", icon: "📰", label: "Ειδήσεις", color: "violet", slides: [...nn, ...dl] });
  const films = [];
  for (const x of shows) {
    const g = films.find((f) => f.title === x.title && f.venue === x.venue);
    if (g) g.times.push(x.time); else films.push({ title: x.title, venue: x.venue, times: [x.time], img: x.img, credit: x.credit });
  }
  if (films.length) out.push({ key: "sinema", icon: "🎬", label: "Σινεμά", color: "pink", slides: films.slice(0, 4).map((f) => ({
    title: f.title, sub: `${f.venue} · ${f.times.join(", ")}`, href: "/sinema", glyph: "🎬", ...pic(f) })) });
  if (snow.length) {
    out.push({ key: "xionia", icon: "❄️", label: "Χιόνια", color: "sky", slides: snow.slice(0, 3).map((m) => ({
      title: m.coming ? `Χιόνι έρχεται στο ${m.name}` : `Έχει χιόνι στο ${m.name}`,
      sub: m.coming ? `${String(m.coming).replace(".", ",")} εκ. έως μεθαύριο` : (m.now || "Δείτε τις συνθήκες"), href: "/vouna", glyph: "❄️", ...pic(m) })) });
  } else if (wx && FAIR.has(wx.code) && !(wx.precip > 0) && wx.max >= 12 && trips.length) {
    out.push({ key: "ekdromes", icon: "🧭", label: "Εκδρομές", color: "teal", slides: trips.slice(0, 3).map((t) => ({
      title: t.name, sub: `${t.place} · καλός καιρός για βόλτα`, href: "/ekdromes", glyph: "🧭", ...pic(t) })) });
  }
  return out;
}
