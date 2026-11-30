// Head-to-head link preview image: /api/wrapped/vs-card?a=<login>&b=<login>.

import { renderVersusImage } from "@/lib/wrapped/card-image";
import { loadWrap } from "@/lib/wrapped/load";
import { compare } from "@/lib/wrapped/versus";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const [a, b] = await Promise.all([loadWrap(url.searchParams.get("a") ?? "", request), loadWrap(url.searchParams.get("b") ?? "", request)]);
  if (!a.ok || !b.ok || a.snapshot?.hidden || b.snapshot?.hidden) return new Response("no card", { status: 404 });
  const result = compare(a.stats, b.stats);
  return renderVersusImage(a.stats, b.stats, result.scoreA, result.scoreB);
}
