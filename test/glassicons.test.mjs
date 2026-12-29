import { test } from "node:test";
import assert from "node:assert/strict";
import { glassify, glassTile, glassInline } from "../src/glassicons.js";

test("an emoji alone in an icon slot becomes a glass tile", () => {
  const out = glassify('<span class="strip-icon">🚌</span><a class="tile" href="/x"><span>🏖️</span>Παραλίες</a>');
  assert.equal((out.match(/class="gi"/g) || []).length, 2);
  assert.ok(!out.includes("🚌") && !out.includes("🏖"));
  assert.ok(out.includes("Παραλίες"));
});

test("an emoji in text becomes an inline glyph; unknown emoji and attributes stay", () => {
  const out = glassify('<a class="chip" title="🎬 x">🎬 Σινεμά</a><p>★ 4,5 🦄</p><script>var a="🎬"</script>');
  assert.ok(out.includes('class="gi-i"'));
  assert.ok(out.includes('title="🎬 x"'));
  assert.ok(out.includes('var a="🎬"'));
  assert.ok(out.includes("★ 4,5 🦄"));
});

test("variation selector forms map the same", () => {
  assert.ok(glassTile("⚠"));
  assert.ok(glassTile("⚠️"));
  assert.equal(glassInline("🦄"), null);
});

test("an empty state gets a picture instead of bare text", () => {
  const out = glassify('<p class="empty">Δεν υπάρχουν αγγελίες.</p>');
  assert.ok(/<p class="empty"><span class="empty-icon"><svg class="gi"/.test(out), out.slice(0, 120));
  assert.ok(out.includes("Δεν υπάρχουν αγγελίες."));
});
