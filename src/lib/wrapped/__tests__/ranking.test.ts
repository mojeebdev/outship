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
  recordWrappedOpen,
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
  assert.equal(isFresh({ source: "PUBLIC", year: 2026, generatedAt: new Date("2026-06-01T12:00:00Z") }, now), true);
  assert.equal(isFresh({ source: "PUBLIC", year: 2026, generatedAt: new Date("2026-05-31T00:00:00Z") }, now), false);
  assert.equal(isFresh({ source: "SIGNED_IN", year: 2026, generatedAt: new Date("2026-05-31T00:00:00Z") }, now), false, "signed-in public activity also refreshes after a day");
  assert.equal(isFresh({ source: "PUBLIC", year: 2026, generatedAt: new Date("2027-01-01T00:00:01Z") }, new Date("2027-06-01T00:00:00Z")), true);
});

test("a builder is counted once when their own Wrapped is opened", async () => {
  const db = d1(migratedDb());
  assert.deepEqual(await recordWrappedOpen(db, "Ada", 2026), { count: 1, returning: false });
  assert.deepEqual(await recordWrappedOpen(db, "ADA", 2026), { count: 1, returning: true });
  assert.deepEqual(await recordWrappedOpen(db, "bob", 2026), { count: 2, returning: false });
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

test("boards rank live with shared places; hidden keep their place; languages group case-insensitively", async () => {
  const { boardPage, boardLanguages, indexableWraps } = await import("../store");
  const db = d1(migratedDb());
  await saveSnapshot(db, busy("ada", 0.9, "Rust"), { source: "PUBLIC" });
  await saveSnapshot(db, busy("bob", 0.5, "TypeScript"), { source: "SIGNED_IN", claimed: true });
  await saveSnapshot(db, busy("cy", 0.5, "Rust"), { source: "PUBLIC" });
  await db.prepare(`UPDATE "WrappedSnapshot" SET "hidden" = 1 WHERE "login" = 'cy'`).run();

  const all = await boardPage(db, 2026);
  assert.equal(all.total, 3);
  assert.deepEqual(all.rows.map((row) => [row.login, row.position, row.hidden]), [["ada", 1, false], ["bob", 2, false], ["cy", 2, true]]);

  const rust = await boardPage(db, 2026, { language: "rust" });
  assert.deepEqual(rust.rows.map((row) => [row.login, row.position]), [["ada", 1], ["cy", 2]]);
  assert.deepEqual(await boardLanguages(db, 2026), [{ language: "Rust", count: 2 }, { language: "TypeScript", count: 1 }]);
  assert.deepEqual(await boardLanguages(db, 2026, 2), [{ language: "Rust", count: 2 }]);

  // Only claimed, visible, eligible, non-empty wraps reach the sitemap.
  await db.prepare(`UPDATE "WrappedSnapshot" SET "stats" = json_set("stats", '$.contributions', 10)`).run();
  assert.deepEqual((await indexableWraps(db, 2026)).map((row) => row.login), ["bob"]);
});

test("head-to-head: a winner per category and overall by 2026 Score", async () => {
  const { compare, versusShareText } = await import("../versus");
  const a = busy("ada", 0.9);
  const b = busy("bob", 0.4);
  const result = compare(a, b);
  assert.equal(result.overall, "a");
  assert.ok(result.scoreA > result.scoreB);
  assert.equal(result.categories.find((row) => row.id === "active_days")?.winner, "tie", "both 0 active days in this fixture");
  assert.equal(compare(a, a).overall, "tie");
  assert.equal(
    versusShareText("ada", "bob", result, "https://wrapped.outship.dev/@ada/vs/@bob/2026", 2026),
    "@bob I outshipped you in 2026. Receipts: https://wrapped.outship.dev/@ada/vs/@bob/2026 #OutshipWrapped",
  );
  assert.match(versusShareText("bob", "ada", compare(b, a), "u", 2026), /^@ada outshipped me in 2026\. Rematch in 2027\./);
  const noMerged = compare({ ...a, pullRequestsMerged: null }, b);
  assert.equal(noMerged.categories.some((row) => row.id === "merged"), false, "unmeasurable categories are left out");
});

test("the README card is static SVG with every value escaped", async () => {
  const { readmeCardSvg, readmeMarkdown } = await import("../readme-card");
  const svg = readmeCardSvg(stats("Ada", { activeDays: 9, contributions: 20 }), null);
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.ok(!/<script|on\w+=/i.test(svg), "nothing that runs");
  assert.match(svg, /@Ada/);
  assert.match(svg, /Rank opens at launch/);
  const nasty = readmeCardSvg(stats("x", { contributions: 1, activeDays: 1, topRepos: [] }), null);
  assert.ok(!nasty.includes("<x"), "no raw markup from data");
  assert.equal(
    readmeMarkdown("Ada", 2026),
    "[![@Ada's 2026 Wrapped on Outship](https://wrapped.outship.dev/@ada/2026/card.svg)](https://wrapped.outship.dev/@ada/2026)",
  );
});

test("Outship builders are queued once, hidden ones never, and signed-in ones count as claimed", async () => {
  const { enqueueOutshipBuilders, claimOutshipBuilders, setHidden, nextJobs } = await import("../store");
  const db = d1(migratedDb());
  const add = (id: string, login: string, hidden: number, claimed: boolean) =>
    db
      .prepare(`INSERT INTO "Builder" ("id", "githubId", "githubLogin", "hidden", "claimedAt", "updatedAt") VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`)
      .bind(id, Number(id.slice(1)), login, hidden, claimed ? "2026-11-01T00:00:00Z" : null)
      .run();
  await add("b1", "Ada", 0, true);
  await add("b2", "bob", 0, false);
  await add("b3", "hidey", 1, true);
  await add("b4", "done", 0, true);
  await saveSnapshot(db, busy("done", 0.5), { source: "PUBLIC" });

  assert.equal(await enqueueOutshipBuilders(db, 2026, 10), 2, "ada and bob: not hidden, no wrap yet");
  assert.deepEqual((await nextJobs(db, 10)).map((job) => job.login).sort(), ["ada", "bob"]);
  assert.equal(await enqueueOutshipBuilders(db, 2026, 10), 0, "never queued twice");

  assert.equal(await claimOutshipBuilders(db, 2026), 1, "done signed in to Outship");
  assert.equal((await getSnapshot(db, "done", 2026))!.claimed, true);

  assert.equal(await setHidden(db, "DONE", true), 1);
  assert.equal((await getSnapshot(db, "done", 2026))!.hidden, true);
  await setHidden(db, "done", false);
  assert.equal((await getSnapshot(db, "done", 2026))!.hidden, false);
});

test("head-to-head never names a winner a lower bound can't prove", async () => {
  const { compare } = await import("../versus");
  const a = busy("ada", 0.9);
  const b = busy("bob", 0.4);
  const rel = (x: WrapStats, count: number, atLeast: boolean) => ({ ...x, releases: { count, atLeast } });
  const releases = (x: WrapStats, y: WrapStats) => compare(x, y).categories.find((row) => row.id === "releases")!;
  assert.equal(releases(rel(a, 11, true), rel(b, 0, false)).winner, "a", "11+ beats 0");
  assert.equal(releases(rel(a, 20, true), rel(b, 25, false)).winner, "unknown", "20+ against 25 could go either way");
  assert.equal(releases(rel(a, 30, false), rel(b, 20, true)).winner, "unknown", "30 against 20+: 20+ might pass 30");
  assert.equal(releases(rel(a, 20, true), rel(b, 20, true)).winner, "unknown");
  assert.equal(releases(rel(a, 20, true), rel(b, 5, false)).aAtLeast, true);
});

test("the metrics report counts, never guesses a ratio", async () => {
  const { metricsReport } = await import("../metrics-report");
  const rows = [
    { day: "2026-12-01", event: "landing", channel: "", tier: "", count: 100 },
    { day: "2026-12-01", event: "share", channel: "x", tier: "Epic", count: 4 },
    { day: "2026-12-01", event: "rank_reached", channel: "", tier: "Epic", count: 10 },
    { day: "2026-12-01", event: "referred_wrap", channel: "x", tier: "", count: 2 },
    { day: "2026-11-30", event: "landing", channel: "", tier: "", count: 50 },
  ];
  const text = metricsReport({ day: "2026-12-01", rows, totals: { wraps: 3, claimed: 1, hidden: 0, underReview: 0, signedIn: 1, queued: 0 } });
  assert.match(text, /\| Landing views \| 100 \| 150 \|/);
  assert.match(text, /This day: 0\.50/);
  assert.match(text, /\| x \| 4 \| 0 \| 2 \|/);
  assert.match(text, /\| Epic \| 10 \| 4 \| 40% \|/);
  const empty = metricsReport({ day: "2026-12-02", rows: [], totals: { wraps: 0, claimed: 0, hidden: 0, underReview: 0, signedIn: 0, queued: 0 } });
  assert.match(empty, /This day: n\/a/, "no shares: n/a, not 0");
});

test("country pools: ranked from the public location, opt-out sticks through refreshes", async () => {
  const { boardPage, boardCountries, setCountryOptOut } = await import("../store");
  const db = d1(migratedDb());
  const located = (login: string, share: number, location: string) => ({ ...busy(login, share), location });
  await saveSnapshot(db, located("ada", 0.9, "Lagos, Nigeria"), { source: "PUBLIC" });
  await saveSnapshot(db, located("bob", 0.5, "Abuja"), { source: "PUBLIC" });
  await saveSnapshot(db, located("cy", 0.7, "Earth"), { source: "PUBLIC" });

  const bob = (await getSnapshot(db, "bob", 2026))!;
  assert.equal(bob.country, "NG");
  assert.equal((await getSnapshot(db, "cy", 2026))!.country, null, "no confident country, no country");
  const ranks = await poolRanks(db, bob);
  assert.deepEqual(ranks.country, { kind: "country", country: "NG", position: 2, size: 2 });
  assert.equal(rankLine(ranks.country!).text, "#2 of 2 builders in Nigeria on Outship so far");

  assert.deepEqual(await boardCountries(db, 2026), [{ country: "NG", count: 2 }]);
  assert.deepEqual((await boardPage(db, 2026, { country: "ng" })).rows.map((row) => row.login), ["ada", "bob"]);

  await setCountryOptOut(db, "BOB", true);
  assert.equal((await getSnapshot(db, "bob", 2026))!.country, null);
  await saveSnapshot(db, located("bob", 0.6, "Abuja"), { source: "PUBLIC" });
  assert.equal((await getSnapshot(db, "bob", 2026))!.country, null, "a refresh never brings it back");
  await setCountryOptOut(db, "bob", false);
  assert.equal((await getSnapshot(db, "bob", 2026))!.country, "NG");
});

test("recently wrapped: newest public wraps only, GitHub avatars only", async () => {
  const { recentWraps, setHidden } = await import("../store");
  const db = d1(migratedDb());
  const at = (minutes: number) => new Date(Date.parse("2026-11-30T06:00:00Z") + minutes * 60_000);
  await saveSnapshot(db, stats("Older", { avatarUrl: "https://avatars.githubusercontent.com/u/1?v=4" }), { source: "PUBLIC", cost: 1, now: at(0) });
  await saveSnapshot(db, stats("Newer", { avatarUrl: "https://evil.example/x.png" }), { source: "PUBLIC", cost: 1, now: at(5) });
  await saveSnapshot(db, stats("Hider"), { source: "PUBLIC", cost: 1, now: at(9) });
  await setHidden(db, "hider", true);
  const rows = await recentWraps(db, 2026);
  assert.deepEqual(rows.map((row) => row.displayLogin), ["Newer", "Older"]);
  assert.equal(rows[0].avatarUrl, "https://github.com/newer.png?size=64");
  assert.equal(rows[1].avatarUrl, "https://avatars.githubusercontent.com/u/1?v=4&s=64");
});
