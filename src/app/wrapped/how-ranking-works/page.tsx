// How ranking works (spec §4.2): the formula and every rule, generated from
// the same constants the code ranks with, so the page can't drift from it.

import type { Metadata } from "next";
import { headers } from "next/headers";

import { WrappedFooter, WrappedHeader } from "@/components/wrapped/site-chrome";
import { AUTO_COMMIT_RULE } from "@/lib/wrapped/eligibility";
import { DAILY_VOLUME_CAP, SUBSTANTIAL_REPO_COMMITS } from "@/lib/wrapped/metrics";
import { PERSONA_RULES } from "@/lib/wrapped/persona";
import { HEADLINE_MAX_PERCENT, MIN_POOL, WRAPPED_TIERS } from "@/lib/wrapped/rank";
import { CEILINGS, MAX_SCORE, WEIGHTS } from "@/lib/wrapped/score";
import { wrappedBasePathFor } from "@/lib/wrapped/routing";

export const metadata: Metadata = {
  title: "How ranking works",
  description: "The 2026 Score formula, how ranks, percentiles and tiers are worked out, and the fairness rules behind Outship Wrapped.",
  alternates: { canonical: "/how-ranking-works" },
};

const pct = (value: number) => `${Math.round(value * 100)}%`;
const n = (value: number) => value.toLocaleString("en-US");

