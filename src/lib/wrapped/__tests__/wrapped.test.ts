/**
 * Outship Wrapped: stats, 2026 Score and personas. Run with: npm test
 *
 * The response below is a hand-written test fixture in the shape of GitHub's
 * GraphQL answer. It is only ever used by these tests.
 */

import assert from "node:assert/strict";
import test from "node:test";

import { normalizeLogin, wrapVariables, yearWindow } from "../github";
import { isFresh, SNAPSHOT_MAX_AGE_MS } from "../store";
import { standoutStats } from "../copy";
import { buildStats, currentRun, longestRun, windowLabel, type WrapStats } from "../metrics";
import { personaFor } from "../persona";
import { CEILINGS, MAX_SCORE, logScale, scoreYear } from "../score";

const NOW = new Date("2026-03-10T12:00:00Z");

function response(days: Record<string, number>, overrides: Record<string, unknown> = {}) {
  return {
    data: {
      rateLimit: { cost: 3, remaining: 4997 },
      owner: { __typename: "User", login: "Ada" },
      user: {
        login: "Ada",
        name: "Ada L",
        avatarUrl: "https://avatars.githubusercontent.com/u/1",
        location: "Lagos, Nigeria",
        contributionsCollection: {
          totalCommitContributions: 40,
          totalIssueContributions: 3,
          totalPullRequestContributions: 6,
          totalPullRequestReviewContributions: 4,
          totalRepositoryContributions: 2,
          restrictedContributionsCount: 9,
          contributionCalendar: {
            totalContributions: Object.values(days).reduce((a, b) => a + b, 0),
            weeks: [{ contributionDays: Object.entries(days).map(([date, contributionCount]) => ({ date, contributionCount })) }],
          },
          commitContributionsByRepository: [
            { contributions: { totalCount: 30 }, repository: { nameWithOwner: "ada/engine", description: "An engine", isPrivate: false, isFork: false, stargazerCount: 12, owner: { login: "ada" }, primaryLanguage: { name: "Rust", color: "#dea584" } } },
            { contributions: { totalCount: 10 }, repository: { nameWithOwner: "ada/site", description: null, isPrivate: false, isFork: false, stargazerCount: 0, owner: { login: "ada" }, primaryLanguage: { name: "TypeScript", color: "#3178c6" } } },
            { contributions: { totalCount: 99 }, repository: { nameWithOwner: "ada/secret", description: "hidden", isPrivate: true, isFork: false, stargazerCount: 0, owner: { login: "ada" }, primaryLanguage: { name: "Go", color: null } } },
          ],
          repositoryContributions: {
            totalCount: 3,
            nodes: [
              { repository: { nameWithOwner: "ada/engine", isFork: false, isPrivate: false } },
              { repository: { nameWithOwner: "ada/site", isFork: false, isPrivate: false } },
              { repository: { nameWithOwner: "ada/forked", isFork: true, isPrivate: false } },
            ],
          },
        },
        repositories: {
          nodes: [
            {
              nameWithOwner: "ada/engine",
              pushedAt: "2026-03-01T00:00:00Z",
              releases: {
                totalCount: 3,
                nodes: [
                  { publishedAt: "2026-02-01T00:00:00Z", isDraft: false },
                  { publishedAt: null, isDraft: true },
                  { publishedAt: "2025-12-01T00:00:00Z", isDraft: false },
                ],
              },
            },
          ],
        },
      },
      mergedAll: { issueCount: 5 },
      mergedOthers: { issueCount: 2 },
      ...overrides,
    },
  };
}

const DAYS = {
  "2025-12-31": 50, // before the year: ignored
  "2026-01-01": 2,
  "2026-01-02": 3,
  "2026-01-03": 80, // capped at 50 for volume
  "2026-01-05": 1,
  "2026-03-09": 4,
  "2026-03-10": 0,
  "2026-03-11": 9, // after "now": ignored
};

test("buildStats reads the calendar inside the year only", () => {
  const stats = buildStats(response(DAYS), 2026, NOW)!;
  assert.equal(stats.from, "2026-01-01");
  assert.equal(stats.to, "2026-03-10");
  assert.equal(stats.elapsedDays, 69);
  assert.equal(stats.days.length, 69);
  assert.equal(stats.contributions, 90);
  assert.equal(stats.activeDays, 5);
  assert.equal(stats.cappedVolume, 2 + 3 + 50 + 1 + 4);
  assert.deepEqual(stats.longestStreak, { days: 3, from: "2026-01-01", to: "2026-01-03" });
  assert.equal(stats.currentStreak, 1, "yesterday's run is still alive today");
  assert.equal(stats.bestMonth?.month, 0);
  assert.equal(stats.bestWeekday?.weekday, 6, "Jan 3 2026 is a Saturday");
  assert.equal(windowLabel(stats), "Jan 1 – Mar 10");
});

