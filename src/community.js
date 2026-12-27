// Readers' posts (lost & found, problems to report) and site search: the parts that need no database.
import { MUNICIPALITIES } from "./config.js";

export const ISSUE_CATS = ["Λακκούβα / δρόμος", "Φωτισμός", "Σκουπίδια", "Νερό / αποχέτευση", "Πεζοδρόμιο / ράμπα",
  "Αδέσποτα", "Πράσινο / κλαδέματα", "Άλλο"];
export const POST_KINDS = { lost: "Χάθηκε", found: "Βρέθηκε", issue: "Πρόβλημα" };

// Lower case, no accents, σ for ς: so "Ναύπλιο" finds "ΝΑΥΠΛΙΟ" and "ναυπλιο".
export const fold = (s) => String(s || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/ς/g, "σ");

export function matches(text, query) {
  const words = fold(query).split(/\s+/).filter((w) => w.length > 1);
  if (!words.length) return false;
  const t = fold(text);
  return words.every((w) => t.includes(w));
}

// A short piece of text around the first word found (same length as the original, so indexes line up).
export function snippet(text, query, n = 160) {
  const t = String(text || "");
  const words = fold(query).split(/\s+/).filter((w) => w.length > 1);
  const ft = fold(t);
  const at = Math.min(...words.map((w) => ft.indexOf(w)).filter((i) => i >= 0), Infinity);
  if (!Number.isFinite(at) || t.length <= n) return t.slice(0, n);
  const start = Math.max(0, at - Math.floor(n / 3));
  return (start ? "…" : "") + t.slice(start, start + n).trim() + (start + n < t.length ? "…" : "");
}

// Checks one submitted post. Returns { post } or { error } (Greek, shown above the form).
export function cleanPost(f) {
  const g = (k, max) => String(f[k] ?? "").trim().slice(0, max);
  const kind = g("kind", 10);
  if (!POST_KINDS[kind]) return { error: "Άγνωστο είδος αναφοράς." };
  const num = (k, lo, hi) => { const v = Number.parseFloat(g(k, 20)); return Number.isFinite(v) && v >= lo && v <= hi ? v : null; };
  const post = {
    kind, category: kind === "issue" ? (ISSUE_CATS.includes(g("category", 40)) ? g("category", 40) : "Άλλο") : g("category", 20) === "pet" ? "pet" : "item",
    title: g("title", 100), details: g("details", 1500), area: g("area", 80),
    municipality: MUNICIPALITIES.some((m) => m.slug === g("municipality", 40)) ? g("municipality", 40) : MUNICIPALITIES[0].slug,
    lat: num("lat", 37.0, 38.0), lon: num("lon", 22.4, 23.6),
    contact_public: kind === "issue" ? "" : g("contact_public", 80), contact_private: g("contact_private", 200),
  };
  if (post.lat === null || post.lon === null) post.lat = post.lon = null;
  if (post.title.length < 3) return { post, error: "Γράψτε έναν σύντομο τίτλο." };
  if (post.details.length < 10) return { post, error: "Γράψτε λίγες λεπτομέρειες (τουλάχιστον μία πρόταση)." };
  return { post };
}