export default async function HowRankingWorks() {
  const base = wrappedBasePathFor((await headers()).get("host"));
  const components = [
    { name: "Shipping", weight: WEIGHTS.shipping, how: `Releases published on your public repos, pull requests merged, and new public repos (not forks) where you made at least ${SUBSTANTIAL_REPO_COMMITS} commit contributions. Full marks at ${n(CEILINGS.shipping)}.` },
    { name: "Consistency", weight: WEIGHTS.consistency, how: "The share of days so far this year with at least one contribution. Linear: active every day is full marks." },
    { name: "Longest streak", weight: WEIGHTS.streak, how: `Your longest run of consecutive active days. Full marks at ${n(CEILINGS.streak)} days.` },
    { name: "Volume", weight: WEIGHTS.volume, how: `Contributions, counting at most ${DAILY_VOLUME_CAP} on any one day. Full marks at ${n(CEILINGS.volume)}.` },
    { name: "Collaboration", weight: WEIGHTS.collaboration, how: `Pull request reviews, issues opened, and pull requests merged in repos you don't own. Full marks at ${n(CEILINGS.collaboration)}.` },
  ];

  return (
    <div className="wr wrw" data-theme="paper">
      <WrappedHeader base={base} />
      <main className="wrw-doc">
        <h1>How ranking works</h1>
        <p className="wrw-lede">
          A rank people can&apos;t explain is a rank people won&apos;t trust. Here is everything, straight from the code that does the
          ranking.
        </p>

        <section>
          <h2>Who you&apos;re ranked against</h2>
          <p>
            Everyone who has a wrap on Outship Wrapped this year. That&apos;s why every rank says &ldquo;on Outship&rdquo;: it is not a
            rank among all GitHub developers.
          </p>
        </section>

        <section>
          <h2>The 2026 Score (0–{n(MAX_SCORE)})</h2>
          <p>
            Five parts, each scored from 0 to 1 and weighted. Counts are scaled logarithmically against a fixed ceiling, so early
            progress counts most and sheer volume can&apos;t win on its own. The ceilings are fixed, so your score never changes just
            because someone else wrapped. The same data always gives the same score.
          </p>
          <table className="wrw-table">
            <thead>
              <tr>
                <th scope="col">Part</th>
                <th scope="col">Weight</th>
                <th scope="col">What counts</th>
              </tr>
            </thead>
            <tbody>
              {components.map((row) => (
                <tr key={row.name}>
                  <th scope="row">{row.name}</th>
                  <td>{pct(row.weight)}</td>
                  <td>{row.how}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="wrw-formula">score = round({n(MAX_SCORE)} × Σ weight × part), where a counted part = log(1 + count) ÷ log(1 + ceiling), at most 1</p>
        </section>

        <section>
          <h2>Ranks and percentiles</h2>
          <ul>
            <li>Your position is 1 plus the number of builders who scored higher, so equal scores share a place.</li>
            <li>
              Ranks are live: they move as more people wrap. Share cards say &ldquo;as of&rdquo; the day they were made.
            </li>
            <li>
              A percentile (&ldquo;Top 4%&rdquo;) appears once a pool has {n(MIN_POOL.global)} wraps, or {n(MIN_POOL.language)} for a
              language. Before that you see your place, with &ldquo;so far&rdquo;.
            </li>
            <li>
              Country ranks come from the location on your public GitHub profile, only when it clearly names one country: a
              country name, a flag, or a big city that belongs to one country. Two-letter codes and places that share a name are
              ignored, so &ldquo;CA&rdquo; or &ldquo;Georgia&rdquo; alone give no country. A country pool shows a percentile from{" "}
              {n(MIN_POOL.country)} wraps. Signed in, you can remove your country from your card.
            </li>
            <li>
              Your story leads with your best true rank, overall, in your top language or in your country. A percentile leads only inside the top{" "}
              {HEADLINE_MAX_PERCENT}%. Nobody is shown a &ldquo;bottom&rdquo; rank: below that, you&apos;re Rising and your story leads with your
              personal bests.
            </li>
          </ul>
        </section>

        <section>
          <h2>Tiers</h2>
          <p>From your overall percentile, once the pool has {n(MIN_POOL.global)} wraps.</p>
          <ul className="wrw-tiers">
            {WRAPPED_TIERS.map((tier, i) => (
              <li key={tier.id}>
                <strong>{tier.name}</strong>
                <span>{i === WRAPPED_TIERS.length - 1 ? "everyone else" : `top ${tier.maxPercent}%`}</span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2>Fair play</h2>
          <ul>
            <li>Bots and organisations aren&apos;t ranked, and forks never count.</li>
            <li>No more than {DAILY_VOLUME_CAP} contributions a day count towards volume.</li>
            <li>
              Scripted daily commits are held out of the rankings as &ldquo;unranked: under review&rdquo; (the wrap still shows) when all of
              these are true: active on at least {pct(AUTO_COMMIT_RULE.minActiveShare)} of days, the same daily count on at least{" "}
              {pct(AUTO_COMMIT_RULE.minSameCountShare)} of active days, at least {pct(AUTO_COMMIT_RULE.minTopRepoShare)} of public commits in
              one repo, over at least {AUTO_COMMIT_RULE.minActiveDays} active days. Nobody is penalised silently.
            </li>
          </ul>
        </section>

        <section>
          <h2>Your developer DNA</h2>
          <p>One persona, the first rule you match, always shown with the reason:</p>
          <ul>
            <li>Relentless Shipper: {PERSONA_RULES.relentlessShipper.minShipped}+ releases and merged pull requests combined.</li>
            <li>
              Open Source Champion: {PERSONA_RULES.openSource.minElsewhere}+ merged pull requests in other people&apos;s projects, at least{" "}
              {pct(PERSONA_RULES.openSource.minShare)} of all you merged.
            </li>
            <li>Consistent Builder: active on {pct(PERSONA_RULES.consistent.minActiveShare)} or more of days.</li>
            <li>
              Weekend Architect: {pct(PERSONA_RULES.weekend.minWeekendShare)}+ of contributions on Saturdays and Sundays (with at least{" "}
              {PERSONA_RULES.weekend.minContributions}).
            </li>
            <li>Polyglot: {PERSONA_RULES.polyglot.minLanguages}+ languages each with at least {pct(PERSONA_RULES.polyglot.minShare)} of your public commits.</li>
            <li>
              Comeback Builder: a second half at least {PERSONA_RULES.comeback.minRatio}× your first, with {PERSONA_RULES.comeback.minSecondHalf}+
              contributions.
            </li>
          </ul>
          <p>There&apos;s no night-owl persona: GitHub doesn&apos;t give a reliable local time, and we don&apos;t guess.</p>
        </section>

        <section>
          <h2>How it&apos;s made</h2>
          <ul>
            <li>
              Every number comes from GitHub&apos;s public API, read live for each wrap. Nothing is estimated or rounded up.
            </li>
            <li>
              Some story lines (the opening line, a persona line and one line per project) are written by an AI model (Claude Haiku,
              through OpenRouter) from your verified numbers only. Every line is checked before it shows: a number that isn&apos;t yours,
              a rank claim or hype throws the line away, and the story keeps its plain wording. Slides with an AI line say so.
            </li>
            <li>Prompt engineering by Mojeeb Titilayo (BlindspotLab).</li>
          </ul>
        </section>

        <section>
          <h2>The data</h2>
          <ul>
            <li>Public GitHub data from January 1 to today, refreshed at most once a day, final after December 31.</li>
            <li>
              Sign in with GitHub to add the private contribution counts GitHub shows you. Counts only, never repository names. Your wrap
              is labelled when it includes them.
            </li>
            <li>
              Anyone can ask us to hide or delete a wrap at{" "}
              <a href="mailto:support@mail.outship.dev">support@mail.outship.dev</a>. See the <a href="https://outship.dev/privacy">privacy policy</a>.
            </li>
          </ul>
        </section>
      </main>
      <WrappedFooter />
    </div>
  );
}
