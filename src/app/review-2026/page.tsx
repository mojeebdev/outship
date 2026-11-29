// Outship Wrapped 2026 review page: every story slide and the share cards,
// at phone and desktop size, for any real GitHub user, plus a link to play
// the full-screen story.
// Everything shown is fetched live from GitHub's public data; there is no
// sample data on this page. See DECISIONS.md.

import { headers } from "next/headers";

import { LogoMark } from "@/components/icons";
import Link from "next/link";

import { buildStorySlides } from "@/components/wrapped/build-story";
import { getCurrentBuilder } from "@/lib/auth/current-builder";
import { depthFor, signInHref } from "@/lib/wrapped/depth";
import { loadRank, loadWrap, WRAP_YEAR, type WrapResult } from "@/lib/wrapped/load";
import type { RankView } from "@/lib/wrapped/rank";
import { MONTH_NAMES, WEEKDAY_NAMES, windowLabel, type WrapStats } from "@/lib/wrapped/metrics";
import { personaFor } from "@/lib/wrapped/persona";
import { scoreYear } from "@/lib/wrapped/score";

export const dynamic = "force-dynamic";

const FAILURES: Record<Exclude<WrapResult, { ok: true }>["reason"], string> = {
  invalid: "That isn't a GitHub username.",
  bot: "That's a bot account. Wrapped is for people.",
  organization: "That's an organization. Wraps are for individual builders, so try one of its members.",
  not_found: "There's no GitHub user with that name.",
  unavailable: "GitHub didn't answer just now, so there's nothing to show. Nothing is made up in its place.",
  rate_limited: "Too many wraps from here right now. Try again in a minute.",
  queued: "",
};

// Paper (cream-first) is the approved direction (DECISIONS.md, 2026-11-29).
const DIRECTIONS = [
  {
    theme: "paper",
    title: "Paper (cream-first) · approved",
    note: "Outship's own cream page, black type, Base Blue accents.",
  },
] as const;


function cardHref(login: string, size: string, theme: string) {
  return `/review-2026/card?u=${encodeURIComponent(login)}&size=${size}&theme=${theme}`;
}

function n(value: number | null | undefined) {
  return value === null || value === undefined ? "not available" : value.toLocaleString("en-US");
}

function rankText(rank: RankView | null): string {
  if (!rank) return "not stored yet (migration 0026 not applied, or storage unavailable)";
  if (rank.status === "unranked") return rank.reason === "under_review" ? "unranked: under review (automated-commit pattern)" : "first wrap of the year";
  return [rank.global.text, rank.tier ? `${rank.tier.name} tier` : "tier appears at 500 wraps", rank.headline ? `headline: ${rank.headline.text}` : "headline: Rising"].join(" · ");
}

