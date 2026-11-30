/**
 * Outship Wrapped ranking: tiers, honest headlines, anti-gaming, and the D1
 * store (SQLite built from the real migrations). Run with: npm test
 * Stats here are hand-made test fixtures, used only by these tests.
 */

import assert from "node:assert/strict";
import test from "node:test";

import { d1, migratedDb } from "../../__tests__/sqlite-d1";
import { rankSummary } from "../copy";
import { eligibility } from "../eligibility";
import type { WrapStats } from "../metrics";
import { MIN_POOL, countdownSteps, rankLine, rankView, tierFor, topPercent } from "../rank";
import {
  countEvent,
  enqueue,
  finishJob,
  getSnapshot,
  isFresh,
  nextJobs,
  poolRanks,
  queuePosition,
  recordBudget,
  remainingBudget,
  saveSnapshot,
  wrappedCount,
  claimSnapshots,
} from "../store";

function stats(login: string, overrides: Partial<WrapStats> = {}): WrapStats {
  return {
    login,
    name: null,
    avatarUrl: null,
    location: null,
    year: 2026,
    from: "2026-01-01",
    to: "2026-03-10",
    elapsedDays: 69,
    days: [],
    contributions: 0,
    commits: 0,
    pullRequestsOpened: 0,
    reviews: 0,
    issuesOpened: 0,
    privateContributions: 0,
    pullRequestsMerged: 0,
    pullRequestsMergedElsewhere: 0,
    releases: { count: 0, atLeast: false },
    newRepos: 0,
    substantialNewRepos: 0,
    activeDays: 0,
    activeShare: 0,
    longestStreak: { days: 0, from: null, to: null },
    currentStreak: 0,
    months: Array(12).fill(0),
    weekdays: Array(7).fill(0),
    bestMonth: null,
    bestWeekday: null,
    weekendShare: 0,
    firstHalf: 0,
    secondHalf: 0,
    cappedVolume: 0,
    topRepos: [],
    publicRepoCommits: 0,
    languages: [],
    ...overrides,
  };
}

// ── rank rules ──────────────────────────────────────────────────────────────

test("topPercent rounds up and stays within 1–100", () => {
  assert.equal(topPercent(1, 38_911), 1);
  assert.equal(topPercent(1_204, 38_911), 4);
  assert.equal(topPercent(500, 500), 100);
});

test("percentiles only for big pools; small pools show position so far", () => {
  assert.equal(rankLine({ kind: "global", position: 1_204, size: 38_911 }).text, "Top 4% of builders on Outship");
  assert.equal(rankLine({ kind: "global", position: 12, size: 37 }).text, "#12 of 37 builders on Outship so far");
  assert.equal(rankLine({ kind: "global", position: 1, size: 1 }).text, "#1 of 1 builder on Outship so far");
  assert.equal(rankLine({ kind: "language", language: "Rust", position: 3, size: 60 }).text, "Top 5% of Rust builders on Outship");
  assert.equal(rankLine({ kind: "language", language: "Rust", position: 3, size: MIN_POOL.language - 1 }).percent, null);
});

test("tiers follow the overall percentile, only once the pool is big enough", () => {
  assert.equal(tierFor({ kind: "global", position: 5, size: 1_000 })?.name, "Legendary");
  assert.equal(tierFor({ kind: "global", position: 50, size: 1_000 })?.name, "Epic");
  assert.equal(tierFor({ kind: "global", position: 200, size: 1_000 })?.name, "Rare");
  assert.equal(tierFor({ kind: "global", position: 900, size: 1_000 })?.name, "Rising");
  assert.equal(tierFor({ kind: "global", position: 1, size: 499 }), null);
});

test("the headline is the best true rank and never a bottom rank", () => {
  const view = rankView(
    { global: { kind: "global", position: 400, size: 1_000 }, language: { kind: "language", language: "Go", position: 2, size: 80 } },
    true,
  );
  assert.equal(view.status, "ranked");
  if (view.status !== "ranked") return;
  assert.equal(view.headline?.text, "Top 3% of Go builders on Outship");
  assert.deepEqual(view.secondary, [], "Top 40% overall isn't headline-worthy");

  const low = rankView({ global: { kind: "global", position: 900, size: 1_000 }, language: null }, true);
  assert.ok(low.status === "ranked" && low.headline === null, "Rising: no weak percentile headline");
  const lowSmall = rankView({ global: { kind: "global", position: 30, size: 37 }, language: null }, true);
  assert.ok(lowSmall.status === "ranked" && lowSmall.headline === null, "no bottom-half 'so far' position");
});

