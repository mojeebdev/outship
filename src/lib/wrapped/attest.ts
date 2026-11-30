// "Attest my 2026 on Base" (Outship Wrapped, DECISIONS.md: option b). Only a
// finished year, once per login and year, from the owner's own wallet, which
// pays the gas. Outship signs the year's final numbers; the resolver onchain
// (contracts/src/OutshipWrappedResolver.sol) refuses anything else.

import { getAddress, parseEventLogs, type Address, type Hex } from "viem";

import { attestationPublicClient } from "@/lib/attest/chain";
import { clampWrapFields, decodeWrapAttestationData, type WrapAttestationFields } from "@/lib/attest/wrapped-typed-data";
import { EAS_ABI } from "@/lib/web3/eas-abi";
import { EAS_CONTRACT_ADDRESS, WRAPPED_SCHEMA_UID } from "@/lib/web3/eas";
import type { WrapStats } from "./metrics";
import { scoreYear } from "./score";

export const AUTHORIZATION_TTL_SECONDS = 15 * 60;

/** 00:00 UTC on January 1 after `year`: the year's numbers are final from then. */
export function yearEnd(year: number): number {
  return Date.UTC(year + 1, 0, 1);
}

/** A wrap can be attested once its numbers were fetched after the year ended. */
export function isFinal(snapshot: { year: number; generatedAt: Date }): boolean {
  return snapshot.generatedAt.getTime() >= yearEnd(snapshot.year);
}

/** What the attestation will say, built from the stored (final) wrap only. */
export function wrapFieldsFor(stats: WrapStats, tier: string, asOf: Date, deadline: number): WrapAttestationFields {
  return clampWrapFields({
    githubLogin: stats.login,
    year: stats.year,
    score: scoreYear(stats).score,
    tier,
    contributions: stats.contributions,
    activeDays: stats.activeDays,
    longestStreak: stats.longestStreak.days,
    releases: stats.releases?.count ?? 0,
    pullRequestsMerged: stats.pullRequestsMerged ?? 0,
    asOf: BigInt(Math.floor(asOf.getTime() / 1000)),
    deadline: BigInt(deadline),
  });
}

export type OnchainWrapAttestation = { uid: Hex; schema: Hex; recipient: Address; attester: Address; expirationTime: bigint; revocationTime: bigint; data: Hex };

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Does this onchain attestation describe this builder's year, from this wallet? The reason it doesn't, or null. */
export function wrapMismatch(
  onchain: OnchainWrapAttestation,
  expected: { login: string; year: number; wallet: Address },
  schemaUid: string = WRAPPED_SCHEMA_UID,
): string | null {
  if (!schemaUid || !same(onchain.schema, schemaUid)) return "not an Outship Wrapped attestation";
  if (onchain.revocationTime !== BigInt(0)) return "attestation was revoked";
  if (onchain.expirationTime !== BigInt(0)) return "attestation expires";
  if (getAddress(onchain.recipient) !== getAddress(expected.wallet)) return "recipient isn't your wallet";
  if (getAddress(onchain.attester) !== getAddress(expected.wallet)) return "attester isn't your wallet";
  let decoded: ReturnType<typeof decodeWrapAttestationData>;
  try {
    decoded = decodeWrapAttestationData(onchain.data);
  } catch {
    return "attestation data doesn't decode";
  }
  if (decoded.githubLogin !== expected.login.toLowerCase()) return "attestation is for another GitHub login";
  if (decoded.year !== expected.year) return "attestation is for another year";
  return null;
}

export type VerifyWrapResult = { ok: true; uid: Hex } | { ok: false; status: number; error: string; pending?: boolean };

/** Reads the transaction back from Base and checks it. The browser only ever sends a tx hash. */
export async function verifyWrapTx(
  txHash: Hex,
  expected: { login: string; year: number; wallet: Address },
  rpcUrl: string | undefined,
): Promise<VerifyWrapResult> {
  const client = attestationPublicClient(rpcUrl);
  let receipt;
  try {
    receipt = await client.getTransactionReceipt({ hash: txHash });
  } catch {
    return { ok: false, status: 202, pending: true, error: "transaction not found yet" };
  }
  if (receipt.status !== "success") return { ok: false, status: 400, error: "transaction failed onchain" };
  const attested = parseEventLogs({ abi: EAS_ABI, eventName: "Attested", logs: receipt.logs }).find(
    (log) => same(log.address, EAS_CONTRACT_ADDRESS) && same(log.args.schemaUID, WRAPPED_SCHEMA_UID),
  );
  if (!attested) return { ok: false, status: 400, error: "no Outship Wrapped attestation in that transaction" };
  const onchain = await client.readContract({ address: EAS_CONTRACT_ADDRESS, abi: EAS_ABI, functionName: "getAttestation", args: [attested.args.uid] });
  if (onchain.uid !== attested.args.uid) return { ok: false, status: 400, error: "attestation not found onchain" };
  const mismatch = wrapMismatch(onchain, expected);
  return mismatch ? { ok: false, status: 400, error: mismatch } : { ok: true, uid: onchain.uid };
}
