import test from "node:test";
import assert from "node:assert/strict";
import { looksHuman, refPage } from "../src/visits.js";

const h = (o) => new Headers(o);
const CHROME = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";

test("a real browser opening a page counts", () => {
  assert.ok(looksHuman(h({ "user-agent": CHROME, "accept": "text/html,application/xhtml+xml", "accept-language": "el-GR,el;q=0.9",
    "sec-fetch-mode": "navigate" })));
});

test("bots, scripts and pages fetched without a browser's headers do not count", () => {
  assert.ok(!looksHuman(h({ "user-agent": "Mozilla/5.0 (compatible; AhrefsBot/7.0)", "accept": "text/html", "accept-language": "en" })));
  assert.ok(!looksHuman(h({ "user-agent": "Mozilla/5.0 (compatible; GPTBot/1.2)", "accept": "text/html", "accept-language": "en" })));
  assert.ok(!looksHuman(h({ "user-agent": CHROME, "accept": "*/*" })), "no accept-language");
  assert.ok(!looksHuman(h({ "user-agent": CHROME, "accept": "*/*", "accept-language": "el" })), "not asking for a page");
  assert.ok(!looksHuman(h({ "user-agent": "", "accept": "text/html", "accept-language": "el" })));
  assert.ok(!looksHuman(h({ "user-agent": CHROME, "accept": "text/html", "accept-language": "el", "sec-fetch-mode": "no-cors" })),
    "a background fetch, not a page view");
});

test("the referring page is kept without query string, only for other sites", () => {
  assert.equal(refPage("https://www.facebook.com/groups/argos/posts/123?__cft__=x#y", "argolikes.gr"), "facebook.com/groups/argos/posts/123");
  assert.equal(refPage("https://www.google.com/", "argolikes.gr"), "");
  assert.equal(refPage("https://argolikes.gr/nea", "argolikes.gr"), "");
  assert.equal(refPage("not a url", "argolikes.gr"), "");
});
