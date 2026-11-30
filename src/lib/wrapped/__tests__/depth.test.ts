/** Outship Wrapped depth and sign-in return paths. Run with: npm test */

import assert from "node:assert/strict";
import test from "node:test";

import { depthFor, safeReturnPath, signInHref } from "../depth";

test("return paths stay on Wrapped pages of this site", () => {
  assert.equal(safeReturnPath("/wrapped/@ada/2026"), "/wrapped/@ada/2026");
  assert.equal(safeReturnPath("/2026"), "/2026");
  assert.equal(safeReturnPath("/review-2026"), null, "the retired review page is no longer a return path");
  assert.equal(safeReturnPath("//evil.example/2026"), null);
  assert.equal(safeReturnPath("https://evil.example/2026"), null);
  assert.equal(safeReturnPath("/\\evil.example"), null);
  assert.equal(safeReturnPath("/profile"), null, "only Wrapped pages");
  assert.equal(safeReturnPath("/@ada/2026?ref=x"), "/@ada/2026?ref=x", "a public wrap on wrapped.outship.dev");
  assert.equal(safeReturnPath("/@ada/settings"), null);
  assert.equal(safeReturnPath("/wrappedx"), null);
  assert.equal(safeReturnPath(null), null);
  assert.equal(signInHref("/@ada/2026"), "/api/auth/github/login?next=%2F%40ada%2F2026");
  assert.equal(signInHref("https://evil.example"), "/api/auth/github/login");
});

test("depth: signed-in owners get depth, visitors get the invitation", () => {
  const base = { wrapLogin: "Ada", returnPath: "/@ada/2026", privateContributions: 0 };
  assert.deepEqual(depthFor({ ...base, viewerLogin: "ada", source: "SIGNED_IN" }), { kind: "deep_own" });
  assert.deepEqual(depthFor({ ...base, viewerLogin: null, source: "SIGNED_IN" }), { kind: "deep_other" });
  assert.equal(depthFor({ ...base, viewerLogin: "ADA", source: "PUBLIC" }).kind, "refresh");
  assert.equal(depthFor({ ...base, viewerLogin: null, source: "PUBLIC" }).kind, "connect");
  assert.equal(depthFor({ ...base, viewerLogin: null, source: null }).kind, "connect", "not stored yet: still invite");
  assert.deepEqual(depthFor({ ...base, viewerLogin: "bob", source: "PUBLIC" }), { kind: "none" });
  // GitHub already shows their private contributions publicly: signing in adds nothing, so no invitation.
  assert.deepEqual(depthFor({ ...base, viewerLogin: null, source: "PUBLIC", privateContributions: 412 }), { kind: "none" });
});
