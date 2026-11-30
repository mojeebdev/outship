// A signed-in builder hides or shows their own Outship Wrapped wrap, or
// removes their country from country ranks
// (spec §3.4, DECISIONS.md). Only ever their own login, from their session;
// same-site requests only. Hidden wraps disappear from pages, cards and
// boards by name, and keep counting towards ranks anonymously.

import { getCloudflareContext } from "@opennextjs/cloudflare";

import { getCurrentBuilder } from "@/lib/auth/current-builder";
import { setCountryOptOut, setHidden } from "@/lib/wrapped/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || new URL(origin).host !== new URL(request.url).host) return new Response("forbidden", { status: 403 });

  const builder = await getCurrentBuilder().catch(() => null);
  if (!builder) return new Response("sign in first", { status: 401 });

  const body = (await request.json().catch(() => null)) as { hidden?: unknown; country?: unknown } | null;
  const { env } = await getCloudflareContext({ async: true });
  // { country: false } removes the builder's country from ranks and boards; { country: true } brings it back.
  if (typeof body?.country === "boolean") {
    await setCountryOptOut(env.DB, builder.githubLogin, !body.country);
    return Response.json({ country: body.country });
  }
  if (typeof body?.hidden !== "boolean") return new Response("bad request", { status: 400 });
  const changed = await setHidden(env.DB, builder.githubLogin, body.hidden);
  return Response.json({ hidden: body.hidden, changed });
}
