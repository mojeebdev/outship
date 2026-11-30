/** Outship Wrapped depth and sign-in return paths. Run with: npm test */

import assert from "node:assert/strict";
import test from "node:test";

import { depthFor, safeReturnPath, signInHref } from "../depth";

test("return paths stay on Wrapped pages of this site", () => {
  assert.equal(safeReturnPath("/review-2026/story?u=ada"), "/review-2026/story?u=ada");
  assert.equal(safeReturnPath("/review-2026"), "/review-2026");
  assert.equal(safeReturnPath("//evil.example/review-2026"), null);
  assert.equal(safeReturnPath("https://evil.example/review-2026"), null);
  assert.equal(safeReturnPath("/\\evil.example"), null);
  assert.equal(safeReturnPath("/profile"), null, "only Wrapped pages");
  assert.equal(safeReturnPath("/@ada/2026?ref=x"), "/@ada/2026?ref=x", "a public wrap on wrapped.outship.dev");
  assert.equal(safeReturnPath("/@ada/settings"), null);
  assert.equal(safeReturnPath("/review-2026-evil"), null);
  assert.equal(safeReturnPath(null), null);
  assert.equal(signInHref("/review-2026/story?u=ada"), "/api/auth/github/login?next=%2Freview-2026%2Fstory%3Fu%3Dada");
  assert.equal(signInHref("https://evil.example"), "/api/auth/github/login");
});

test("depth: signed-in owners get depth, visitors get the invitation", () => {
  const base = { wrapLogin: "Ada", returnPath: "/review-2026/story?u=ada" };
  assert.deepEqual(depthFor({ ...base, viewerLogin: "ada", source: "SIGNED_IN" }), { kind: "deep_own" });
  assert.deepEqual(depthFor({ ...base, viewerLogin: null, source: "SIGNED_IN" }), { kind: "deep_other" });
  assert.equal(depthFor({ ...base, viewerLogin: "ADA", source: "PUBLIC" }).kind, "refresh");
  assert.equal(depthFor({ ...base, viewerLogin: null, source: "PUBLIC" }).kind, "connect");
  assert.equal(depthFor({ ...base, viewerLogin: null, source: null }).kind, "connect", "not stored yet: still invite");
  assert.deepEqual(depthFor({ ...base, viewerLogin: "bob", source: "PUBLIC" }), { kind: "none" });
});
