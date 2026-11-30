// The README card SVG. Public URL: wrapped.outship.dev/@login/2026/card.svg,
// mapped here by worker.js (paths with a dot skip the page proxy).

import { loadRank, loadWrap } from "@/lib/wrapped/load";
import { readmeCardSvg } from "@/lib/wrapped/readme-card";

const HEADERS = {
  "Content-Type": "image/svg+xml; charset=utf-8",
  // Fresh enough for a README, and spares GitHub's image proxy from asking on every view.
  "Cache-Control": "public, max-age=3600",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
};

export async function GET(request: Request) {
  const result = await loadWrap(new URL(request.url).searchParams.get("u") ?? "", request);
  if (!result.ok || result.snapshot?.hidden) return new Response("not found", { status: 404, headers: { ...HEADERS, "Content-Type": "text/plain" } });
  return new Response(readmeCardSvg(result.stats, await loadRank(result.snapshot)), { headers: HEADERS });
}
