import test from "node:test";
import assert from "node:assert/strict";
import { orthodoxEaster, calendarEntries, schoolClosed } from "../src/calendar.js";

const find = (list, date, re) => list.find((e) => e.date === date && re.test(e.title));

test("Orthodox Easter", () => {
  assert.equal(orthodoxEaster(2026), "2026-04-12");
  assert.equal(orthodoxEaster(2027), "2027-05-02");
  assert.equal(orthodoxEaster(2028), "2028-04-16");
});

test("public holidays 2027, with movable feasts and the moved Πρωτομαγιά", () => {
  const e = calendarEntries("2027-01-01", "2027-12-31");
  for (const [d, re] of [["2027-01-06", /Θεοφάνεια/], ["2027-03-15", /Καθαρά Δευτέρα/], ["2027-04-30", /Μεγάλη Παρασκευή/],
    ["2027-05-02", /Πάσχα/], ["2027-05-03", /Δευτέρα του Πάσχα/], ["2027-06-21", /Αγίου Πνεύματος/], ["2027-08-15", /Κοίμηση/]]) {
    assert.equal(find(e, d, re)?.kind, "argia", d);
  }
  assert.equal(find(e, "2027-05-04", /Πρωτομαγιά/)?.kind, "argia");
  assert.ok(!find(e, "2027-05-01", /Πρωτομαγιά/) || find(e, "2027-05-01", /Πρωτομαγιά/).kind !== "argia");
  assert.ok(find(e, "2027-05-03", /Γεωργίου/), "Αγίου Γεωργίου moves after Easter when 23/4 falls before it");
});

test("schools: Christmas and Easter breaks, reopening, end of year", () => {
  assert.ok(schoolClosed("2026-12-24") && schoolClosed("2027-01-07"));
  assert.ok(!schoolClosed("2027-01-08"));
  assert.ok(schoolClosed("2027-04-26") && schoolClosed("2027-05-07"));
  assert.ok(!schoolClosed("2027-05-10"));
  assert.ok(schoolClosed("2027-03-15"), "Καθαρά Δευτέρα");
  assert.ok(schoolClosed("2027-01-09"), "weekend");
  const e = calendarEntries("2026-12-01", "2027-07-01");
  assert.ok(find(e, "2026-12-24", /Κλείνουν τα σχολεία/));
  assert.ok(find(e, "2027-01-08", /Ανοίγουν τα σχολεία/));
  assert.ok(find(e, "2027-05-10", /Ανοίγουν τα σχολεία/));
  assert.ok(find(e, "2027-06-15", /Δημοτικά/));
});

test("range is inclusive and sorted", () => {
  const e = calendarEntries("2026-12-13", "2027-12-12");
  assert.ok(e.every((x) => x.date >= "2026-12-13" && x.date <= "2027-12-12"));
  assert.deepEqual(e.map((x) => x.date), [...e.map((x) => x.date)].sort());
  assert.ok(find(e, "2026-12-25", /Χριστούγεννα/));
});

import { namedaysOn } from "../src/calendar.js";

test("full nameday calendar: fixed, Easter-relative and Αγίου Γεωργίου", () => {
  assert.ok(namedaysOn("2027-01-01").includes("Βασίλειος"));
  assert.ok(namedaysOn("2027-12-06").includes("Νικόλαος"));
  assert.ok(namedaysOn("2027-05-02").includes("Αναστάσιος"), "Easter");
  assert.ok(namedaysOn("2027-05-09").includes("Θωμάς"), "Sunday of Thomas");
  assert.ok(namedaysOn("2027-05-03").includes("Γεώργιος"), "George moves to Easter Monday in 2027");
  assert.ok(!namedaysOn("2027-04-23").includes("Γεώργιος"));
  assert.ok(namedaysOn("2028-04-23").includes("Γεώργιος"), "Easter 2028 is 16/4, so 23/4 stays");
});

test("local feasts of Argolida", () => {
  const e = calendarEntries("2027-01-01", "2027-12-31");
  assert.equal(find(e, "2027-05-03", /Άργος/)?.kind, "topiki");
  assert.equal(find(e, "2027-02-01", /Ναύπλιο/)?.kind, "topiki");
});

test("open Sundays for shops: 2026 matches the published list, 2027 follows the same rules", () => {
  const sundays = (y) => calendarEntries(`${y}-01-01`, `${y}-12-31`).filter((e) => e.kind === "magazia").map((e) => e.date);
  assert.deepEqual(sundays(2026), ["2026-01-18", "2026-01-25", "2026-04-05", "2026-11-29", "2026-12-13", "2026-12-20", "2026-12-27"]);
  assert.deepEqual(sundays(2027), ["2027-01-17", "2027-01-24", "2027-04-25", "2027-11-28", "2027-12-12", "2027-12-19"]);
});