test("buildStats never shows or weighs private repos", () => {
  const stats = buildStats(response(DAYS), 2026, NOW)!;
  assert.deepEqual(stats.topRepos.map((repo) => repo.name), ["ada/engine", "ada/site"]);
  assert.deepEqual(stats.languages.map((language) => language.name), ["Rust", "TypeScript"]);
  assert.equal(stats.languages[0].share, 0.75);
  assert.equal(stats.privateContributions, 9, "the count GitHub shows publicly, nothing more");
  assert.ok(!JSON.stringify(stats).includes("secret"));
});

test("releases count this year's published releases; new repos exclude forks", () => {
  const stats = buildStats(response(DAYS), 2026, NOW)!;
  assert.deepEqual(stats.releases, { count: 1, atLeast: false });
  assert.equal(stats.newRepos, 2);
  assert.equal(stats.substantialNewRepos, 2, "engine (30) and site (10) both have ≥7 commits");
  assert.equal(stats.pullRequestsMerged, 5);
  assert.equal(stats.pullRequestsMergedElsewhere, 2);
});

test("a release list that may go further is a lower bound", () => {
  const nodes = Array.from({ length: 20 }, () => ({ publishedAt: "2026-02-01T00:00:00Z", isDraft: false }));
  const json = response(DAYS);
  (json.data.user.repositories.nodes[0] as { releases: unknown }).releases = { totalCount: 40, nodes };
  assert.deepEqual(buildStats(json, 2026, NOW)!.releases, { count: 20, atLeast: true });
});

test("missing search results are null, not zero", () => {
  const stats = buildStats(response(DAYS, { mergedAll: null, mergedOthers: undefined }), 2026, NOW)!;
  assert.equal(stats.pullRequestsMerged, null);
  assert.equal(stats.pullRequestsMergedElsewhere, null);
});

test("unexpected shapes give null", () => {
  assert.equal(buildStats({}, 2026, NOW), null);
  assert.equal(buildStats({ data: { user: { login: "a" } } }, 2026, NOW), null);
});

test("zero-activity year has no best month and scores zero", () => {
  const stats = buildStats(response({}, { mergedAll: { issueCount: 0 }, mergedOthers: { issueCount: 0 } }), 2026, NOW)!;
  const empty: WrapStats = { ...stats, releases: { count: 0, atLeast: false }, reviews: 0, issuesOpened: 0, substantialNewRepos: 0 };
  assert.equal(empty.bestMonth, null);
  assert.equal(scoreYear(empty).score, 0);
  assert.equal(personaFor(empty), null);
});

test("streak helpers", () => {
  const d = (counts: number[]) => counts.map((count, i) => ({ date: `2026-01-${String(i + 1).padStart(2, "0")}`, count }));
  assert.equal(longestRun(d([1, 1, 0, 1, 1, 1])).days, 3);
  assert.equal(currentRun(d([1, 1, 0, 1, 1, 0])), 2);
  assert.equal(currentRun(d([1, 0, 0])), 0);
});

test("logScale is 0 at 0, 1 at the ceiling, and clipped", () => {
  assert.equal(logScale(0, 100), 0);
  assert.equal(logScale(100, 100), 1);
  assert.equal(logScale(10_000, 100), 1);
  assert.ok(logScale(10, 100) > 0.5, "diminishing returns: early units are worth the most");
});

test("2026 Score is deterministic, bounded and maxes at 1000", () => {
  const stats = buildStats(response(DAYS), 2026, NOW)!;
  assert.deepEqual(scoreYear(stats), scoreYear(stats));
  const max = scoreYear({
    ...stats,
    releases: { count: CEILINGS.shipping, atLeast: false },
    activeShare: 1,
    longestStreak: { days: CEILINGS.streak, from: null, to: null },
    cappedVolume: CEILINGS.volume,
    reviews: CEILINGS.collaboration,
  });
  assert.equal(max.score, MAX_SCORE);
  const score = scoreYear(stats).score;
  assert.ok(score > 0 && score < MAX_SCORE);
});

test("share cards prioritise a signature project over a repeated language metric", () => {
  const stats = buildStats(response(DAYS), 2026, NOW)!;
  const standout = standoutStats(stats);
  assert.ok(standout.some((item) => item.label === "engine"), "the leading project should appear on the card");
  assert.ok(!standout.some((item) => item.label === "Rust"), "the language fingerprint already has its own story slide");
});

