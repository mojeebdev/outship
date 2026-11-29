// Developer DNA: one persona per wrap, always shown with the rule that earned
// it. Fixed thresholds until the pool is large enough for percentiles
// (DECISIONS.md). No persona if no rule matches: the slide is skipped rather
// than given a generic label. There is no time-of-day persona: GitHub gives
// no reliable local hour (DECISIONS.md "Night Owl persona dropped").

import type { WrapStats } from "./metrics";

export type Persona = { id: string; name: string; because: string };

export const PERSONA_RULES = {
  relentlessShipper: { minShipped: 50 },
  openSource: { minElsewhere: 10, minShare: 0.5 },
  consistent: { minActiveShare: 0.6 },
  weekend: { minWeekendShare: 0.4, minContributions: 100 },
  polyglot: { minLanguages: 4, minShare: 0.1 },
  comeback: { minRatio: 2, minSecondHalf: 200 },
} as const;

const percent = (value: number) => `${Math.round(value * 100)}%`;
const n = (value: number) => value.toLocaleString("en-US");

/** First matching rule wins, in this order. */
export function personaFor(stats: WrapStats): Persona | null {
  const shipped = (stats.releases?.count ?? 0) + (stats.pullRequestsMerged ?? 0);
  if (shipped >= PERSONA_RULES.relentlessShipper.minShipped) {
    const releases = stats.releases?.count ?? 0;
    const merged = stats.pullRequestsMerged ?? 0;
    const parts = [
      releases > 0 ? `shipped ${n(releases)}${stats.releases?.atLeast ? "+" : ""} release${releases === 1 ? "" : "s"}` : null,
      merged > 0 ? `merged ${n(merged)} pull request${merged === 1 ? "" : "s"}` : null,
    ].filter((part): part is string => part !== null);
    return {
      id: "relentless-shipper",
      name: "The Relentless Shipper",
      because: `you ${parts.join(" and ")}`,
    };
  }

  const merged = stats.pullRequestsMerged ?? 0;
  const elsewhere = stats.pullRequestsMergedElsewhere ?? 0;
  if (elsewhere >= PERSONA_RULES.openSource.minElsewhere && merged > 0 && elsewhere / merged >= PERSONA_RULES.openSource.minShare) {
    return {
      id: "open-source-champion",
      name: "The Open Source Champion",
      because: `${percent(elsewhere / merged)} of your merged pull requests landed in other people's projects`,
    };
  }

  if (stats.activeShare >= PERSONA_RULES.consistent.minActiveShare) {
    return {
      id: "consistent-builder",
      name: "The Consistent Builder",
      because: `you were active on ${percent(stats.activeShare)} of days`,
    };
  }

  if (stats.contributions >= PERSONA_RULES.weekend.minContributions && stats.weekendShare >= PERSONA_RULES.weekend.minWeekendShare) {
    return {
      id: "weekend-architect",
      name: "The Weekend Architect",
      because: `${percent(stats.weekendShare)} of your contributions landed on Saturdays and Sundays`,
    };
  }

  const strong = stats.languages.filter((language) => language.share >= PERSONA_RULES.polyglot.minShare);
  if (strong.length >= PERSONA_RULES.polyglot.minLanguages) {
    return {
      id: "polyglot",
      name: "The Polyglot",
      because: `you built seriously in ${strong.length} languages`,
    };
  }

  if (
    stats.secondHalf >= PERSONA_RULES.comeback.minSecondHalf &&
    stats.secondHalf >= PERSONA_RULES.comeback.minRatio * Math.max(1, stats.firstHalf)
  ) {
    return {
      id: "comeback-builder",
      name: "The Comeback Builder",
      because: `your second half (${n(stats.secondHalf)} contributions) more than doubled your first (${n(stats.firstHalf)})`,
    };
  }

  return null;
}
