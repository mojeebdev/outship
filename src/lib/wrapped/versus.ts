// Head-to-head (spec §4.3): two real wraps side by side, a winner per
// category and an overall winner by 2026 Score. Pure, so it's tested on its
// own. A category either side can't measure (null) is left out, not scored.

import type { WrapStats } from "./metrics";
import { scoreYear } from "./score";

export type Side = "a" | "b" | "tie";
/** "unknown": a side is only a lower bound ("20+") that the other side reaches, so no winner can honestly be named. */
export type CategoryWinner = Side | "unknown";
export type Category = { id: string; label: string; a: number; b: number; winner: CategoryWinner; suffix?: string; aAtLeast?: boolean; bAtLeast?: boolean };
export type Versus = { categories: Category[]; scoreA: number; scoreB: number; overall: Side; winsA: number; winsB: number };

const winner = (a: number, b: number): Side => (a > b ? "a" : b > a ? "b" : "tie");

/** A lower bound ("20+") only wins if it's already ahead; otherwise the true winner isn't known. */
function categoryWinner(row: Omit<Category, "winner">): CategoryWinner {
  if (row.aAtLeast && row.a <= row.b) return "unknown";
  if (row.bAtLeast && row.b <= row.a) return "unknown";
  return winner(row.a, row.b);
}

export function compare(a: WrapStats, b: WrapStats): Versus {
  const rows: (Omit<Category, "winner"> | null)[] = [
    { id: "contributions", label: "Contributions", a: a.contributions, b: b.contributions },
    { id: "active_days", label: "Active days", a: a.activeDays, b: b.activeDays },
    { id: "streak", label: "Longest streak", a: a.longestStreak.days, b: b.longestStreak.days, suffix: "d" },
    a.releases && b.releases
      ? { id: "releases", label: "Releases shipped", a: a.releases.count, b: b.releases.count, aAtLeast: a.releases.atLeast, bAtLeast: b.releases.atLeast }
      : null,
    a.pullRequestsMerged !== null && b.pullRequestsMerged !== null
      ? { id: "merged", label: "PRs merged", a: a.pullRequestsMerged, b: b.pullRequestsMerged }
      : null,
    { id: "new_repos", label: "New public repos", a: a.newRepos, b: b.newRepos },
  ];
  const categories = rows
    .filter((row): row is Omit<Category, "winner"> => row !== null)
    .map((row) => ({ ...row, winner: categoryWinner(row) }));
  const scoreA = scoreYear(a).score;
  const scoreB = scoreYear(b).score;
  return {
    categories,
    scoreA,
    scoreB,
    overall: winner(scoreA, scoreB),
    winsA: categories.filter((row) => row.winner === "a").length,
    winsB: categories.filter((row) => row.winner === "b").length,
  };
}

/** The X post for a head-to-head (spec §7.3): from @a's side when they won, neutral otherwise. */
export function versusShareText(loginA: string, loginB: string, result: Versus, url: string, year: number): string {
  if (result.overall === "a") return `@${loginB} I outshipped you in ${year}. Receipts: ${url} #OutshipWrapped`;
  if (result.overall === "b") return `@${loginB} outshipped me in ${year}. Rematch in ${year + 1}. Receipts: ${url} #OutshipWrapped`;
  return `@${loginA} and @${loginB} tied on Outship Wrapped ${year}. Receipts: ${url} #OutshipWrapped`;
}
