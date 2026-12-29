// Opening hours for the business guide: typed in the admin as a short line, parsed into minutes per weekday.
// Example: "Δε-Πα 09:00-14:30, 17:30-21:00; Σα 09:00-15:00; Κυ κλειστά". Index 0 = Sunday (as Date.getUTCDay()).

const DAY_KEYS = ["κυ", "δε", "τρ", "τε", "πε", "πα", "σα"];
const SHORT = ["Κυ", "Δε", "Τρ", "Τε", "Πε", "Πα", "Σα"];
const plain = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const toMin = (h, m) => Number(h) * 60 + Number(m);
const hhmm = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

function dayIndex(word) {
  const w = plain(word).slice(0, 2);
  const i = DAY_KEYS.indexOf(w);
  return i;
}

// Returns {0..6: [[from, to], ...]} in minutes (to may pass 1440 for after midnight), or null if nothing parsed.
export function parseHours(text) {
  if (!text) return null;
  const out = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, null]));
  let any = false;
  for (const part of String(text).split(/[;\n]/)) {
    const m = part.trim().match(/^([\p{L}]+)(?:\s*[-–—]\s*([\p{L}]+))?\s*(.*)$/u);
    if (!m) continue;
    let days;
    if (/^καθημεριν|^ολεσ|^κάθε|^καθε/.test(plain(m[1]))) days = [0, 1, 2, 3, 4, 5, 6];
    else {
      const a = dayIndex(m[1]), b = m[2] ? dayIndex(m[2]) : a;
      if (a < 0 || b < 0) continue;
      days = [];
      for (let d = a; ; d = (d + 1) % 7) { days.push(d); if (d === b) break; }
    }
    const rest = m[3];
    const ranges = [...rest.matchAll(/(\d{1,2})[:.](\d{2})\s*[-–—]\s*(\d{1,2})[:.](\d{2})/g)].map(([, h1, m1, h2, m2]) => {
      const from = toMin(h1, m1); let to = toMin(h2, m2);
      if (to <= from) to += 1440;
      return [from, to];
    });
    if (!ranges.length && !/κλειστ/.test(plain(rest))) continue;
    for (const d of days) out[d] = ranges;
    any = true;
  }
  if (!any) return null;
  for (const d of Object.keys(out)) if (out[d] === null) out[d] = [];
  return out;
}

// {open: true, until} or {open: false, next} (next opening today, or null). holiday = use Sunday's hours.
export function openState(hours, dateIso, time, holiday = false) {
  const [y, mo, d] = dateIso.split("-").map(Number);
  const dow = holiday ? 0 : new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
  const now = toMin(...time.split(":"));
  const yesterday = (new Date(Date.UTC(y, mo - 1, d)).getUTCDay() + 6) % 7;
  for (const [from, to] of hours[yesterday] || []) {
    if (to > 1440 && now < to - 1440) return { open: true, until: hhmm(to) };
  }
  for (const [from, to] of hours[dow] || []) {
    if (now >= from && now < to) return { open: true, until: hhmm(to) };
  }
  const later = (hours[dow] || []).find(([from]) => from > now);
  return { open: false, next: later ? hhmm(later[0]) : null };
}

// Groups days with the same hours: "Δε–Πα 09:00–14:30, 17:30–21:00 · Σα 09:00–15:00 · Κυ κλειστά".
export function hoursText(hours) {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const key = (d) => JSON.stringify(hours[d] || []);
  const groups = [];
  for (const d of order) {
    const last = groups[groups.length - 1];
    if (last && last.key === key(d)) last.to = d; else groups.push({ from: d, to: d, key: key(d) });
  }
  return groups.map((g) => {
    const days = g.from === g.to ? SHORT[g.from] : `${SHORT[g.from]}–${SHORT[g.to]}`;
    const r = hours[g.from] || [];
    return `${days} ${r.length ? r.map(([a, b]) => `${hhmm(a)}–${hhmm(b)}`).join(", ") : "κλειστά"}`;
  }).join(" · ");
}

// On-duty pharmacy hours as the Pharmacists' Association publishes them ("08:00 π.μ.–23:00 μ.μ.";
// 08:00–08:00 = 24 hours). Only the first range counts: anything after it is a scraping leftover.
export function dutyHours(text, hhmm) {
  const m = /(\d{1,2}):(\d{2})[^\d]{0,8}?[–-][^\d]{0,3}(\d{1,2}):(\d{2})/.exec(text || "");
  if (!m) return null;
  const pad = (h, mm) => `${String(h).padStart(2, "0")}:${mm}`;
  const from = pad(m[1], m[2]), to = pad(m[3], m[4]);
  const h24 = from === to;
  const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const open = h24 || (hhmm >= from && hhmm < to);
  return { from, to, h24, open, left: open && !h24 ? mins(to) - mins(hhmm) : null };
}
