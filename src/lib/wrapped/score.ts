// The 2026 Score: one transparent number, 0–1000, from a builder's year on
// GitHub. Separate from Outship's own score (src/lib/score.ts), which counts
// only verified ships. See DECISIONS.md "2026 Score formula".
//
// Each component is 0–1. Count-type components are log-scaled against a fixed
// ceiling, so returns diminish and volume alone can't win, and a score never
// moves just because other people wrapped. Same stats in, same score out.

import type { WrapStats } from "./metrics";

export const WEIGHTS = {
  shipping: 0.35,
  consistency: 0.25,
  streak: 0.1,
  volume: 0.15,
  collaboration: 0.15,
} as const;

/** The count at which a log-scaled component is full. */
export const CEILINGS = {
  shipping: 150,
  streak: 100,
  volume: 5_000,
  collaboration: 300,
} as const;

export const MAX_SCORE = 1000;

export type Component = keyof typeof WEIGHTS;
export type ScoreBreakdown = { score: number; components: Record<Component, number>; inputs: Record<Component, number> };

/** log(1 + value) / log(1 + ceiling), clipped to 0–1. */
export function logScale(value: number, ceiling: number): number {
  if (!(value > 0) || !(ceiling > 0)) return 0;
  return Math.min(1, Math.log1p(value) / Math.log1p(ceiling));
}

type ScoreInputs = Pick<
  WrapStats,
  | "releases"
  | "pullRequestsMerged"
  | "pullRequestsMergedElsewhere"
  | "substantialNewRepos"
  | "activeShare"
  | "longestStreak"
  | "cappedVolume"
  | "reviews"
  | "issuesOpened"
>;

export function scoreYear(stats: ScoreInputs): ScoreBreakdown {
  const inputs: Record<Component, number> = {
    shipping: (stats.releases?.count ?? 0) + (stats.pullRequestsMerged ?? 0) + stats.substantialNewRepos,
    consistency: Math.min(1, Math.max(0, stats.activeShare)),
    streak: stats.longestStreak.days,
    volume: stats.cappedVolume,
    collaboration: stats.reviews + stats.issuesOpened + (stats.pullRequestsMergedElsewhere ?? 0),
  };
  const components: Record<Component, number> = {
    shipping: logScale(inputs.shipping, CEILINGS.shipping),
    consistency: inputs.consistency,
    streak: logScale(inputs.streak, CEILINGS.streak),
    volume: logScale(inputs.volume, CEILINGS.volume),
    collaboration: logScale(inputs.collaboration, CEILINGS.collaboration),
  };
  const weighted = (Object.keys(WEIGHTS) as Component[]).reduce((sum, key) => sum + WEIGHTS[key] * components[key], 0);
  return { score: Math.round(MAX_SCORE * weighted), components, inputs };
}
