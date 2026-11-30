/** Outship Wrapped hostname routing. Run with: npm test */

import assert from "node:assert/strict";
import test from "node:test";

import { decideWrappedRoute, isWrappedPath, wrappedBasePathFor, wrappedHref } from "../routing";

const WRAPPED = "wrapped.outship.dev";
const MAIN = "outship.dev";

test("the Wrapped hostname serves /wrapped from its root", () => {
  assert.deepEqual(decideWrappedRoute(WRAPPED, "/"), { kind: "rewrite", pathname: "/wrapped" });
  assert.deepEqual(decideWrappedRoute(WRAPPED, "/2026"), { kind: "rewrite", pathname: "/wrapped/2026" });
  assert.deepEqual(decideWrappedRoute(WRAPPED, "/@ada/2026"), { kind: "rewrite", pathname: "/wrapped/@ada/2026" });
  assert.deepEqual(decideWrappedRoute(`${WRAPPED}:443`, "/go"), { kind: "rewrite", pathname: "/wrapped/go" });
});

test("a bare handle goes to the latest edition, lowercased, keeping the query", () => {
  assert.deepEqual(decideWrappedRoute(WRAPPED, "/@Ada", "?ref=x"), { kind: "redirect", location: "/@ada/2026?ref=x", status: 302 });
  assert.deepEqual(decideWrappedRoute(WRAPPED, "/%40ada/"), { kind: "redirect", location: "/@ada/2026", status: 302 });
});

test("the internal prefix is redirected away on the Wrapped hostname", () => {
  assert.deepEqual(decideWrappedRoute(WRAPPED, "/wrapped/@ada/2026"), { kind: "redirect", location: "/@ada/2026", status: 308 });
  assert.deepEqual(decideWrappedRoute(WRAPPED, "/wrapped"), { kind: "redirect", location: "/", status: 308 });
});

test("outship.dev sends /wrapped to the subdomain and leaves everything else alone", () => {
  assert.deepEqual(decideWrappedRoute(MAIN, "/wrapped/2026", "?ref=x"), {
    kind: "redirect",
    location: "https://wrapped.outship.dev/2026?ref=x",
    status: 308,
  });
  assert.deepEqual(decideWrappedRoute(MAIN, "/@ada"), { kind: "pass" }, "outship profiles are untouched");
  assert.deepEqual(decideWrappedRoute(MAIN, "/wrappedish"), { kind: "pass" });
  assert.deepEqual(decideWrappedRoute("localhost:3000", "/wrapped/2026"), { kind: "pass" });
  assert.equal(isWrappedPath("/wrappedx"), false);
});

test("links resolve against the host they're viewed on", () => {
  assert.equal(wrappedHref(wrappedBasePathFor(WRAPPED), "/@ada/2026"), "/@ada/2026");
  assert.equal(wrappedHref(wrappedBasePathFor("localhost:3000"), "/@ada/2026"), "/wrapped/@ada/2026");
  assert.equal(wrappedHref(wrappedBasePathFor(WRAPPED), "/"), "/");
  assert.equal(wrappedHref(wrappedBasePathFor("localhost:3000"), "/"), "/wrapped");
});
