// Wording built only from a builder's own numbers: the opening line and the
// card's standout stats. Deterministic templates (AI-written lines are off in
// v1, DECISIONS.md). Never introduces a number that isn't in WrapStats.

import { MONTH_NAMES, type WrapStats } from "./metrics";
import { countdownSteps, type RankView } from "./rank";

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

/** Up to five standout stats for the share card: a fuller year overview. */
export function standoutStats(stats: WrapStats): { label: string; value: string }[] {
  const topLang = stats.languages[0];
  const topRepo = stats.topRepos[0];
  const candidates: ({ label: string; value: string } | null)[] = [
    stats.contributions > 0 ? { label: "Contributions", value: n(stats.contributions) } : null,
    stats.activeDays > 0 ? { label: "Active days", value: n(stats.activeDays) } : null,
    stats.longestStreak.days > 1 ? { label: "Longest streak", value: `${n(stats.longestStreak.days)}d` } : null,
    stats.releases && stats.releases.count > 0
      ? { label: "Releases", value: `${n(stats.releases.count)}${stats.releases.atLeast ? "+" : ""}` }
      : stats.pullRequestsMerged
        ? { label: "PRs merged", value: n(stats.pullRequestsMerged) }
        : null,
    topRepo ? { label: topRepo.name.split("/").pop() ?? topRepo.name, value: n(topRepo.contributions) } : null,
    topLang ? { label: topLang.name, value: `${Math.round(topLang.share * 100)}%` } : null,
    stats.bestMonth && stats.bestMonth.count > 0 ? { label: MONTH_NAMES[stats.bestMonth.month], value: n(stats.bestMonth.count) } : null,
  ];
  return candidates.filter((item): item is { label: string; value: string } => item !== null).slice(0, 5);
}

/**
 * What the score slide, the card and the share images say about rank, from
 * the live RankView (src/lib/wrapped/rank.ts). Null rank: the wrap isn't
 * stored or ranked yet, so nothing is claimed.
 */
export function rankSummary(rank: RankView | null, stats: WrapStats): {
  pill: string;
  title: string;
  lines: string[];
  countdown: number[];
} {
  if (!rank) {
    return { pill: "Rank opens at launch", title: "Rank and tier open at launch", lines: [], countdown: [] };
  }
  if (rank.status === "unranked") {
    return rank.reason === "under_review"
      ? {
          pill: "Unranked · under review",
          title: "Unranked: under review",
          lines: ["This year's activity matches the automated-commit pattern, so it's held out of the rankings until it's checked. Your wrap is unchanged."],
          countdown: [],
        }
      : { pill: "Rank opens at launch", title: "You're the first wrap of the year", lines: [], countdown: [] };
  }
  const tierName = rank.tier?.name ?? null;
  if (!rank.headline) {
    const bests = [
      stats.longestStreak.days > 1 ? `Longest streak: ${n(stats.longestStreak.days)} days` : null,
      stats.bestMonth && stats.bestMonth.count > 0 ? `Best month: ${MONTH_NAMES[stats.bestMonth.month]}, ${n(stats.bestMonth.count)} contributions` : null,
    ].filter((line): line is string => line !== null);
    return { pill: "Rising", title: "Rising", lines: bests, countdown: [] };
  }
  const headline = rank.headline;
  return {
    pill: tierName && tierName !== "Rising" ? tierName : headline.percent !== null ? `Top ${headline.percent}%` : `#${n(headline.position)} so far`,
    title: headline.text,
    lines: [...(tierName ? [`${tierName} tier`] : []), ...rank.secondary.map((line) => line.text)],
    countdown: headline.percent !== null ? countdownSteps(headline.percent) : [],
  };
}

/** A personal sign-off grounded in the builder's actual year. */
export function closingLine(stats: WrapStats): string {
  if (stats.releases && stats.releases.count > 0) return "You turned effort into releases people can use. Keep shipping.";
  if ((stats.pullRequestsMerged ?? 0) > 0) return "Your work made it beyond your own drafts and into shared projects. Keep building together.";
  if (stats.activeDays >= 150) return "You kept showing up, and that consistency became its own achievement.";
  if (stats.contributions > 0) return "Every contribution added another line to your story. Your next chapter is yours to write.";
  return "This is a snapshot, not a verdict. Your next chapter is still yours to write.";
}

/**
 * The prefilled X post (spec §7.3), from real numbers and the true headline
 * rank only. Without a headline rank it leads with the year itself, never a
 * weak percentile.
 */
export function shareText(stats: WrapStats, rank: RankView | null, url: string): string {
  const facts = [
    stats.activeDays > 0 ? `${n(stats.activeDays)} active days` : null,
    stats.releases && stats.releases.count > 0
      ? `${n(stats.releases.count)}${stats.releases.atLeast ? "+" : ""} release${stats.releases.count === 1 ? "" : "s"} shipped`
      : stats.pullRequestsMerged
        ? `${n(stats.pullRequestsMerged)} pull request${stats.pullRequestsMerged === 1 ? "" : "s"} merged`
        : null,
  ].filter((fact): fact is string => fact !== null);
  const headline = rank?.status === "ranked" && rank.headline ? rank.headline : null;
  const lead = headline
    ? `${headline.text.replace(/ on Outship( so far)?$/, "")} on @outshipdev${headline.soFar ? " so far" : ""} this year.`
    : `My ${stats.year} on @outshipdev.`;
  const body = facts.length > 0 ? ` ${facts.join(", ")}.` : "";
  return `${lead}${body} Here's my ${stats.year} Wrapped. Think you outshipped me? ${url} #OutshipWrapped`;
}
