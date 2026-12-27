import { test } from "node:test";
import assert from "node:assert/strict";
import { parseHours, openState, hoursText } from "../src/business.js";

const H = parseHours("Δε-Πα 09:00-14:30, 17:30-21:00; Σα 09:00-15:00; Κυ κλειστά");

test("parseHours: ranges of days, split shifts, closed days", () => {
  assert.deepEqual(H[1], [[540, 870], [1050, 1260]]);
  assert.deepEqual(H[5], [[540, 870], [1050, 1260]]);
  assert.deepEqual(H[6], [[540, 900]]);
  assert.deepEqual(H[0], []);
  assert.equal(parseHours("άκυρο κείμενο"), null);
});

test("parseHours: every day, past midnight, Greek day names with accents", () => {
  const bar = parseHours("Καθημερινά 19:00-02:00");
  assert.deepEqual(bar[3], [[1140, 1560]]);
  assert.deepEqual(parseHours("Δευτέρα–Τετάρτη 10:00-18:00")[2], [[600, 1080]]);
});

test("openState: open, closes at, opens later", () => {
  // 2026-12-28 is a Monday
  assert.deepEqual(openState(H, "2026-12-28", "10:15"), { open: true, until: "14:30" });
  assert.deepEqual(openState(H, "2026-12-28", "15:00"), { open: false, next: "17:30" });
  assert.deepEqual(openState(H, "2026-12-27", "12:00"), { open: false, next: null }); // Sunday closed
});

test("openState: after midnight counts yesterday's late shift", () => {
  const bar = parseHours("Καθημερινά 19:00-02:00");
  assert.deepEqual(openState(bar, "2026-12-29", "01:30"), { open: true, until: "02:00" });
});

test("openState: a public holiday uses Sunday's hours", () => {
  assert.deepEqual(openState(H, "2026-12-28", "10:15", true), { open: false, next: null });
});

test("hoursText: back to a short line", () => {
  assert.equal(hoursText(H), "Δε–Πα 09:00–14:30, 17:30–21:00 · Σα 09:00–15:00 · Κυ κλειστά");
});
