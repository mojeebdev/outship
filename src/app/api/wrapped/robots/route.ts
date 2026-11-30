// wrapped.outship.dev/robots.txt (mapped by worker.js).
import { WRAPPED_CANONICAL_ORIGIN } from "@/lib/wrapped/routing";

export function GET() {
  return new Response(`User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /go\n\nSitemap: ${WRAPPED_CANONICAL_ORIGIN}/sitemap.xml\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" },
  });
}
