import test from "node:test";
import assert from "node:assert/strict";
import { _test } from "../src/worker.js";

test("snow and the new-year greeting run from 20 Dec to 5 Jan, off from 6 Jan", () => {
  assert.equal(_test.newYear("2026-12-31"), 2027);
  assert.equal(_test.newYear("2027-01-05"), 2027);
  assert.equal(_test.newYear("2027-01-06"), null);
  assert.equal(_test.newYear("2026-12-19"), null);
  assert.equal(_test.newYear("2026-12-20"), 2027);
  assert.equal(_test.newYear("2027-07-01"), null);
});
