// "Attest my 2026 on Base", step two: the browser sends the transaction hash;
// outship reads the attestation back from Base, checks it's this builder's
// year, and records it so the card can link to it.

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getAddress, isAddress, isHash, type Hex } from "viem";

import { getCurrentBuilder } from "@/lib/auth/current-builder";
import { isWrappedAttestationConfigured } from "@/lib/web3/eas";
import { verifyWrapTx } from "@/lib/wrapped/attest";
import { WRAP_YEAR } from "@/lib/wrapped/load";
import { getWrapAttestation, saveWrapAttestation } from "@/lib/wrapped/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isWrappedAttestationConfigured()) return Response.json({ error: "year attestations aren't live yet" }, { status: 503 });
  const builder = await getCurrentBuilder();
  if (!builder) return Response.json({ error: "not signed in" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { txHash?: unknown; wallet?: unknown } | null;
  const txHash = typeof body?.txHash === "string" ? body.txHash : "";
  const wallet = typeof body?.wallet === "string" ? body.wallet : "";
  if (!isHash(txHash) || !isAddress(wallet)) return Response.json({ error: "txHash and wallet are required" }, { status: 400 });

  const { env } = await getCloudflareContext({ async: true });
  const result = await verifyWrapTx(txHash as Hex, { login: builder.githubLogin, year: WRAP_YEAR, wallet: getAddress(wallet) }, env.BASE_RPC_URL);
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status });

  await saveWrapAttestation(env.DB, builder.githubLogin, WRAP_YEAR, result.uid, getAddress(wallet), txHash);
  return Response.json({ attestation: await getWrapAttestation(env.DB, builder.githubLogin, WRAP_YEAR) });
}