test("personas show the rule that earned them", () => {
  const stats = buildStats(response(DAYS), 2026, NOW)!;
  assert.deepEqual(personaFor({ ...stats, activeShare: 0.81 }), {
    id: "consistent-builder",
    name: "The Consistent Builder",
    because: "you were active on 81% of days",
  });
  const shipper = personaFor({ ...stats, pullRequestsMerged: 94, releases: { count: 11, atLeast: true } });
  assert.equal(shipper?.id, "relentless-shipper");
  assert.equal(shipper?.because, "you shipped 11+ releases and merged 94 pull requests", "each number stays with its own thing");
  assert.equal(personaFor({ ...stats, pullRequestsMerged: 60, releases: { count: 0, atLeast: false } })?.because, "you merged 60 pull requests");
});

test("normalizeLogin accepts handles, @handles and profile URLs only", () => {
  assert.equal(normalizeLogin(" @MojeebDev "), "MojeebDev");
  assert.equal(normalizeLogin("https://github.com/torvalds?tab=repos"), "torvalds");
  assert.equal(normalizeLogin("bad--name"), null);
  assert.equal(normalizeLogin("-lead"), null);
  assert.equal(normalizeLogin("a".repeat(40)), null);
  assert.equal(normalizeLogin("x\" OR 1"), null);
});

test("the window ends now during the year and on Dec 31 after it", () => {
  assert.deepEqual(yearWindow(2026, NOW), { from: "2026-01-01T00:00:00.000Z", to: "2026-03-10T12:00:00.000Z" });
  assert.equal(yearWindow(2026, new Date("2027-02-01T00:00:00Z")).to, "2026-12-31T23:59:59.000Z");
  assert.match(wrapVariables("ada", 2026, NOW).mergedOthers, /-user:ada merged:2026-01-01\.\.2026-03-10$/);
});

test("a year remains provisional until its final snapshot is fetched after year end", () => {
  const beforeClose = new Date("2026-12-31T23:59:59.999Z");
  const atClose = new Date("2027-01-01T00:00:00.000Z");
  assert.equal(isFresh({ generatedAt: beforeClose, year: 2026, source: "PUBLIC" }, atClose), false);
  assert.equal(isFresh({ generatedAt: atClose, year: 2026, source: "PUBLIC" }, atClose), true);
});

test("public wraps refresh daily while signed-in wraps wait for their owner", () => {
  const recent = new Date(NOW.getTime() - 12 * 60 * 60 * 1000);
  const stale = new Date(NOW.getTime() - SNAPSHOT_MAX_AGE_MS - 1);
  assert.equal(isFresh({ generatedAt: recent, year: 2026, source: "PUBLIC" }, NOW), true);
  assert.equal(isFresh({ generatedAt: stale, year: 2026, source: "PUBLIC" }, NOW), false);
  assert.equal(isFresh({ generatedAt: stale, year: 2026, source: "SIGNED_IN" }, NOW), true);
});

test("a partial GitHub answer is never accepted as a wrap", async () => {
  const { fetchWrapWithToken } = await import("../github");
  const reply = (body: unknown) => (async () => new Response(JSON.stringify(body), { status: 200 })) as unknown as typeof fetch;
  const user = { owner: { __typename: "User" }, user: { login: "ada" }, rateLimit: { cost: 1, remaining: 4999, resetAt: "2026-12-01T00:00:00Z" } };

  const ok = await fetchWrapWithToken("ada", 2026, "t", { fetcher: reply({ data: user }) });
  assert.equal(ok.ok, true);
  assert.equal(ok.ok && ok.cost, 1);

  const throttledSearch = await fetchWrapWithToken("ada", 2026, "t", {
    fetcher: reply({ data: { ...user, mergedAll: null }, errors: [{ message: "You have exceeded a secondary rate limit.", path: ["mergedAll"] }] }),
  });
  assert.deepEqual(throttledSearch, { ok: false, reason: "rate_limited" }, "queued, not saved with a lower score");

  const timedOut = await fetchWrapWithToken("ada", 2026, "t", {
    fetcher: reply({ data: { ...user, mergedOthers: null }, errors: [{ type: "TIMEOUT", message: "Timeout", path: ["mergedOthers"] }] }),
  });
  assert.deepEqual(timedOut, { ok: false, reason: "unavailable" });

  const org = await fetchWrapWithToken("acme", 2026, "t", {
    fetcher: reply({ data: { owner: { __typename: "Organization" }, user: null }, errors: [{ type: "NOT_FOUND", path: ["user"] }] }),
  });
  assert.deepEqual(org, { ok: false, reason: "organization" });
  const missing = await fetchWrapWithToken("nobody", 2026, "t", {
    fetcher: reply({ data: { owner: null, user: null }, errors: [{ type: "NOT_FOUND", path: ["owner"] }, { type: "NOT_FOUND", path: ["user"] }] }),
  });
  assert.deepEqual(missing, { ok: false, reason: "not_found" });
});
