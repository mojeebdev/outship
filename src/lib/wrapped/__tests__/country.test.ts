/** Country from a GitHub location: confident or nothing. Run with: npm test */

import assert from "node:assert/strict";
import test from "node:test";

import { countryFromLocation, countryName } from "../country";

const code = (location: string | null) => countryFromLocation(location)?.code ?? null;

test("country names, aliases, flags and big cities", () => {
  assert.equal(code("Lagos, Nigeria"), "NG");
  assert.equal(code("Lagos Nigeria"), "NG");
  assert.equal(code("Lagos"), "NG");
  assert.equal(code("🇳🇬"), "NG");
  assert.equal(code("Abuja 🇳🇬"), "NG");
  assert.equal(code("San Francisco, CA"), "US");
  assert.equal(code("Brooklyn, NY, USA"), "US");
  assert.equal(code("London, UK"), "GB");
  assert.equal(code("Edinburgh, Scotland"), "GB");
  assert.equal(code("Bengaluru, India"), "IN");
  assert.equal(code("São Paulo"), "BR");
  assert.equal(code("Côte d'Ivoire"), "CI");
  assert.equal(code("Kinshasa, DRC"), "CD");
  assert.equal(countryFromLocation("Nairobi, Kenya")?.name, "Kenya");
});

test("anything uncertain gives no country", () => {
  assert.equal(code(null), null);
  assert.equal(code("Earth"), null);
  assert.equal(code("Remote"), null);
  assert.equal(code("CA"), null, "California or Canada: two-letter codes are ignored");
  assert.equal(code("IN"), null);
  assert.equal(code("Atlanta, Georgia"), "US", "the city decides; Georgia alone is ambiguous");
  assert.equal(code("Georgia"), null);
  assert.equal(code("Berlin / London"), null, "two countries: nothing");
  assert.equal(code("Lagos, Portugal"), null, "Lagos is also a Portuguese town: conflicting signals give nothing");
  assert.equal(code("x".repeat(200)), null);
});

test("names for codes", () => {
  assert.equal(countryName("ng"), "Nigeria");
  assert.equal(countryName("zz"), null);
});