test("ties share a position; ineligible and empty pools are unranked", () => {
  assert.deepEqual(rankView({ global: { kind: "global", position: 1, size: 10 } }, false), { status: "unranked", reason: "under_review" });
  assert.deepEqual(rankView({ global: { kind: "global", position: 1, size: 0 } }, true), { status: "unranked", reason: "empty_pool" });
});

test("countdown only shows steps the builder passed", () => {
  assert.deepEqual(countdownSteps(4), [50, 20, 10, 5]);
  assert.deepEqual(countdownSteps(12), [50, 20]);
  assert.deepEqual(countdownSteps(1), [50, 20, 10, 5]);
});

test("rank wording claims nothing without a rank", () => {
  assert.equal(rankSummary(null, stats("a")).pill, "Rank opens at launch");
  const rising = rankSummary(
    rankView({ global: { kind: "global", position: 900, size: 1_000 } }, true),
    stats("a", { longestStreak: { days: 9, from: null, to: null } }),
  );
  assert.equal(rising.pill, "Rising");
  assert.deepEqual(rising.lines, ["Longest streak: 9 days"]);
  const top = rankSummary(rankView({ global: { kind: "global", position: 8, size: 1_000 } }, true), stats("a"));
  assert.equal(top.pill, "Legendary");
  assert.equal(top.title, "Top 1% of builders on Outship");
});

// ── anti-gaming ─────────────────────────────────────────────────────────────

test("the auto-commit pattern is flagged, ordinary busy years are not", () => {
  const robotDays = Array.from({ length: 60 }, (_, i) => ({ date: `d${i}`, count: 5 }));
  const robot = stats("bot-like", {
    days: robotDays,
    activeShare: 1,
    topRepos: [{ name: "x/log", description: null, stars: 0, language: null, contributions: 300 }],
    publicRepoCommits: 300,
  });
  assert.deepEqual(eligibility(robot), { eligible: false, reason: "auto_commit_pattern" });
  const human = { ...robot, days: robotDays.map((day, i) => ({ ...day, count: (i % 7) + 1 })) };
  assert.deepEqual(eligibility(human), { eligible: true });
  const spread = { ...robot, publicRepoCommits: 600 };
  assert.deepEqual(eligibility(spread), { eligible: true });
});

// ── the store ───────────────────────────────────────────────────────────────

const busy = (login: string, activeShare: number, language = "TypeScript") =>
  stats(login, {
    activeShare,
    cappedVolume: Math.round(activeShare * 1000),
    longestStreak: { days: Math.round(activeShare * 30), from: null, to: null },
    languages: [{ name: language, color: null, share: 1 }],
  });

test("snapshots store lowercase, rank live, and count towards the landing number", async () => {
  const db = d1(migratedDb());
  await saveSnapshot(db, busy("Ada", 0.9), { source: "PUBLIC" });
  await saveSnapshot(db, busy("bob", 0.5), { source: "PUBLIC" });
  await saveSnapshot(db, busy("cy", 0.5, "Rust"), { source: "PUBLIC" });

  const ada = await getSnapshot(db, "ADA", 2026);
  assert.equal(ada?.login, "ada");
  assert.equal(ada?.displayLogin, "Ada");
  assert.equal(ada?.language, "TypeScript");
  assert.equal(await wrappedCount(db, 2026), 3);

  const bob = (await getSnapshot(db, "bob", 2026))!;
  const ranks = await poolRanks(db, bob);
  assert.deepEqual(ranks.global, { kind: "global", position: 2, size: 3 }, "bob and cy tie at #2");
  assert.deepEqual(ranks.language, { kind: "language", language: "TypeScript", position: 2, size: 2 });
});

test("a public refresh never overwrites a signed-in wrap; claiming sticks", async () => {
  const db = d1(migratedDb());
  await saveSnapshot(db, busy("ada", 0.9), { source: "SIGNED_IN", claimed: true });
  await saveSnapshot(db, busy("ada", 0.1), { source: "PUBLIC" });
  const ada = (await getSnapshot(db, "ada", 2026))!;
  assert.equal(ada.source, "SIGNED_IN");
  assert.equal(ada.stats.activeShare, 0.9);
  assert.equal(ada.claimed, true);

  await saveSnapshot(db, busy("bob", 0.4), { source: "PUBLIC" });
  await claimSnapshots(db, "BOB");
  assert.equal((await getSnapshot(db, "bob", 2026))!.claimed, true);
});

