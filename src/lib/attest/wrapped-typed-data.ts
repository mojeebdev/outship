// The EIP-712 message outship signs for "Attest my 2026 on Base" (Outship
// Wrapped), and the schema data that carries it. Pure (viem only), so the node
// tests and the Foundry tests pin the same digest:
// contracts/src/OutshipWrappedResolver.sol rebuilds exactly this struct.
import { decodeAbiParameters, encodeAbiParameters, hashTypedData, type Address, type Hex } from "viem";

export const WRAPPED_ATTESTATION_SCHEMA =
  "string githubLogin,uint16 year,uint16 score,string tier,uint32 contributions,uint16 activeDays," +
  "uint16 longestStreak,uint32 releases,uint32 pullRequestsMerged,uint64 asOf,uint64 deadline,bytes outshipSig";

export const WRAP_TYPED_DATA_TYPES = {
  Wrap: [
    { name: "recipient", type: "address" },
    { name: "attester", type: "address" },
    { name: "githubLogin", type: "string" },
    { name: "year", type: "uint16" },
    { name: "score", type: "uint16" },
    { name: "tier", type: "string" },
    { name: "contributions", type: "uint32" },
    { name: "activeDays", type: "uint16" },
    { name: "longestStreak", type: "uint16" },
    { name: "releases", type: "uint32" },
    { name: "pullRequestsMerged", type: "uint32" },
    { name: "asOf", type: "uint64" },
    { name: "deadline", type: "uint64" },
  ],
} as const;

const SCHEMA_PARAMS = [
  { name: "githubLogin", type: "string" },
  { name: "year", type: "uint16" },
  { name: "score", type: "uint16" },
  { name: "tier", type: "string" },
  { name: "contributions", type: "uint32" },
  { name: "activeDays", type: "uint16" },
  { name: "longestStreak", type: "uint16" },
  { name: "releases", type: "uint32" },
  { name: "pullRequestsMerged", type: "uint32" },
  { name: "asOf", type: "uint64" },
  { name: "deadline", type: "uint64" },
  { name: "outshipSig", type: "bytes" },
] as const;

export type WrapAttestationFields = {
  githubLogin: string;
  year: number;
  score: number;
  tier: string;
  contributions: number;
  activeDays: number;
  longestStreak: number;
  releases: number;
  pullRequestsMerged: number;
  asOf: bigint;
  deadline: bigint;
};

const clamp = (value: number, max: number) => (Number.isFinite(value) ? Math.max(0, Math.min(max, Math.floor(value))) : 0);
export const UINT16_MAX = 65_535;
export const UINT32_MAX = 4_294_967_295;

/** Values as the schema's integer widths can hold them. */
export function clampWrapFields(fields: WrapAttestationFields): WrapAttestationFields {
  return {
    ...fields,
    githubLogin: fields.githubLogin.toLowerCase(),
    year: clamp(fields.year, UINT16_MAX),
    score: clamp(fields.score, UINT16_MAX),
    contributions: clamp(fields.contributions, UINT32_MAX),
    activeDays: clamp(fields.activeDays, UINT16_MAX),
    longestStreak: clamp(fields.longestStreak, UINT16_MAX),
    releases: clamp(fields.releases, UINT32_MAX),
    pullRequestsMerged: clamp(fields.pullRequestsMerged, UINT32_MAX),
  };
}

export function wrapDomain(chainId: number, resolver: Address) {
  return { name: "outship-wrapped", version: "1", chainId, verifyingContract: resolver } as const;
}

export function wrapTypedData(chainId: number, resolver: Address, wallet: Address, fields: WrapAttestationFields) {
  return {
    domain: wrapDomain(chainId, resolver),
    types: WRAP_TYPED_DATA_TYPES,
    primaryType: "Wrap" as const,
    message: { recipient: wallet, attester: wallet, ...fields },
  };
}

export function wrapDigest(chainId: number, resolver: Address, wallet: Address, fields: WrapAttestationFields): Hex {
  return hashTypedData(wrapTypedData(chainId, resolver, wallet, fields));
}

export function encodeWrapAttestationData(fields: WrapAttestationFields, outshipSig: Hex): Hex {
  return encodeAbiParameters(SCHEMA_PARAMS, [
    fields.githubLogin,
    fields.year,
    fields.score,
    fields.tier,
    fields.contributions,
    fields.activeDays,
    fields.longestStreak,
    fields.releases,
    fields.pullRequestsMerged,
    fields.asOf,
    fields.deadline,
    outshipSig,
  ]);
}

export function decodeWrapAttestationData(data: Hex): WrapAttestationFields & { outshipSig: Hex } {
  const [githubLogin, year, score, tier, contributions, activeDays, longestStreak, releases, pullRequestsMerged, asOf, deadline, outshipSig] =
    decodeAbiParameters(SCHEMA_PARAMS, data);
  return { githubLogin, year, score, tier, contributions, activeDays, longestStreak, releases, pullRequestsMerged, asOf, deadline, outshipSig };
}
