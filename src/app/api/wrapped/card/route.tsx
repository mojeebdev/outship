// Outship Wrapped share cards and link previews: story (1080×1920), feed
// (1080×1080) and link (1200×630), from real data only. An API path so the
// same URL works on wrapped.outship.dev, outship.dev and previews alike.

import { renderCardImage, type CardSize } from "@/lib/wrapped/card-image";
import { loadRank, loadWrap } from "@/lib/wrapped/load";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const requested = url.searchParams.get("size");
  const size: CardSize = requested === "story" || requested === "feed" ? requested : "link";
  const result = await loadWrap(url.searchParams.get("u") ?? "", request);
  if (!result.ok) return new Response(`no card: ${result.reason}`, { status: result.reason === "rate_limited" || result.reason === "queued" ? 429 : 404 });
  if (result.snapshot?.hidden) return new Response("no card: hidden", { status: 404 });
  return renderCardImage(result.stats, size, "paper", await loadRank(result.snapshot), result.snapshot?.generatedAt ?? null);
}
