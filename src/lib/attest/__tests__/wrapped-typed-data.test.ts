/**
 * The Wrapped year attestation's EIP-712 digest and schema data. The digest
 * below is pinned in contracts/test/OutshipWrappedResolver.t.sol too, so a
 * change on either side fails one of the two suites. Run with: npm test
 */

import assert from "node:assert/strict";
import test from "node:test";
import { privateKeyToAccount } from "viem/accounts";
import { recoverTypedDataAddress } from "viem";

import {
  clampWrapFields,
  decodeWrapAttestationData,
  encodeWrapAttestationData,
  wrapDigest,
  wrapTypedData,
  type WrapAttestationFields,
} from "../wrapped-typed-data";

const RESOLVER = "0x00000000000000000000000000000000000057a2";
const WALLET = "0x1111111111111111111111111111111111111111";
const FIELDS: WrapAttestationFields = {
  githubLogin: "mojeebdev",
  year: 2026,
  score: 758,
  tier: "Epic",
  contributions: 4071,
  activeDays: 268,
  longestStreak: 18,
  releases: 11,
  pullRequestsMerged: 97,
  asOf: BigInt(1_798_761_600),
  deadline: BigInt(1_798_762_500),
};

test("the digest is pinned (same value as the Foundry test)", () => {
  assert.equal(wrapDigest(84_532, RESOLVER, WALLET, FIELDS), PINNED);
});

test("a signature by outship's key recovers to it, for this wallet only", async () => {
  const account = privateKeyToAccount("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
  const typed = wrapTypedData(84_532, RESOLVER, WALLET, FIELDS);
  const signature = await account.signTypedData(typed);
  assert.equal(await recoverTypedDataAddress({ ...typed, signature }), account.address);
  const other = wrapTypedData(84_532, RESOLVER, "0x2222222222222222222222222222222222222222", FIELDS);
  assert.notEqual(await recoverTypedDataAddress({ ...other, signature }), account.address);
});

test("schema data round-trips; values are clamped and the login lowercased", () => {
  const data = encodeWrapAttestationData(FIELDS, "0x1234");
  assert.deepEqual(decodeWrapAttestationData(data), { ...FIELDS, outshipSig: "0x1234" });
  const clamped = clampWrapFields({ ...FIELDS, githubLogin: "MojeebDev", activeDays: 999_999, score: -5 });
  assert.equal(clamped.githubLogin, "mojeebdev");
  assert.equal(clamped.activeDays, 65_535);
  assert.equal(clamped.score, 0);
});

const PINNED = "0x790f1368e19d7aa647967077b34a388230102e4f338486624ba344bbb8ea4118";
