/** "Attest my 2026 on Base": final years only, one per login, checked onchain. Run with: npm test */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { WRAPPED_ATTESTATION_SCHEMA, decodeWrapAttestationData, encodeWrapAttestationData } from "../../attest/wrapped-typed-data";
import { d1, migratedDb } from "../../__tests__/sqlite-d1";
import { isFinal, wrapFieldsFor, wrapMismatch, yearEnd } from "../attest";
import type { WrapStats } from "../metrics";
import { getWrapAttestation, saveWrapAttestation } from "../store";

const WALLET = "0x1111111111111111111111111111111111111111";
const SCHEMA = "0x" + "ab".repeat(32);
const stats = {
  login: "MojeebDev", year: 2026, contributions: 4071, activeDays: 268, activeShare: 0.8, longestStreak: { days: 18, from: null, to: null },
  releases: { count: 11, atLeast: true }, pullRequestsMerged: 97, pullRequestsMergedElsewhere: 0, substantialNewRepos: 38, cappedVolume: 3000,
  reviews: 0, issuesOpened: 0,
} as unknown as WrapStats;

test("a year is final from 00:00 UTC on January 1", () => {
  assert.equal(new Date(yearEnd(2026)).toISOString(), "2027-01-01T00:00:00.000Z");
  assert.equal(isFinal({ year: 2026, generatedAt: new Date("2026-12-31T23:59:59Z") }), false);
  assert.equal(isFinal({ year: 2026, generatedAt: new Date("2027-01-01T00:00:00Z") }), true);
});

test("the attested fields come from the stored wrap, login lowercased", () => {
  const fields = wrapFieldsFor(stats, "Epic", new Date("2027-01-02T00:00:00Z"), 1_798_900_000);
  assert.equal(fields.githubLogin, "mojeebdev");
  assert.equal(fields.year, 2026);
  assert.equal(fields.contributions, 4071);
  assert.equal(fields.releases, 11);
  assert.equal(fields.asOf, BigInt(1_798_848_000));
  assert.equal(fields.tier, "Epic");
});

test("onchain checks: schema, wallet, login and year must all match", () => {
  const fields = wrapFieldsFor(stats, "", new Date("2027-01-02T00:00:00Z"), 1_798_900_000);
  const onchain = {
    uid: ("0x" + "01".repeat(32)) as `0x${string}`,
    schema: SCHEMA as `0x${string}`,
    recipient: WALLET as `0x${string}`,
    attester: WALLET as `0x${string}`,
    expirationTime: BigInt(0),
    revocationTime: BigInt(0),
    data: encodeWrapAttestationData(fields, "0x12"),
  };
  const expected = { login: "MojeebDev", year: 2026, wallet: WALLET as `0x${string}` };
  assert.equal(wrapMismatch(onchain, expected, SCHEMA), null);
  assert.equal(wrapMismatch(onchain, { ...expected, login: "someone" }, SCHEMA), "attestation is for another GitHub login");
  assert.equal(wrapMismatch(onchain, { ...expected, year: 2027 }, SCHEMA), "attestation is for another year");
  assert.equal(wrapMismatch(onchain, { ...expected, wallet: "0x2222222222222222222222222222222222222222" }, SCHEMA), "recipient isn't your wallet");
  assert.equal(wrapMismatch({ ...onchain, revocationTime: BigInt(1) }, expected, SCHEMA), "attestation was revoked");
  assert.equal(wrapMismatch(onchain, expected, "0x" + "cd".repeat(32)), "not an Outship Wrapped attestation");
  assert.equal(wrapMismatch(onchain, expected, ""), "not an Outship Wrapped attestation", "unconfigured: nothing verifies");
  assert.equal(decodeWrapAttestationData(onchain.data).githubLogin, "mojeebdev");
});

test("one stored attestation per login and year", async () => {
  const db = d1(migratedDb());
  assert.equal(await getWrapAttestation(db, "ada", 2026), null);
  await saveWrapAttestation(db, "Ada", 2026, "0xuid1", WALLET, "0xtx1");
  await saveWrapAttestation(db, "ada", 2026, "0xuid2", WALLET, "0xtx2");
  assert.equal((await getWrapAttestation(db, "ADA", 2026))?.uid, "0xuid1", "the first one stays");
});

test("the schema string is identical in TypeScript and Solidity", () => {
  const solidity = (file: string) => {
    const text = readFileSync(file, "utf8");
    const match = text.match(/string internal constant SCHEMA =\s*((?:"[^"]*"\s*)+);/);
    assert.ok(match, `no SCHEMA in ${file}`);
    return [...match[1].matchAll(/"([^"]*)"/g)].map((part) => part[1]).join("");
  };
  assert.equal(solidity("contracts/script/DeployWrapped.s.sol"), WRAPPED_ATTESTATION_SCHEMA);
  assert.equal(solidity("contracts/test/OutshipWrappedResolver.t.sol"), WRAPPED_ATTESTATION_SCHEMA);
});
