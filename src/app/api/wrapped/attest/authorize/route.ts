// "Attest my 2026 on Base", step one: outship signs the signed-in builder's
// final year, built only from the stored wrap, and returns schema data their
// wallet submits to EAS. The resolver onchain refuses anything else.

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getAddress, isAddress, zeroHash, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";

import { attestationChain } from "@/lib/attest/chain";
import { encodeWrapAttestationData, wrapTypedData } from "@/lib/attest/wrapped-typed-data";
import { getCurrentBuilder } from "@/lib/auth/current-builder";
import { consumeRateLimit } from "@/lib/rate-limit";
import { WRAPPED_RESOLVER_ADDRESS, WRAPPED_SCHEMA_UID, isWrappedAttestationConfigured } from "@/lib/web3/eas";
import { AUTHORIZATION_TTL_SECONDS, isFinal, wrapFieldsFor, yearEnd } from "@/lib/wrapped/attest";
import { loadRank, WRAP_YEAR } from "@/lib/wrapped/load";
import { getSnapshot, getWrapAttestation } from "@/lib/wrapped/store";

export const dynamic = "force-dynamic";

const PRIVATE_KEY = /^0x[0-9a-fA-F]{64}$/;
const LIMITS = [
  { name: "minute", windowSeconds: 60, max: 6 },
  { name: "day", windowSeconds: 86_400, max: 30 },
] as const;

export async function POST(request: Request) {
  if (!isWrappedAttestationConfigured()) return Response.json({ error: "year attestations aren't live yet" }, { status: 503 });
  const { env } = await getCloudflareContext({ async: true });
  const privateKey = env.OUTSHIP_ATTESTER_PRIVATE_KEY?.trim();
  if (!privateKey || !PRIVATE_KEY.test(privateKey)) return Response.json({ error: "attestations aren't configured" }, { status: 503 });

  const builder = await getCurrentBuilder();
  if (!builder) return Response.json({ error: "not signed in" }, { status: 401 });
  const limit = await consumeRateLimit(builder.id, "wrapped-attest", LIMITS, { failClosed: true });
  if (!limit.allowed) return Response.json({ error: "too many requests, try again shortly" }, { status: 429 });

  const body = (await request.json().catch(() => null)) as { recipient?: unknown } | null;
  const raw = typeof body?.recipient === "string" ? body.recipient : "";
  if (!isAddress(raw, { strict: true })) return Response.json({ error: "recipient must be a checksummed address" }, { status: 400 });
  const recipient = getAddress(raw);

  const snapshot = await getSnapshot(env.DB, builder.githubLogin, WRAP_YEAR).catch(() => null);
  if (!snapshot || snapshot.hidden) return Response.json({ error: "no wrap to attest" }, { status: 404 });
  if (!isFinal(snapshot)) {
    return Response.json({ error: "your year can be attested once it's final", opensAt: new Date(yearEnd(WRAP_YEAR)).toISOString() }, { status: 409 });
  }
  const existing = await getWrapAttestation(env.DB, builder.githubLogin, WRAP_YEAR);
  if (existing) return Response.json({ error: "this year is already attested", attestation: existing }, { status: 409 });

  const rank = await loadRank(snapshot);
  const tier = rank?.status === "ranked" ? (rank.tier?.name ?? "") : "";
  const deadline = Math.floor(Date.now() / 1000) + AUTHORIZATION_TTL_SECONDS;
  const fields = wrapFieldsFor(snapshot.stats, tier, snapshot.generatedAt, deadline);
  const account = privateKeyToAccount(privateKey as Hex);
  const signature = await account.signTypedData(wrapTypedData(attestationChain.id, WRAPPED_RESOLVER_ADDRESS as Hex, recipient, fields));

  return Response.json({
    chainId: attestationChain.id,
    deadline,
    request: {
      schema: WRAPPED_SCHEMA_UID,
      data: { recipient, expirationTime: "0", revocable: false, refUID: zeroHash, data: encodeWrapAttestationData(fields, signature), value: "0" },
    },
  });
}
