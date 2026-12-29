import { test } from "node:test";
import assert from "node:assert/strict";
import { dutyHours } from "../src/business.js";

test("on-duty hours: a range closing the same evening", () => {
  assert.deepEqual(dutyHours("08:00 π.μ.–23:00 μ.μ.", "10:15"), { from: "08:00", to: "23:00", h24: false, open: true, left: 765 });
  assert.equal(dutyHours("08:00 π.μ.–23:00 μ.μ.", "23:30").open, false);
});

test("08:00–08:00 is a 24-hour duty, open overnight too", () => {
  const d = dutyHours("08:00 π.μ.–08:00 π.μ.", "03:00");
  assert.equal(d.h24, true);
  assert.equal(d.open, true);
});

test("scraping leftovers after the range are ignored; nothing usable gives null", () => {
  assert.equal(dutyHours("08:00 π.μ.–23:00 μ.μ. ΔΕΝ ΒΡΕΘΗΚΑΝ ΔΕΔΟΜΕΝΑ Τρίτη, 29 Δεκεμβρίου, 2026 | 08:00 π.μ.–23:00 μ.μ.", "12:00").to, "23:00");
  assert.equal(dutyHours("", "12:00"), null);
  assert.equal(dutyHours("κατόπιν τηλεφώνου", "12:00"), null);
});