test("ineligible wraps are stored but left out of every pool", async () => {
  const db = d1(migratedDb());
  const robotDays = Array.from({ length: 60 }, (_, i) => ({ date: `d${i}`, count: 5 }));
  await saveSnapshot(
    db,
    stats("robot", {
      days: robotDays,
      activeShare: 1,
      cappedVolume: 5000,
      topRepos: [{ name: "x/log", description: null, stars: 0, language: null, contributions: 300 }],
      publicRepoCommits: 300,
    }),
    { source: "PUBLIC" },
  );
  await saveSnapshot(db, busy("ada", 0.2), { source: "PUBLIC" });
  const robot = (await getSnapshot(db, "robot", 2026))!;
  assert.equal(robot.eligible, false);
  assert.equal(robot.reviewReason, "auto_commit_pattern");
  const ada = (await getSnapshot(db, "ada", 2026))!;
  assert.deepEqual((await poolRanks(db, ada)).global, { kind: "global", position: 1, size: 1 });
});

test("freshness: a day old refreshes, a finished year never does", () => {
  const now = new Date("2026-06-02T00:00:00Z");
  assert.equal(isFresh({ year: 2026, generatedAt: new Date("2026-06-01T12:00:00Z") }, now), true);
  assert.equal(isFresh({ year: 2026, generatedAt: new Date("2026-05-31T00:00:00Z") }, now), false);
  assert.equal(isFresh({ year: 2026, generatedAt: new Date("2027-01-01T00:00:01Z") }, new Date("2027-06-01T00:00:00Z")), true);
});

test("the queue gives real positions, once per login, in order", async () => {
  const db = d1(migratedDb());
  assert.equal(await enqueue(db, "Ada", 2026), 1);
  assert.equal(await enqueue(db, "bob", 2026), 2);
  assert.equal(await enqueue(db, "ADA", 2026), 1, "already in line: same place");
  const [first] = await nextJobs(db, 10);
  await finishJob(db, first.id, { ok: true });
  assert.equal(await queuePosition(db, "bob", 2026), 1);
  assert.equal(await queuePosition(db, "ada", 2026), null);
  const [second] = await nextJobs(db, 10);
  await finishJob(db, second.id, { ok: false, error: "unavailable", final: false });
  assert.equal(await queuePosition(db, "bob", 2026), 1, "a retry keeps its place");
});

test("budget is forgotten once GitHub's hour resets; events aggregate", async () => {
  const db = d1(migratedDb());
  const now = new Date("2026-06-01T00:00:00Z");
  await recordBudget(db, 420, "2026-06-01T00:30:00Z");
  assert.equal(await remainingBudget(db, now), 420);
  assert.equal(await remainingBudget(db, new Date("2026-06-01T01:00:00Z")), null);

  await countEvent(db, "generate", { now });
  await countEvent(db, "generate", { now });
  await countEvent(db, "share", { channel: "x", tier: "Epic", now });
  const rows = await db.prepare(`SELECT "event", "channel", "count" FROM "WrappedEvent" ORDER BY "event"`).all<{ event: string; channel: string; count: number }>();
  assert.deepEqual(
    rows.results.map((row) => [row.event, row.channel, Number(row.count)]),
    [["generate", "", 2], ["share", "x", 1]],
  );
});

test("share text uses the true headline rank and real numbers only", async () => {
  const { shareText } = await import("../copy");
  const s = stats("ada", { activeDays: 212, releases: { count: 31, atLeast: false } });
  const top = rankView({ global: { kind: "global", position: 40, size: 1_000 } }, true);
  assert.equal(
    shareText(s, top, "https://wrapped.outship.dev/@ada/2026"),
    "Top 4% of builders on @outshipdev this year. 212 active days, 31 releases shipped. Here's my 2026 Wrapped. Think you outshipped me? https://wrapped.outship.dev/@ada/2026 #OutshipWrapped",
  );
  const early = rankView({ global: { kind: "global", position: 3, size: 37 } }, true);
  assert.match(shareText(s, early, "u"), /^#3 of 37 builders on @outshipdev so far this year\./);
  const low = rankView({ global: { kind: "global", position: 900, size: 1_000 } }, true);
  assert.match(shareText(s, low, "u"), /^My 2026 on @outshipdev\. 212 active days/, "no weak percentile in a share");
  assert.match(shareText(stats("b"), null, "u"), /^My 2026 on @outshipdev\. Here's my 2026 Wrapped/);
});
