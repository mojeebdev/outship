// An Outship Wrapped leaderboard page (spec §4.5): server-rendered,
// paginated, indexable, every row linking to its wrap. Unclaimed wraps are
// labelled; hidden ones keep their place without a name.

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

import { jsonLd } from "@/lib/structured-data";
import { WRAP_YEAR } from "@/lib/wrapped/load";
import { WRAPPED_CANONICAL_ORIGIN, wrappedBasePathFor, wrappedHref } from "@/lib/wrapped/routing";
import { countryName } from "@/lib/wrapped/country";
import { BOARD_PAGE_SIZE, boardCountries, boardLanguages, boardPage } from "@/lib/wrapped/store";
import { WrappedFooter, WrappedHeader } from "./site-chrome";

export const languageSlug = (language: string) => encodeURIComponent(language.toLowerCase());

export function boardPath(language: string | null, page = 1, country: string | null = null): string {
  const base = country ? `/leaderboard/country/${country.toLowerCase()}` : language ? `/leaderboard/lang/${languageSlug(language)}` : "/leaderboard";
  return page > 1 ? `${base}?page=${page}` : base;
}

export async function Board({ language, page, country = null }: { language: string | null; page: number; country?: string | null }) {
  const base = wrappedBasePathFor((await headers()).get("host"));
  const { env } = await getCloudflareContext({ async: true });
  const [board, languages, countries] = await Promise.all([
    boardPage(env.DB, WRAP_YEAR, { language, country, page }).catch(() => null),
    boardLanguages(env.DB, WRAP_YEAR).catch(() => []),
    boardCountries(env.DB, WRAP_YEAR),
  ]);
  if (!board) {
    return (
      <div className="wr wrw" data-theme="paper">
        <WrappedHeader base={base} />
        <main className="wrw-doc">
          <h1>Leaderboard</h1>
          <p>The leaderboard isn&apos;t available right now. Nothing is made up in its place.</p>
        </main>
        <WrappedFooter />
      </div>
    );
  }
  const pages = Math.max(1, Math.ceil(board.total / BOARD_PAGE_SIZE));
  if (page > pages) notFound();
  const display = language ? (languages.find((entry) => entry.language.toLowerCase() === language.toLowerCase())?.language ?? language) : null;
  const title = country ? `Builders in ${countryName(country) ?? country.toUpperCase()}` : display ? `${display} builders` : "All builders";

  const structured = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `Outship Wrapped ${WRAP_YEAR} leaderboard: ${title}`,
    numberOfItems: board.total,
    itemListElement: board.rows
      .filter((row) => !row.hidden)
      .map((row) => ({ "@type": "ListItem", position: row.position, url: `${WRAPPED_CANONICAL_ORIGIN}/@${row.login}/${WRAP_YEAR}`, name: `@${row.displayLogin}` })),
  };

  return (
    <div className="wr wrw" data-theme="paper">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structured) }} />
      <WrappedHeader base={base} />
      <main className="wrw-doc wrw-board">
        <div>
          <p className="wrw-eyebrow">Leaderboard · {WRAP_YEAR}</p>
          <h1>{title}</h1>
          <p className="wrw-lede">
            {board.total.toLocaleString("en-US")} ranked wrap{board.total === 1 ? "" : "s"} so far, by 2026 Score. Ranks are live.{" "}
            <a href={wrappedHref(base, "/how-ranking-works")}>How ranking works</a>.
          </p>
        </div>

        {languages.length > 0 && (
          <nav className="wrw-chips" aria-label="Leaderboards by language">
            <a href={wrappedHref(base, boardPath(null))} aria-current={language === null && country === null ? "page" : undefined}>
              All
            </a>
            {languages.slice(0, 24).map((entry) => (
              <a
                key={entry.language}
                href={wrappedHref(base, boardPath(entry.language))}
                aria-current={language?.toLowerCase() === entry.language.toLowerCase() ? "page" : undefined}
              >
                {entry.language} <span>{entry.count.toLocaleString("en-US")}</span>
              </a>
            ))}
          </nav>
        )}

        {countries.length > 0 && (
          <nav className="wrw-chips" aria-label="Leaderboards by country">
            {countries.slice(0, 24).map((entry) => (
              <a
                key={entry.country}
                href={wrappedHref(base, boardPath(null, 1, entry.country))}
                aria-current={country?.toUpperCase() === entry.country ? "page" : undefined}
              >
                {countryName(entry.country) ?? entry.country} <span>{entry.count.toLocaleString("en-US")}</span>
              </a>
            ))}
          </nav>
        )}

        {board.rows.length === 0 ? (
          <p>
            No wraps here yet. <a href={wrappedHref(base, "/")}>Be the first</a>.
          </p>
        ) : (
          <ol className="wrw-rows">
            {board.rows.map((row) => (
              <li key={row.login}>
                <span className="wrw-rows__pos">#{row.position.toLocaleString("en-US")}</span>
                {row.hidden ? (
                  <span className="wrw-rows__who wrw-rows__hidden">A builder who hid their wrap</span>
                ) : (
                  <a className="wrw-rows__who" href={wrappedHref(base, `/@${row.login}/${WRAP_YEAR}`)}>
                    @{row.displayLogin}
                    {!row.claimed && <span className="wrw-tag">unclaimed</span>}
                  </a>
                )}
                <span className="wrw-rows__lang">{row.hidden ? "" : (row.language ?? "")}</span>
                <span className="wrw-rows__score">{row.score.toLocaleString("en-US")}</span>
              </li>
            ))}
          </ol>
        )}

        {pages > 1 && (
          <nav className="wrw-pages" aria-label="Pages">
            {page > 1 && <a href={wrappedHref(base, boardPath(language, page - 1, country))}>Previous</a>}
            <span>
              Page {page} of {pages}
            </span>
            {page < pages && <a href={wrappedHref(base, boardPath(language, page + 1, country))}>Next</a>}
          </nav>
        )}

        <p className="wrw-depth">
          &ldquo;Unclaimed&rdquo; means that builder hasn&apos;t joined Outship yet; it never stops anyone getting their Wrapped.{" "}
          <a href="https://outship.dev/api/auth/github/login">Join Outship with GitHub</a>. Anyone can ask us to hide or delete a wrap at{" "}
          <a href="mailto:support@mail.outship.dev">support@mail.outship.dev</a>.
        </p>
      </main>
      <WrappedFooter />
    </div>
  );
}

export function parsePage(value: unknown): number {
  const page = typeof value === "string" ? Number.parseInt(value, 10) : 1;
  return Number.isSafeInteger(page) && page >= 1 && page <= 10_000 ? page : 1;
}
