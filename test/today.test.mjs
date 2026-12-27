import { test } from "node:test";
import assert from "node:assert/strict";
import { suggestions, CAMS } from "../src/today.js";

const base = { month: 7, events: [], shows: [], free: false, sea: null };

test("rain: indoor ideas first, no beach", () => {
  const s = suggestions({ ...base, wx: { code: 63, max: 22, pop: 90 }, shows: [{ title: "Ταινία", time: "21:00", venue: "Cinevalia" }] });
  assert.equal(s[0].kind, "indoor");
  assert.ok(!s.some((x) => x.kind === "beach"));
  assert.ok(s.some((x) => x.href === "/sinema"));
});

test("hot summer day: beach, with sea temperature", () => {
  const s = suggestions({ ...base, wx: { code: 0, max: 31, pop: 0 }, sea: 25 });
  assert.equal(s[0].kind, "beach");
  assert.match(s[0].sub, /25°/);
});

test("events today come first, whatever the weather", () => {
  const s = suggestions({ ...base, wx: { code: 0, max: 31, pop: 0 }, events: [{ title: "Συναυλία", id: "x1", place: "Ναύπλιο" }] });
  assert.equal(s[0].kind, "event");
});

test("mild winter day: walk or excursion, free museums noted", () => {
  const s = suggestions({ ...base, month: 1, wx: { code: 2, max: 15, pop: 10 }, free: true });
  assert.ok(s.some((x) => x.kind === "outdoor"));
  assert.ok(s.some((x) => x.kind === "culture" && /Δωρεάν/.test(x.title)));
  assert.ok(!s.some((x) => x.kind === "beach"));
});

test("cams: only real, labelled links", () => {
  assert.ok(CAMS.length >= 2 && CAMS.every((c) => /^https:\/\//.test(c.url) && c.label));
});
