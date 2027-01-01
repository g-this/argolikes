import { test } from "node:test";
import assert from "node:assert/strict";
import { pickStories } from "../src/stories.js";

const wx = { place: "Άργος", temp: 8, label: "Συννεφιά", max: 17, min: 3, code: 3, precip: 0 };
const news = [{ title: "Α", href: "/a" }, { title: "Β", href: "/b" }, { title: "Γ", href: "/c" }, { title: "Δ", href: "/d" }];
const deadlines = [{ title: "Θέση στο γηροκομείο", date: "2027-01-08" }, { title: "Επιδότηση", date: "2027-01-20" }, { title: "Άλλη", date: "2027-02-04" }];
const trips = [{ name: "Καλάβρυτα", place: "Αχαΐα" }, { name: "Λίμνη Δασίου", place: "Αρκαδία" }, { name: "Μαίναλο", place: "Αρκαδία" }, { name: "Τέταρτη", place: "Χ" }];
const base = { wx, news, alerts: [], deadlines, snow: [], trips, today: "2027-01-01" };
const keys = (s) => s.map((x) => x.key);

test("weather and news always; news ends with the two nearest deadlines", () => {
  const s = pickStories(base);
  assert.equal(s[0].key, "kairos");
  assert.equal(s[0].slides[0].big, "8°");
  const n = s.find((x) => x.key === "nea");
  assert.deepEqual(n.slides.map((x) => x.title), ["Α", "Β", "Γ", "Θέση στο γηροκομείο", "Επιδότηση"]);
  assert.equal(n.slides[3].big, "7");
});

test("alerts story only when there are alerts", () => {
  assert.ok(!keys(pickStories(base)).includes("ektakta"));
  const s = pickStories({ ...base, alerts: [{ title: "Σεισμός 4,6", href: "/x" }] });
  assert.deepEqual(keys(s).slice(0, 2), ["kairos", "ektakta"]);
});

test("snow in the mountains beats excursions", () => {
  const s = pickStories({ ...base, snow: [{ name: "Ζήρεια", coming: 12 }] });
  assert.ok(keys(s).includes("xionia") && !keys(s).includes("ekdromes"));
  assert.match(s.find((x) => x.key === "xionia").slides[0].title, /Ζήρεια/);
});

test("fair weather suggests up to three excursions; rain suggests none", () => {
  const fair = pickStories({ ...base, wx: { ...wx, code: 1, max: 15 } });
  assert.equal(fair.find((x) => x.key === "ekdromes").slides.length, 3);
  assert.ok(!keys(pickStories({ ...base, wx: { ...wx, code: 61, precip: 2 } })).includes("ekdromes"));
  assert.ok(!keys(pickStories({ ...base, wx: { ...wx, code: 1, max: 9 } })).includes("ekdromes"));
});

test("today's cinema and theatre: one slide per title with its times", () => {
  const shows = [{ title: "Όβολος", venue: "Cine Valia", time: "19:30" }, { title: "Όβολος", venue: "Cine Valia", time: "21:30" },
    { title: "Άγρια Νύχτα", venue: "Cine Nafplio", time: "19:00" }];
  const s = pickStories({ ...base, shows }).find((x) => x.key === "sinema");
  assert.deepEqual(s.slides.map((x) => [x.title, x.sub]), [["Όβολος", "Cine Valia · 19:30, 21:30"], ["Άγρια Νύχτα", "Cine Nafplio · 19:00"]]);
  assert.ok(!pickStories(base).some((x) => x.key === "sinema"));
});

test("pictures ride along: weather art, trip photos with credit, posters, and a glyph for text slides", () => {
  const s = pickStories({ ...base, wx: { ...wx, code: 1, max: 15, svg: "<svg/>" },
    trips: [{ name: "Καλάβρυτα", place: "Αχαΐα", img: "/img?u=x", credit: "Φωτ.: A" }],
    shows: [{ title: "Όβολος", venue: "Cine Valia", time: "19:30", img: "https://p/1.jpg", credit: "TMDB" }] });
  assert.equal(s[0].slides[0].svg, "<svg/>");
  const t = s.find((x) => x.key === "ekdromes").slides[0];
  assert.deepEqual([t.img, t.credit], ["/img?u=x", "Φωτ.: A"]);
  assert.equal(s.find((x) => x.key === "sinema").slides[0].img, "https://p/1.jpg");
  const n = s.find((x) => x.key === "nea").slides;
  assert.equal(n[0].glyph, "📰");
  assert.equal(n[3].glyph, "⏳");
});