function DataPanel({ stats, rank }: { stats: WrapStats; rank: RankView | null }) {
  const breakdown = scoreYear(stats);
  const persona = personaFor(stats);
  const rows: [string, string][] = [
    ["Window", `${windowLabel(stats)}, ${stats.year} (${n(stats.elapsedDays)} days)`],
    ["Contributions (calendar)", n(stats.contributions)],
    ["Commit contributions", n(stats.commits)],
    ["Active days", `${n(stats.activeDays)} (${Math.round(stats.activeShare * 100)}%)`],
    ["Longest streak", `${n(stats.longestStreak.days)} days${stats.longestStreak.from ? ` (${stats.longestStreak.from} to ${stats.longestStreak.to})` : ""}`],
    ["Current streak", `${n(stats.currentStreak)} days`],
    ["Best month", stats.bestMonth ? `${MONTH_NAMES[stats.bestMonth.month]} (${n(stats.bestMonth.count)})` : "not available"],
    ["Best weekday", stats.bestWeekday ? `${WEEKDAY_NAMES[stats.bestWeekday.weekday]} (${n(stats.bestWeekday.count)})` : "not available"],
    ["Pull requests opened", n(stats.pullRequestsOpened)],
    ["Pull requests merged (public)", n(stats.pullRequestsMerged)],
    ["…in repos they don't own", n(stats.pullRequestsMergedElsewhere)],
    ["Releases on their public repos", stats.releases ? `${n(stats.releases.count)}${stats.releases.atLeast ? " (at least)" : ""}` : "not available"],
    ["New public repos (not forks)", `${n(stats.newRepos)} (${n(stats.substantialNewRepos)} with ≥7 commits)`],
    ["Reviews", n(stats.reviews)],
    ["Issues opened", n(stats.issuesOpened)],
    ["Private contributions (count only)", n(stats.privateContributions)],
    ["Top languages", stats.languages.map((language) => `${language.name} ${Math.round(language.share * 100)}%`).join(", ") || "not available"],
    ["Top public repos", stats.topRepos.map((repo) => `${repo.name} (${n(repo.contributions)})`).join(", ") || "not available"],
    ["Persona", persona ? `${persona.name}, because ${persona.because}` : "none (slide skipped)"],
    ["2026 Score", `${n(breakdown.score)} / 1,000`],
    ["Rank (live)", rankText(rank)],
  ];
  return (
    <section className="wrr-panel" aria-labelledby="wrr-data">
      <h2 id="wrr-data">The numbers behind @{stats.login}&apos;s slides</h2>
      <p>Straight from GitHub&apos;s public data. Check any of them on github.com/{stats.login}.</p>
      <dl className="wrr-table">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default async function ReviewPage({ searchParams }: PageProps<"/review-2026">) {
  const params = await searchParams;
  const handle = typeof params.u === "string" ? params.u.trim() : "";
  const requestHeaders = await headers();
  const [result, viewer] = await Promise.all([
    handle ? loadWrap(handle, new Request("https://outship.dev/review-2026", { headers: requestHeaders })) : null,
    getCurrentBuilder().catch(() => null),
  ]);
  const hidden = result?.ok && result.snapshot?.hidden;
  const rank = result?.ok && !hidden ? await loadRank(result.snapshot) : null;
  const returnPath = `/review-2026?u=${encodeURIComponent(handle)}`;

  return (
    <main className="wrr">
      <header className="wrr-head">
        <LogoMark className="wrr-logo" aria-label="Outship" role="img" />
        <div>
          <p className="wrr-eyebrow">Review · Stage 5</p>
          <h1>Outship Wrapped {WRAP_YEAR}</h1>
        </div>
      </header>

      <form className="wrr-form" method="get" action="/review-2026">
        <label htmlFor="wrr-u">GitHub username</label>
        <div>
          <input id="wrr-u" name="u" defaultValue={handle} placeholder="e.g. mojeebdev" autoComplete="off" spellCheck={false} required maxLength={100} />
          <button type="submit">Wrap my {WRAP_YEAR}</button>
        </div>
        <p>Any public GitHub user. Real public data only: nothing on this page is sample data.</p>
      </form>

      {result && !result.ok && result.reason === "queued" && (
        <div className="wrr-error" role="status">
          <p>
            <strong>You&apos;re #{result.position.toLocaleString("en-US")} in line.</strong> GitHub limits how fast anyone can read its
            public data, so wraps take turns. Refresh this page to check your place.
          </p>
          <p>
            <a href={signInHref(returnPath)}>Skip the line: sign in with GitHub</a>. Your wrap then uses your own GitHub allowance.
          </p>
        </div>
      )}

      {result && !result.ok && result.reason !== "queued" && (
        <p className="wrr-error" role="alert">
          {FAILURES[result.reason]}
        </p>
      )}

      {hidden && (
        <p className="wrr-error" role="status">
          This wrap was hidden by its owner.
        </p>
      )}

      {result?.ok && !hidden && (
        <>
          <DataPanel stats={result.stats} rank={rank} />
          {DIRECTIONS.map((direction) => {
            const { stats } = result;
            const depth = depthFor({
              viewerLogin: viewer?.githubLogin ?? null,
              wrapLogin: stats.login,
              source: result.snapshot?.source ?? null,
              returnPath,
            });
            const slides = buildStorySlides({
              stats,
              rank,
              depth,
              challengeAction: "/review-2026",
              downloadHref: cardHref(stats.login, "story", direction.theme),
            }).map((slide, i) => ({ key: slide.id, label: `${i + 1} · ${slide.label}`, node: slide.node }));
            return (
              <section key={direction.theme} className="wrr-direction wr" data-theme={direction.theme} aria-labelledby={`wrr-${direction.theme}`}>
                <h2 id={`wrr-${direction.theme}`}>{direction.title}</h2>
                <p className="wrr-direction__note">{direction.note}</p>
                <Link className="wrr-play" href={`/review-2026/story?u=${encodeURIComponent(stats.login)}`}>
                  Play the full story
                </Link>

                <h3>Phone (360 × 740)</h3>
                <div className="wrr-strip">
                  {slides.map((slide) => (
                    <figure key={slide.key}>
                      <div className="wr-frame wrr-phone">{slide.node}</div>
                      <figcaption>{slide.label}</figcaption>
                    </figure>
                  ))}
                </div>

                <h3>Desktop (16 : 9)</h3>
                <div className="wrr-desktops">
                  {slides.map((slide) => (
                    <figure key={slide.key}>
                      <div className="wr-frame wrr-desktop">{slide.node}</div>
                      <figcaption>{slide.label}</figcaption>
                    </figure>
                  ))}
                </div>

                <h3>Share cards</h3>
                <div className="wrr-cards">
                  {(
                    [
                      ["story", "Story · 1080 × 1920"],
                      ["feed", "Feed · 1080 × 1080"],
                      ["link", "Link preview · 1200 × 630"],
                    ] as const
                  ).map(([size, label]) => (
                    <figure key={size} className={`wrr-cards__${size}`}>
                      <a href={cardHref(stats.login, size, direction.theme)}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- a generated PNG shown at its own ratio */}
                        <img src={cardHref(stats.login, size, direction.theme)} alt={`${label} share card for @${stats.login}, ${direction.title}`} loading="lazy" />
                      </a>
                      <figcaption>{label}</figcaption>
                    </figure>
                  ))}
                </div>
              </section>
            );
          })}
          <p className="wrr-foot">
            Ranks are live: position among every stored, eligible wrap this year. Percentiles appear once a pool has 500 wraps
            (50 for a language), and tiers once the overall pool has 500. Until then the slides show position &quot;so far&quot;.
          </p>
        </>
      )}
    </main>
  );
}
