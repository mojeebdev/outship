// Wording built only from a builder's own numbers: the opening line and the
// card's standout stats. Deterministic templates (AI-written lines are off in
// v1, DECISIONS.md). Never introduces a number that isn't in WrapStats.

import type { WrapStats } from "./metrics";

const n = (value: number) => value.toLocaleString("en-US");

/** The opening line, built only from the builder's own numbers. */
export function openingLine(stats: WrapStats): string {
  if (stats.contributions === 0) return "No public contributions yet this year. The year isn't over.";
  const parts = [`${n(stats.contributions)} contributions across ${n(stats.activeDays)} active days`];
  if (stats.releases && stats.releases.count > 0) {
    parts.push(`${n(stats.releases.count)}${stats.releases.atLeast ? "+" : ""} release${stats.releases.count === 1 ? "" : "s"}`);
  }
  if (stats.pullRequestsMerged) parts.push(`${n(stats.pullRequestsMerged)} merged pull request${stats.pullRequestsMerged === 1 ? "" : "s"}`);
  return parts.length === 1 ? `${parts[0]}.` : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}.`;
}

/** Up to three standout stats, real and non-zero, in priority order. */
export function standoutStats(stats: WrapStats): { label: string; value: string }[] {
  const candidates: ({ label: string; value: string } | null)[] = [
    stats.releases && stats.releases.count > 0
      ? { label: "Releases shipped", value: `${n(stats.releases.count)}${stats.releases.atLeast ? "+" : ""}` }
      : null,
    stats.pullRequestsMerged ? { label: "PRs merged", value: n(stats.pullRequestsMerged) } : null,
    stats.activeDays > 0 ? { label: "Active days", value: n(stats.activeDays) } : null,
    stats.longestStreak.days > 1 ? { label: "Longest streak", value: `${n(stats.longestStreak.days)}d` } : null,
    stats.contributions > 0 ? { label: "Contributions", value: n(stats.contributions) } : null,
  ];
  return candidates.filter((item): item is { label: string; value: string } => item !== null).slice(0, 3);
}
