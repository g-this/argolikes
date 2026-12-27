import { test } from "node:test";
import assert from "node:assert/strict";
import { nextDepartures, dayType } from "../src/bus.js";

const rows = [
  { origin: "Ναύπλιο", destination: "Άργος", times: ["07:00", "14:30", "15:30", "21:00"] },
  { origin: "Ναύπλιο", destination: "Τολό", times: ["14:45", "18:00"] },
  { origin: "Άργος", destination: "Ναύπλιο", times: ["14:40"] },
];

test("next departures from one origin, soonest first, with minutes", () => {
  assert.deepEqual(nextDepartures(rows, "14:18", { origin: "Ναύπλιο" }, 3), [
    { time: "14:30", minutes: 12, origin: "Ναύπλιο", destination: "Άργος" },
    { time: "14:45", minutes: 27, origin: "Ναύπλιο", destination: "Τολό" },
    { time: "15:30", minutes: 72, origin: "Ναύπλιο", destination: "Άργος" }]);
});

test("one route only, nothing left today", () => {
  assert.deepEqual(nextDepartures(rows, "14:18", { origin: "Ναύπλιο", destination: "Τολό" }, 1)[0].time, "14:45");
  assert.deepEqual(nextDepartures(rows, "22:00", { origin: "Ναύπλιο", destination: "Άργος" }), []);
});

test("dayType: public holidays run the Sunday timetable", () => {
  assert.equal(dayType("2026-12-28"), "weekdays");
  assert.equal(dayType("2026-12-26"), "saturday");
  assert.equal(dayType("2026-12-28", true), "sunday");
});
