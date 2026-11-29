// Share-card images for the Wrapped design review, from real public GitHub
// data. Not indexed, and only reads.

import { renderCardImage, type CardSize } from "@/lib/wrapped/card-image";
import { loadWrap } from "@/lib/wrapped/load";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const requested = url.searchParams.get("size");
  const size: CardSize = requested === "story" || requested === "feed" ? requested : "link";
  const theme = url.searchParams.get("theme") === "paper" ? "paper" : "signal";
  const result = await loadWrap(url.searchParams.get("u") ?? "", request);
  if (!result.ok) return new Response(`no card: ${result.reason}`, { status: result.reason === "rate_limited" ? 429 : 404 });
  return renderCardImage(result.stats, size, theme);
}
