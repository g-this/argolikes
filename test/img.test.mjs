import test from "node:test";
import assert from "node:assert/strict";
import { _test } from "../src/worker.js";

test("the image proxy only fetches Wikimedia Commons files", () => {
  const ok = "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e1/Corinth_Canal_in_Greece.jpg/960px-Corinth_Canal_in_Greece.jpg?utm_source=x";
  assert.equal(_test.imgTarget(ok), ok);
  assert.ok(_test.imgTarget("https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/X.jpg/960px-X.jpg"));
  for (const bad of ["https://evil.example/x.jpg", "http://upload.wikimedia.org/wikipedia/commons/a/ab/X.jpg",
    "https://upload.wikimedia.org.evil.example/x.jpg", "https://upload.wikimedia.org/wikipedia/en/a/ab/X.jpg", "javascript:alert(1)", ""]) {
    assert.equal(_test.imgTarget(bad), null, bad);
  }
});

test("photo URLs on the page go through the proxy", () => {
  assert.equal(_test.photoSrc("https://upload.wikimedia.org/wikipedia/commons/a/ab/X.jpg"),
    "/img?u=" + encodeURIComponent("https://upload.wikimedia.org/wikipedia/commons/a/ab/X.jpg"));
  assert.equal(_test.photoSrc("https://image.tmdb.org/t/p/w342/a.jpg"), "https://image.tmdb.org/t/p/w342/a.jpg");
});
