import { test } from "node:test";
import assert from "node:assert/strict";
import { wxKind, wxIcon, WX_DEFS } from "../src/wxicons.js";

test("wxKind: WMO codes to icon kinds, day and night", () => {
  assert.equal(wxKind(0, 1), "sun");
  assert.equal(wxKind(0, 0), "moon");
  assert.equal(wxKind(2, 1), "sun-cloud");
  assert.equal(wxKind(2, 0), "moon-cloud");
  assert.equal(wxKind(3, 1), "cloud");
  assert.equal(wxKind(45, 1), "fog");
  assert.equal(wxKind(61, 1), "rain");
  assert.equal(wxKind(81, 0), "rain");
  assert.equal(wxKind(73, 1), "snow");
  assert.equal(wxKind(95, 1), "storm");
  assert.equal(wxKind(3, 1, 0.4), "rain");   // overcast but raining now
});

test("wxIcon: sized svg using the shared gradients, hidden from screen readers", () => {
  const s = wxIcon(0, 1, 40);
  assert.match(s, /^<svg [^>]*width="40"/);
  assert.match(s, /aria-hidden="true"/);
  assert.match(s, /url\(#wx-sun\)/);
  assert.match(WX_DEFS, /id="wx-sun"/);
});
