// Outship Wrapped funnel counts sent from the browser: story completed, rank
// slide reached, share by channel. Daily totals only (WrappedEvent), nothing
// about who. Fixed lists of events and channels; anything else is ignored.

import { getCloudflareContext } from "@opennextjs/cloudflare";

import { clientIdentifier, consumeRateLimit } from "@/lib/rate-limit";
import { countEvent } from "@/lib/wrapped/store";

const EVENTS = new Set(["story_complete", "rank_reached", "share"]);
const CHANNELS = new Set(["", "native", "native-image", "x", "linkedin", "whatsapp", "telegram", "copy", "readme", "download"]);
const TIERS = new Set(["", "Legendary", "Epic", "Rare", "Rising"]);

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { event?: unknown; channel?: unknown; tier?: unknown } | null;
  const event = typeof body?.event === "string" ? body.event : "";
  const channel = typeof body?.channel === "string" ? body.channel : "";
  const tier = typeof body?.tier === "string" ? body.tier : "";
  if (!EVENTS.has(event) || !CHANNELS.has(channel) || !TIERS.has(tier)) return new Response(null, { status: 204 });

  const verdict = await consumeRateLimit(clientIdentifier(request), "wrapped-event", [{ name: "minute", windowSeconds: 60, max: 30 }]);
  if (!verdict.allowed) return new Response(null, { status: 204 });

  const { env } = await getCloudflareContext({ async: true });
  await countEvent(env.DB, event as "share", { channel, tier }).catch(() => undefined);
  return new Response(null, { status: 204 });
}
