// Share-card images for the Wrapped design review, from real public GitHub
// data. Not indexed, and only reads.

import { renderCardImage, type CardSize } from "@/lib/wrapped/card-image";
import { loadRank, loadWrap } from "@/lib/wrapped/load";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const requested = url.searchParams.get("size");
  const size: CardSize = requested === "story" || requested === "feed" ? requested : "link";
  // Paper is the approved direction (DECISIONS.md); signal stays reachable for comparison.
  const theme = url.searchParams.get("theme") === "signal" ? "signal" : "paper";
  const result = await loadWrap(url.searchParams.get("u") ?? "", request);
  if (!result.ok) return new Response(`no card: ${result.reason}`, { status: result.reason === "rate_limited" || result.reason === "queued" ? 429 : 404 });
  if (result.snapshot?.hidden) return new Response("no card: hidden", { status: 404 });
  return renderCardImage(result.stats, size, theme, await loadRank(result.snapshot));
}
