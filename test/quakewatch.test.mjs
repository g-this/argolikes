import { test } from "node:test";
import assert from "node:assert/strict";
import { coastAlerts, distanceKm } from "../src/quakewatch.js";

const ev = (o) => ({ properties: { unid: "u1", mag: 6.2, depth: 15, lat: 37.0, lon: 23.3, time: "2026-12-27T11:20:05Z", ...o } });

test("distance: Argos–Athens about 100 km", () => {
  const d = distanceKm(37.63, 22.73, 37.98, 23.73);
  assert.ok(d > 90 && d < 100, String(d));
});

test("strong shallow quake near Argolida: one alert with our own text", () => {
  const [a] = coastAlerts([ev()], new Set());
  assert.equal(a.id, "tsunami-u1");
  assert.match(a.title, /Μ6,2/);
  assert.match(a.summary, /112/);
  assert.match(a.summary, /προληπτική/);
});

test("no alert: weak, deep, far, or already sent", () => {
  assert.equal(coastAlerts([ev({ mag: 5.4 })], new Set()).length, 0);
  assert.equal(coastAlerts([ev({ depth: 120 })], new Set()).length, 0);
  assert.equal(coastAlerts([ev({ lat: 35.0, lon: 30.0 })], new Set()).length, 0);
  assert.equal(coastAlerts([ev()], new Set(["tsunami-u1"])).length, 0);
});
