// Wrapped ranks and tiers (DECISIONS.md). Pure: positions and pool sizes in,
// what to say out. Rules:
//  - The pool is every eligible wrap on Outship Wrapped. Copy always says
//    "on Outship", never "of all GitHub developers".
//  - Position = 1 + how many scored higher, so equal scores share a position.
//  - A percentile is shown only when its pool is big enough (500 overall,
//    50 for a language). Below that, position only, with "so far".
//  - The headline is the most flattering *true* rank. Never a bottom rank:
//    a percentile is headlined only inside the top 20%, a small-pool
//    position only inside the top half. Otherwise the builder is "Rising"
//    and the story leads with their personal bests.
//  - Tiers come from the overall percentile, once that pool is big enough.

import { countryName } from "./country";

export const MIN_POOL = { global: 500, language: 50, country: 50 } as const;
export const HEADLINE_MAX_PERCENT = 20;

export const WRAPPED_TIERS = [
  { id: "legendary", name: "Legendary", maxPercent: 1 },
  { id: "epic", name: "Epic", maxPercent: 5 },
  { id: "rare", name: "Rare", maxPercent: 20 },
  { id: "rising", name: "Rising", maxPercent: 100 },
] as const;
export type WrappedTier = (typeof WRAPPED_TIERS)[number];

export type PoolRank = {
  kind: "global" | "language" | "country";
  /** The language name for a language pool. */
  language?: string;
  /** The ISO country code for a country pool. */
  country?: string;
  position: number;
  size: number;
};

export type RankLine = { kind: PoolRank["kind"]; text: string; percent: number | null; position: number; size: number; soFar: boolean };

export type RankView =
  | { status: "unranked"; reason: "under_review" | "empty_pool" }
  | {
      status: "ranked";
      tier: WrappedTier | null;
      /** The headline rank, or null when the builder is Rising and leads with personal bests. */
      headline: RankLine | null;
      /** Up to two more true ranks worth showing (never bottom-half). */
      secondary: RankLine[];
      global: RankLine;
    };

const n = (value: number) => value.toLocaleString("en-US");

/** "Top X%": the share of the pool at or above this position, rounded up, at least 1. */
export function topPercent(position: number, size: number): number {
  if (size <= 0) return 100;
  return Math.min(100, Math.max(1, Math.ceil((position / size) * 100)));
}

function poolNoun(rank: PoolRank): string {
  const builders = rank.size === 1 ? "builder" : "builders";
  if (rank.kind === "language" && rank.language) return `${rank.language} ${builders}`;
  if (rank.kind === "country" && rank.country) return `${builders} in ${countryName(rank.country) ?? rank.country}`;
  return builders;
}

export function rankLine(rank: PoolRank): RankLine {
  const big = rank.size >= MIN_POOL[rank.kind];
  const noun = poolNoun(rank);
  if (big) {
    const percent = topPercent(rank.position, rank.size);
    return {
      kind: rank.kind,
      percent,
      position: rank.position,
      size: rank.size,
      soFar: false,
      text: `Top ${percent}% of ${noun} on Outship`,
    };
  }
  return {
    kind: rank.kind,
    percent: null,
    position: rank.position,
    size: rank.size,
    soFar: true,
    text: `#${n(rank.position)} of ${n(rank.size)} ${noun} on Outship so far`,
  };
}

/** A line is worth headlining only if it isn't a weak or bottom rank. */
export function isHeadlineWorthy(line: RankLine): boolean {
  if (line.percent !== null) return line.percent <= HEADLINE_MAX_PERCENT;
  return line.position <= Math.ceil(line.size / 2);
}

export function tierFor(global: PoolRank): WrappedTier | null {
  if (global.size < MIN_POOL.global) return null;
  const percent = topPercent(global.position, global.size);
  return WRAPPED_TIERS.find((tier) => percent <= tier.maxPercent) ?? WRAPPED_TIERS[WRAPPED_TIERS.length - 1];
}

export function rankView(ranks: { global: PoolRank; language?: PoolRank | null; country?: PoolRank | null }, eligible: boolean): RankView {
  if (!eligible) return { status: "unranked", reason: "under_review" };
  if (ranks.global.size <= 0) return { status: "unranked", reason: "empty_pool" };

  const lines = [ranks.global, ranks.language, ranks.country]
    .filter((rank): rank is PoolRank => !!rank && rank.size > 0 && rank.position >= 1 && rank.position <= rank.size)
    .map(rankLine);
  const worthy = lines
    .filter(isHeadlineWorthy)
    // Best first: the smallest share of the pool at or above them.
    .sort((a, b) => a.position / a.size - b.position / b.size || b.size - a.size);

  return {
    status: "ranked",
    tier: tierFor(ranks.global),
    headline: worthy[0] ?? null,
    secondary: worthy.slice(1, 3),
    global: rankLine(ranks.global),
  };
}

/** The countdown steps before the reveal: "Top 50%… Top 20%… Top 4%". Only steps the builder actually passed. */
export function countdownSteps(percent: number): number[] {
  return [50, 20, 10, 5].filter((step) => step > percent);
}
