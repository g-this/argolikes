import test from "node:test";
import assert from "node:assert/strict";
import { gameToday, HUNTING } from "../src/outdoors.js";
import { upcomingDeadlines } from "../src/useful.js";

test("Sunday 13/12/2026: hare, boar and woodcock allowed; skylark too; quail-only zone period is over", () => {
  const names = gameToday("2026-12-13").map((g) => g.name);
  for (const n of ["Λαγός", "Αγριόχοιρος", "Μπεκάτσα", "Τσίχλες & κότσυφας"]) assert.ok(names.includes(n), n);
  assert.ok(!names.includes("Τρυγόνι"), "turtle dove closes 30/10");
});

test("Monday 14/12/2026: hare and boar (Wed/Sat/Sun only) not allowed", () => {
  const names = gameToday("2026-12-14").map((g) => g.name);
  assert.ok(!names.includes("Λαγός"));
  assert.ok(!names.includes("Αγριόχοιρος"));
  assert.ok(names.includes("Μπεκάτσα"));
});

test("hare closes after 10/1; everything closes after 28/2 on the mainland", () => {
  assert.ok(!gameToday("2027-01-13").some((g) => g.name === "Λαγός"));
  assert.deepEqual(gameToday("2027-03-03"), []);
  assert.equal(HUNTING.end, "2027-02-28");
});

test("deadlines: upcoming only, nearest first, shown from their start date", () => {
  const d = upcomingDeadlines("2026-12-13");
  assert.equal(d[0].date, "2026-12-18");
  assert.ok(d.every((x) => x.date >= "2026-12-13"));
  assert.ok(d.some((x) => x.title.startsWith("Τέλη κυκλοφορίας")));
  assert.ok(!upcomingDeadlines("2027-01-05").some((x) => x.title.startsWith("Τέλη κυκλοφορίας")));
});

test("deadlines window: everything due until the end of the month two months ahead", () => {
  const d = upcomingDeadlines("2026-12-13").map((x) => x.date);
  assert.deepEqual(d, ["2026-12-18", "2026-12-21", "2026-12-22", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-31", "2027-01-31", "2027-02-26"]);
  assert.ok(upcomingDeadlines("2027-02-27").some((x) => x.date === "2027-04-29"));
});

test("Christmas payments: pensions 22/12 and 24/12, ΟΠΕΚΑ 22/12, δώρο", () => {
  const d = upcomingDeadlines("2026-12-13");
  assert.ok(d.some((x) => x.date === "2026-12-22" && x.title.startsWith("Συντάξεις")));
  assert.ok(d.some((x) => x.date === "2026-12-24" && x.title.startsWith("Συντάξεις")));
  assert.ok(d.some((x) => x.date === "2026-12-22" && x.title.startsWith("ΟΠΕΚΑ")));
  assert.ok(d.some((x) => x.title.startsWith("Δώρο Χριστουγέννων")));
});

test("days left in the hunting season counts the last day", async () => {
  const { daysLeft } = await import("../src/outdoors.js");
  assert.equal(daysLeft("2026-12-29", "2027-02-28"), 62);
  assert.equal(daysLeft("2027-02-28", "2027-02-28"), 1);
  assert.equal(daysLeft("2027-03-01", "2027-02-28"), 0);
});
