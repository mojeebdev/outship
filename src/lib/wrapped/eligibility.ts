// Whether a wrap counts towards ranks (DECISIONS.md "Anti-gaming"). The wrap
// itself is always generated and shown; only ranking is affected, and a
// flagged wrap reads "unranked: under review", never a silent penalty.
//
// Bots and organisations never reach here (github.ts refuses them). Forks
// never count (metrics.ts excludes them). Daily contributions above 50 don't
// score (score.ts). What's left is the auto-commit pattern: near-identical
// counts nearly every day, almost all in one repository.

import type { WrapStats } from "./metrics";

export const AUTO_COMMIT_RULE = {
  /** Active on at least this share of days so far... */
  minActiveShare: 0.9,
  /** ...with the same daily count on at least this share of active days... */
  minSameCountShare: 0.8,
  /** ...and at least this share of public commit contributions in one repo. */
  minTopRepoShare: 0.9,
  /** Too short a year to judge. */
  minActiveDays: 30,
} as const;

export type Eligibility = { eligible: true } | { eligible: false; reason: "auto_commit_pattern" };

export function eligibility(stats: WrapStats): Eligibility {
  const active = stats.days.filter((day) => day.count > 0);
  if (active.length < AUTO_COMMIT_RULE.minActiveDays || stats.activeShare < AUTO_COMMIT_RULE.minActiveShare) {
    return { eligible: true };
  }

  const frequency = new Map<number, number>();
  for (const day of active) frequency.set(day.count, (frequency.get(day.count) ?? 0) + 1);
  const mostCommon = Math.max(...frequency.values());
  if (mostCommon / active.length < AUTO_COMMIT_RULE.minSameCountShare) return { eligible: true };

  const top = stats.topRepos[0]?.contributions ?? 0;
  if (stats.publicRepoCommits === 0 || top / stats.publicRepoCommits < AUTO_COMMIT_RULE.minTopRepoShare) return { eligible: true };

  return { eligible: false, reason: "auto_commit_pattern" };
}
