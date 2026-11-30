// wrapped.outship.dev/sitemap.xml (mapped by worker.js): the landing, how
// ranking works, the leaderboards, and only the wraps that may be indexed
// (claimed, eligible, visible, not empty: DECISIONS.md).

import { getCloudflareContext } from "@opennextjs/cloudflare";

import { boardPath, languageSlug } from "@/components/wrapped/board";
import { WRAP_YEAR } from "@/lib/wrapped/load";
import { WRAPPED_CANONICAL_ORIGIN } from "@/lib/wrapped/routing";
import { boardCountries, boardLanguages, indexableWraps } from "@/lib/wrapped/store";

export const dynamic = "force-dynamic";

const escape = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function GET() {
  const { env } = await getCloudflareContext({ async: true });
  const [languages, countries, wraps] = await Promise.all([
    boardLanguages(env.DB, WRAP_YEAR, 5).catch(() => []),
    boardCountries(env.DB, WRAP_YEAR, 5),
    indexableWraps(env.DB, WRAP_YEAR).catch(() => []),
  ]);
  const urls: { loc: string; lastmod?: string }[] = [
    { loc: `/${WRAP_YEAR}` },
    { loc: "/how-ranking-works" },
    { loc: "/faq" },
    { loc: boardPath(null) },
    ...languages.map((entry) => ({ loc: `/leaderboard/lang/${languageSlug(entry.language)}` })),
    ...countries.map((entry) => ({ loc: boardPath(null, 1, entry.country) })),
    ...wraps.map((wrap) => ({ loc: `/@${wrap.login}/${WRAP_YEAR}`, lastmod: wrap.generatedAt.slice(0, 10) })),
  ];
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url><loc>${escape(`${WRAPPED_CANONICAL_ORIGIN}${url.loc}`)}</loc>${url.lastmod ? `<lastmod>${url.lastmod}</lastmod>` : ""}</url>`).join("\n")}
</urlset>
`;
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
