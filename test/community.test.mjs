import { test } from "node:test";
import assert from "node:assert/strict";
import { fold, matches, snippet, ISSUE_CATS, cleanPost } from "../src/community.js";

test("fold: case, accents and final sigma", () => {
  assert.equal(fold("Ναύπλιο ΤΟΛΌΣ"), "ναυπλιο τολοσ");
});

test("matches: every word, any order, any accent", () => {
  assert.ok(matches("Φαρμακείο στο Ναύπλιο", "ναυπλιο φαρμακειο"));
  assert.ok(!matches("Φαρμακείο στο Άργος", "ναυπλιο φαρμακειο"));
  assert.ok(!matches("κάτι", ""));
});

test("snippet: around the first hit", () => {
  const s = snippet("α ".repeat(100) + "λακκούβα στην οδό", "λακκουβα", 40);
  assert.ok(s.startsWith("…") && s.includes("λακκούβα"));
});

test("cleanPost: kinds, lengths, coordinates", () => {
  const ok = cleanPost({ kind: "issue", category: ISSUE_CATS[0], title: "Λακκούβα", details: "Μεγάλη λακκούβα στη γωνία", area: "Άργος",
    municipality: "argous-mykinon", lat: "37.63", lon: "22.72" });
  assert.equal(ok.error, undefined);
  assert.equal(ok.post.lat, 37.63);
  assert.match(cleanPost({ kind: "spam" }).error, /είδος/);
  assert.match(cleanPost({ kind: "lost", title: "Σκύλος", details: "λίγο" , municipality: "nafplieon"}).error, /λεπτομέρειες/);
  assert.equal(cleanPost({ kind: "found", title: "Κλειδιά", details: "Βρέθηκαν κλειδιά στην πλατεία", municipality: "nafplieon",
    lat: "99", lon: "22" }).post.lat, null);
});
