// Wrapped's D1 storage (migration 0026): snapshots, live ranks, the queue,
// GitHub's budget and funnel counts. Plain D1 statements, like history.ts.
// Every function takes the D1 binding, so tests run against SQLite built
// from the real migrations.

import type { AiLines } from "./ai-lines";
import { countryFromLocation } from "./country";
import { eligibility } from "./eligibility";
import type { WrapStats } from "./metrics";
import { personaFor } from "./persona";
import type { PoolRank } from "./rank";
import { scoreYear } from "./score";

const HOUR_MS = 3_600_000;
/** A wrap is refreshed from GitHub at most this often. */
export const SNAPSHOT_MAX_AGE_MS = 24 * HOUR_MS;
/** Below this many GraphQL points left, new public wraps wait in line. */
export const QUEUE_BELOW_POINTS = 500;
/** The queue worker keeps this many points in reserve for signed-in users and retries. */
export const QUEUE_RESERVE_POINTS = 200;

export type Source = "PUBLIC" | "SIGNED_IN";

export type Snapshot = {
  login: string;
  year: number;
  displayLogin: string;
  stats: WrapStats;
  score: number;
  language: string | null;
  personaId: string | null;
  eligible: boolean;
  reviewReason: string | null;
  source: Source;
  claimed: boolean;
  hidden: boolean;
  /** ISO code from the public location (migration 0027), or null. */
  country: string | null;
  countryOptOut: boolean;
  /** Checked AI-written lines (migration 0028), or null: the templates are used. */
  aiLines: AiLines | null;
  generatedAt: Date;
};

type Row = {
  login: string;
  year: number;
  displayLogin: string;
  stats: string;
  score: number;
  language: string | null;
  personaId: string | null;
  eligible: number;
  reviewReason: string | null;
  source: Source;
  claimed: number;
  hidden: number;
  country?: string | null;
  countryOptOut?: number;
  aiLines?: string | null;
  generatedAt: string;
};

function fromRow(row: Row): Snapshot {
  return {
    login: row.login,
    year: Number(row.year),
    displayLogin: row.displayLogin,
    stats: JSON.parse(row.stats) as WrapStats,
    score: Number(row.score),
    language: row.language,
    personaId: row.personaId,
    eligible: Number(row.eligible) === 1,
    reviewReason: row.reviewReason,
    source: row.source,
    claimed: Number(row.claimed) === 1,
    hidden: Number(row.hidden) === 1,
    country: row.country ?? null,
    countryOptOut: Number(row.countryOptOut ?? 0) === 1,
    aiLines: parseAiLines(row.aiLines),
    generatedAt: new Date(row.generatedAt),
  };
}

function parseAiLines(value: string | null | undefined): AiLines | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as AiLines;
  } catch {
    return null;
  }
}

/** Store a wrap's checked AI lines (skipped before migration 0028). Cleared on every new GitHub fetch. */
export async function setAiLines(db: D1Database, login: string, year: number, lines: AiLines | null): Promise<void> {
  try {
    await db
      .prepare(`UPDATE "WrappedSnapshot" SET "aiLines" = ? WHERE "login" = ? AND "year" = ?`)
      .bind(lines && Object.keys(lines).length > 0 ? JSON.stringify(lines) : null, login.toLowerCase(), year)
      .run();
  } catch {
    // migration 0028 not applied yet
  }
}

/** AI calls made today (UTC), for the daily cap. */
export async function aiCallsToday(db: D1Database, now = new Date()): Promise<number> {
  return count(
    db.prepare(`SELECT COALESCE(SUM("count"), 0) AS n FROM "WrappedEvent" WHERE "day" = ? AND "event" = 'ai_call'`).bind(now.toISOString().slice(0, 10)),
  );
}

/** Is this snapshot still good, or should GitHub be asked again? A finished year never refreshes. */
export function isFresh(snapshot: Pick<Snapshot, "generatedAt" | "year" | "source">, now = new Date()): boolean {
  const yearEnded = Date.UTC(snapshot.year + 1, 0, 1);
  if (snapshot.generatedAt.getTime() >= yearEnded) return true;
  return now.getTime() - snapshot.generatedAt.getTime() < SNAPSHOT_MAX_AGE_MS;
}

export async function getSnapshot(db: D1Database, login: string, year: number): Promise<Snapshot | null> {
  const row = await db
    .prepare(`SELECT * FROM "WrappedSnapshot" WHERE "login" = ? AND "year" = ?`)
    .bind(login.toLowerCase(), year)
    .first<Row>();
  return row ? fromRow(row) : null;
}

/**
 * Stores a wrap. A public refresh never replaces a signed-in wrap: that one
 * holds private contribution counts only the builder's own token can see,
 * and it's refreshed when they sign in again. Claimed and hidden are kept.
 */
export async function saveSnapshot(
  db: D1Database,
  stats: WrapStats,
  { source, cost = null, claimed = false, now = new Date() }: { source: Source; cost?: number | null; claimed?: boolean; now?: Date },
): Promise<Snapshot> {
  const { score } = scoreYear(stats);
  const verdict = eligibility(stats);
  const login = stats.login.toLowerCase();
  const language = stats.languages[0]?.name ?? null;
  await db
    .prepare(
      `INSERT INTO "WrappedSnapshot" ("login", "year", "displayLogin", "stats", "score", "language", "personaId", "eligible",
         "reviewReason", "source", "claimed", "graphqlCost", "generatedAt")
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT ("login", "year") DO UPDATE SET
         "displayLogin" = excluded."displayLogin", "stats" = excluded."stats", "score" = excluded."score",
         "language" = excluded."language", "personaId" = excluded."personaId", "eligible" = excluded."eligible",
         "reviewReason" = excluded."reviewReason", "source" = excluded."source",
         "claimed" = MAX("WrappedSnapshot"."claimed", excluded."claimed"),
         "graphqlCost" = excluded."graphqlCost", "generatedAt" = excluded."generatedAt"
       WHERE excluded."source" = 'SIGNED_IN' OR "WrappedSnapshot"."source" = 'PUBLIC'`,
    )
    .bind(
      login,
      stats.year,
      stats.login,
      JSON.stringify(stats),
      score,
      language,
      personaFor(stats)?.id ?? null,
      verdict.eligible ? 1 : 0,
      verdict.eligible ? null : verdict.reason,
      source,
      claimed ? 1 : 0,
      cost,
      now.toISOString(),
    )
    .run();
  const saved = (await getSnapshot(db, login, stats.year))!;
  return { ...saved, country: await applyCountry(db, saved) };
}

/**
 * The country column (migration 0027), from the stored wrap's own public
 * location, unless the owner removed it. A database without 0027 is skipped.
 */
async function applyCountry(db: D1Database, saved: Snapshot): Promise<string | null> {
  const country = saved.countryOptOut ? null : (countryFromLocation(saved.stats.location)?.code ?? null);
  try {
    await db
      .prepare(`UPDATE "WrappedSnapshot" SET "country" = CASE WHEN "countryOptOut" = 1 THEN NULL ELSE ? END WHERE "login" = ? AND "year" = ?`)
      .bind(country, saved.login, saved.year)
      .run();
    return country;
  } catch {
    return null;
  }
}

/** The owner removes their country from ranks and boards (or brings it back). */
export async function setCountryOptOut(db: D1Database, login: string, optOut: boolean): Promise<void> {
  await db.prepare(`UPDATE "WrappedSnapshot" SET "countryOptOut" = ? WHERE "login" = ?`).bind(optOut ? 1 : 0, login.toLowerCase()).run();
  const { results } = await db.prepare(`SELECT * FROM "WrappedSnapshot" WHERE "login" = ?`).bind(login.toLowerCase()).all<Row>();
  for (const row of results) await applyCountry(db, fromRow(row));
}

/** Marks a builder's wraps as claimed (they signed in). */
export async function claimSnapshots(db: D1Database, login: string): Promise<void> {
  await db.prepare(`UPDATE "WrappedSnapshot" SET "claimed" = 1 WHERE "login" = ?`).bind(login.toLowerCase()).run();
}

const count = async (statement: D1PreparedStatement) => Number((await statement.first<{ n: number }>())?.n ?? 0);

/** Live ranks: the overall pool and the builder's top-language pool. Ineligible wraps aren't in any pool. */
export async function poolRanks(
  db: D1Database,
  snapshot: Pick<Snapshot, "year" | "score" | "language"> & { country?: string | null },
): Promise<{ global: PoolRank; language: PoolRank | null; country: PoolRank | null }> {
  const where = `"year" = ? AND "eligible" = 1`;
  const [size, above] = await Promise.all([
    count(db.prepare(`SELECT COUNT(*) AS n FROM "WrappedSnapshot" WHERE ${where}`).bind(snapshot.year)),
    count(db.prepare(`SELECT COUNT(*) AS n FROM "WrappedSnapshot" WHERE ${where} AND "score" > ?`).bind(snapshot.year, snapshot.score)),
  ]);
  const global: PoolRank = { kind: "global", position: above + 1, size };
  const country = await countryRank(db, snapshot);
  if (!snapshot.language) return { global, language: null, country };
  const [languageSize, languageAbove] = await Promise.all([
    count(db.prepare(`SELECT COUNT(*) AS n FROM "WrappedSnapshot" WHERE ${where} AND "language" = ?`).bind(snapshot.year, snapshot.language)),
    count(
      db
        .prepare(`SELECT COUNT(*) AS n FROM "WrappedSnapshot" WHERE ${where} AND "language" = ? AND "score" > ?`)
        .bind(snapshot.year, snapshot.language, snapshot.score),
    ),
  ]);
  return { global, language: { kind: "language", language: snapshot.language, position: languageAbove + 1, size: languageSize }, country };
}

async function countryRank(db: D1Database, snapshot: { year: number; score: number; country?: string | null }): Promise<PoolRank | null> {
  if (!snapshot.country) return null;
  try {
    const where = `"year" = ? AND "eligible" = 1 AND "country" = ?`;
    const [size, above] = await Promise.all([
      count(db.prepare(`SELECT COUNT(*) AS n FROM "WrappedSnapshot" WHERE ${where}`).bind(snapshot.year, snapshot.country)),
      count(db.prepare(`SELECT COUNT(*) AS n FROM "WrappedSnapshot" WHERE ${where} AND "score" > ?`).bind(snapshot.year, snapshot.country, snapshot.score)),
    ]);
    return { kind: "country", country: snapshot.country, position: above + 1, size };
  } catch {
    return null; // migration 0027 not applied yet
  }
}

/** Builders whose own Wrapped has been opened at least once this year. */
export async function recordWrappedOpen(
  db: D1Database,
  login: string,
  year: number,
): Promise<{ count: number; returning: boolean }> {
  const result = await db
    .prepare(`INSERT OR IGNORE INTO "WrappedOpen" ("login", "year") VALUES (?, ?)`)
    .bind(login.toLowerCase(), year)
    .run();
  const total = await count(db.prepare(`SELECT COUNT(*) AS n FROM "WrappedOpen" WHERE "year" = ?`).bind(year));
  const changes = Number((result as { meta?: { changes?: number } }).meta?.changes ?? 0);
  return { count: total, returning: changes === 0 };
}



export type BuilderTwin = {
  login: string;
  displayLogin: string;
  avatarUrl: string;
  sharedOn: "persona" | "language" | "both";
};

/** Finds the closest public, eligible builder with shared developer DNA in this year's Outship pool. */
export async function findBuilderTwin(
  db: D1Database,
  stats: WrapStats,
): Promise<BuilderTwin | null> {
  const personaId = personaFor(stats)?.id ?? null;
  const language = stats.languages[0]?.name ?? null;
  if (!personaId && !language) return null;
  const row = await db
    .prepare(
      `SELECT "login", "displayLogin", json_extract("stats", '$.avatarUrl') AS "avatarUrl",
              CASE
                WHEN "personaId" = ? AND "language" = ? THEN 'both'
                WHEN "personaId" = ? THEN 'persona'
                ELSE 'language'
              END AS "sharedOn"
         FROM "WrappedSnapshot"
        WHERE "year" = ? AND "eligible" = 1 AND "hidden" = 0 AND "login" <> ?
          AND (("personaId" IS NOT NULL AND "personaId" = ?) OR ("language" IS NOT NULL AND "language" = ?))
        ORDER BY
          CASE WHEN "personaId" = ? AND "language" = ? THEN 0
               WHEN "personaId" = ? THEN 1 ELSE 2 END,
          ABS("score" - (SELECT "score" FROM "WrappedSnapshot" WHERE "login" = ? AND "year" = ?)) ASC,
          "login" ASC
        LIMIT 1`,
    )
    .bind(personaId, language, personaId, stats.year, stats.login.toLowerCase(), personaId, language,
      personaId, language, personaId, stats.login.toLowerCase(), stats.year)
    .first<{ login: string; displayLogin: string; avatarUrl: string | null; sharedOn: "persona" | "language" | "both" }>();
  if (!row) return null;
  const avatarUrl = row.avatarUrl && /^https:\/\/avatars\.githubusercontent\.com\//.test(row.avatarUrl)
    ? row.avatarUrl
    : `https://github.com/${encodeURIComponent(row.login)}.png?size=160`;
  return { login: row.login, displayLogin: row.displayLogin, avatarUrl, sharedOn: row.sharedOn };
}

/** Builders wrapped so far this year: a real count of stored wraps, for the landing page. */
export async function wrappedCount(db: D1Database, year: number): Promise<number> {
  return count(db.prepare(`SELECT COUNT(*) AS n FROM "WrappedSnapshot" WHERE "year" = ?`).bind(year));
}

export type RecentWrap = { login: string; displayLogin: string; avatarUrl: string };

/** GitHub's own avatar host only; anything else falls back to github.com/{login}.png. */
function avatarFor(login: string, stored: string | null): string {
  if (stored && /^https:\/\/avatars\.githubusercontent\.com\//.test(stored)) {
    return `${stored}${stored.includes("?") ? "&" : "?"}s=64`;
  }
  return `https://github.com/${encodeURIComponent(login)}.png?size=64`;
}

/**
 * The latest wraps for the "recently wrapped" strip, newest first. Only wraps
 * a board would name: hidden wraps (their owner hid them) and wraps held for
 * review never appear.
 */
export async function recentWraps(db: D1Database, year: number, limit = 24): Promise<RecentWrap[]> {
  const { results } = await db
    .prepare(
      `SELECT "login", "displayLogin", json_extract("stats", '$.avatarUrl') AS "avatarUrl"
         FROM "WrappedSnapshot"
        WHERE "year" = ? AND "hidden" = 0 AND "eligible" = 1
        ORDER BY "createdAt" DESC, "login" ASC
        LIMIT ?`,
    )
    .bind(year, limit)
    .all<{ login: string; displayLogin: string; avatarUrl: string | null }>();
  return results.map((row) => ({ login: row.login, displayLogin: row.displayLogin, avatarUrl: avatarFor(row.login, row.avatarUrl) }));
}

// ── GitHub's budget ──────────────────────────────────────────────────────────

export async function recordBudget(db: D1Database, remaining: number | null, resetAt: string | null): Promise<void> {
  if (remaining === null || !resetAt) return;
  await db
    .prepare(
      `INSERT INTO "WrappedBudget" ("id", "remaining", "resetAt", "updatedAt") VALUES (1, ?, ?, ?)
       ON CONFLICT ("id") DO UPDATE SET "remaining" = excluded."remaining", "resetAt" = excluded."resetAt", "updatedAt" = excluded."updatedAt"`,
    )
    .bind(remaining, resetAt, new Date().toISOString())
    .run();
}

/** Points GitHub last said were left, or null if unknown or the hour has since reset. */
export async function remainingBudget(db: D1Database, now = new Date()): Promise<number | null> {
  const row = await db.prepare(`SELECT "remaining", "resetAt" FROM "WrappedBudget" WHERE "id" = 1`).first<{ remaining: number; resetAt: string }>();
  if (!row || Date.parse(row.resetAt) <= now.getTime()) return null;
  return Number(row.remaining);
}

// ── the queue ────────────────────────────────────────────────────────────────

/** Puts a login in line (once) and returns its real position: 1 is next. */
export async function enqueue(db: D1Database, login: string, year: number): Promise<number> {
  const key = login.toLowerCase();
  await db
    .prepare(`INSERT INTO "WrappedJob" ("login", "year") VALUES (?, ?) ON CONFLICT DO NOTHING`)
    .bind(key, year)
    .run();
  return (await queuePosition(db, key, year)) ?? 1;
}

export async function queuePosition(db: D1Database, login: string, year: number): Promise<number | null> {
  const job = await db
    .prepare(`SELECT "id" FROM "WrappedJob" WHERE "login" = ? AND "year" = ? AND "status" = 'PENDING'`)
    .bind(login.toLowerCase(), year)
    .first<{ id: number }>();
  if (!job) return null;
  return count(db.prepare(`SELECT COUNT(*) AS n FROM "WrappedJob" WHERE "status" = 'PENDING' AND "id" <= ?`).bind(job.id));
}

export async function queueDepth(db: D1Database): Promise<number> {
  return count(db.prepare(`SELECT COUNT(*) AS n FROM "WrappedJob" WHERE "status" = 'PENDING'`));
}

export async function nextJobs(db: D1Database, limit: number): Promise<{ id: number; login: string; year: number; attempts: number }[]> {
  const { results } = await db
    .prepare(`SELECT "id", "login", "year", "attempts" FROM "WrappedJob" WHERE "status" = 'PENDING' ORDER BY "id" LIMIT ?`)
    .bind(limit)
    .all<{ id: number; login: string; year: number; attempts: number }>();
  return results.map((job) => ({ ...job, id: Number(job.id), year: Number(job.year), attempts: Number(job.attempts) }));
}

/** Done, failed for good (after three tries), or back in line for another try. */
export async function finishJob(db: D1Database, id: number, outcome: { ok: true } | { ok: false; error: string; final: boolean }): Promise<void> {
  const status = outcome.ok ? "DONE" : outcome.final ? "FAILED" : "PENDING";
  await db
    .prepare(`UPDATE "WrappedJob" SET "status" = ?, "attempts" = "attempts" + 1, "error" = ?, "updatedAt" = ? WHERE "id" = ?`)
    .bind(status, outcome.ok ? null : outcome.error, new Date().toISOString(), id)
    .run();
}

// ── funnel counts ────────────────────────────────────────────────────────────

export const FUNNEL_EVENTS = ["landing", "generate", "story_complete", "rank_reached", "share", "referred_visit", "referred_wrap", "claim", "ai_call"] as const;
export type FunnelEvent = (typeof FUNNEL_EVENTS)[number];

/** One more of an event today (UTC). Aggregate only: nothing about who. */
export async function countEvent(
  db: D1Database,
  event: FunnelEvent,
  { channel = "", tier = "", now = new Date() }: { channel?: string; tier?: string; now?: Date } = {},
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO "WrappedEvent" ("day", "event", "channel", "tier", "count") VALUES (?, ?, ?, ?, 1)
       ON CONFLICT ("day", "event", "channel", "tier") DO UPDATE SET "count" = "count" + 1`,
    )
    .bind(now.toISOString().slice(0, 10), event, channel.slice(0, 32), tier.slice(0, 32))
    .run();
}

// ── leaderboards and the sitemap ─────────────────────────────────────────────

export const BOARD_PAGE_SIZE = 50;

export type BoardRow = {
  login: string;
  displayLogin: string;
  score: number;
  language: string | null;
  claimed: boolean;
  hidden: boolean;
  /** 1 + how many in this board scored higher: equal scores share a place. */
  position: number;
};

/**
 * One page of a board: every eligible wrap this year, or one language's.
 * Hidden wraps keep their place (they count towards ranks) but the page
 * shows them without a name or link.
 */
export async function boardPage(
  db: D1Database,
  year: number,
  { language = null, country = null, page = 1 }: { language?: string | null; country?: string | null; page?: number } = {},
): Promise<{ rows: BoardRow[]; total: number }> {
  const where = `"year" = ? AND "eligible" = 1${language ? ` AND lower("language") = lower(?)` : ""}${country ? ` AND "country" = ?` : ""}`;
  const binds: unknown[] = [year, ...(language ? [language] : []), ...(country ? [country.toUpperCase()] : [])];
  const offset = (Math.max(1, page) - 1) * BOARD_PAGE_SIZE;
  const [total, { results }] = await Promise.all([
    count(db.prepare(`SELECT COUNT(*) AS n FROM "WrappedSnapshot" WHERE ${where}`).bind(...binds)),
    db
      .prepare(
        `SELECT "login", "displayLogin", "score", "language", "claimed", "hidden",
                RANK() OVER (ORDER BY "score" DESC) AS "position"
           FROM "WrappedSnapshot" WHERE ${where}
          ORDER BY "score" DESC, "login" ASC LIMIT ? OFFSET ?`,
      )
      .bind(...binds, BOARD_PAGE_SIZE, offset)
      .all<{ login: string; displayLogin: string; score: number; language: string | null; claimed: number; hidden: number; position: number }>(),
  ]);
  return {
    total,
    rows: results.map((row) => ({
      login: row.login,
      displayLogin: row.displayLogin,
      score: Number(row.score),
      language: row.language,
      claimed: Number(row.claimed) === 1,
      hidden: Number(row.hidden) === 1,
      position: Number(row.position),
    })),
  };
}

/** Languages with at least `min` eligible wraps, biggest first. */
export async function boardLanguages(db: D1Database, year: number, min = 1): Promise<{ language: string; count: number }[]> {
  const { results } = await db
    .prepare(
      `SELECT "language", COUNT(*) AS n FROM "WrappedSnapshot"
        WHERE "year" = ? AND "eligible" = 1 AND "language" IS NOT NULL
        GROUP BY "language" HAVING COUNT(*) >= ? ORDER BY n DESC, "language" ASC LIMIT 100`,
    )
    .bind(year, min)
    .all<{ language: string; n: number }>();
  return results.map((row) => ({ language: row.language, count: Number(row.n) }));
}

/** Countries with at least `min` eligible wraps, biggest first ([] before migration 0027). */
export async function boardCountries(db: D1Database, year: number, min = 1): Promise<{ country: string; count: number }[]> {
  try {
    const { results } = await db
      .prepare(
        `SELECT "country", COUNT(*) AS n FROM "WrappedSnapshot"
          WHERE "year" = ? AND "eligible" = 1 AND "country" IS NOT NULL
          GROUP BY "country" HAVING COUNT(*) >= ? ORDER BY n DESC, "country" ASC LIMIT 250`,
      )
      .bind(year, min)
      .all<{ country: string; n: number }>();
    return results.map((row) => ({ country: row.country, count: Number(row.n) }));
  } catch {
    return [];
  }
}

/** Wraps search engines may index: claimed, eligible, not hidden, not empty. */
export async function indexableWraps(db: D1Database, year: number, limit = 45_000): Promise<{ login: string; generatedAt: string }[]> {
  const { results } = await db
    .prepare(
      `SELECT "login", "generatedAt" FROM "WrappedSnapshot"
        WHERE "year" = ? AND "claimed" = 1 AND "eligible" = 1 AND "hidden" = 0
          AND json_extract("stats", '$.contributions') > 0
        ORDER BY "score" DESC LIMIT ?`,
    )
    .bind(year, limit)
    .all<{ login: string; generatedAt: string }>();
  return results;
}

// ── visibility and the Outship builder pool ───────────────────────────────────

/** A signed-in builder hides or shows their own wraps. Hidden wraps keep counting towards ranks, without a name. */
export async function setHidden(db: D1Database, login: string, hidden: boolean): Promise<number> {
  const result = await db.prepare(`UPDATE "WrappedSnapshot" SET "hidden" = ? WHERE "login" = ?`).bind(hidden ? 1 : 0, login.toLowerCase()).run();
  return Number((result as { meta?: { changes?: number } }).meta?.changes ?? 0);
}

/**
 * Existing Outship builders join the pool through a real fetch (DECISIONS.md):
 * queue up to `limit` visible builders who have no wrap and have never been
 * queued for this year. Each is fetched once; a failure isn't retried forever.
 */
export async function enqueueOutshipBuilders(db: D1Database, year: number, limit: number): Promise<number> {
  const result = await db
    .prepare(
      `INSERT OR IGNORE INTO "WrappedJob" ("login", "year")
       SELECT lower(b."githubLogin"), ? FROM "Builder" b
        WHERE b."hidden" = 0
          AND NOT EXISTS (SELECT 1 FROM "WrappedSnapshot" s WHERE s."login" = lower(b."githubLogin") AND s."year" = ?)
          AND NOT EXISTS (SELECT 1 FROM "WrappedJob" j WHERE j."login" = lower(b."githubLogin") AND j."year" = ?)
        ORDER BY b."createdAt" ASC
        LIMIT ?`,
    )
    .bind(year, year, year, limit)
    .run();
  return Number((result as { meta?: { changes?: number } }).meta?.changes ?? 0);
}

/** Wraps of builders who signed in to Outship count as claimed: it's the same GitHub account. */
/**
 * Re-queues old public snapshots in small batches. Signed-in snapshots are
 * deliberately excluded: only their owner can refresh the private counts.
 * Completed jobs can be queued again; recently failed jobs get a 24-hour
 * cooldown, and the partial unique index prevents duplicate pending jobs.
 */
export async function enqueueStalePublicWraps(db: D1Database, year: number, limit: number, now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - SNAPSHOT_MAX_AGE_MS).toISOString();
  const result = await db
    .prepare(
      `INSERT OR IGNORE INTO "WrappedJob" ("login", "year")
       SELECT "login", "year" FROM "WrappedSnapshot" s
        WHERE s."year" = ? AND s."source" = 'PUBLIC' AND s."generatedAt" <= ?
          AND NOT EXISTS (
            SELECT 1 FROM "WrappedJob" j
             WHERE j."login" = s."login" AND j."year" = s."year"
               AND j."status" = 'FAILED' AND j."updatedAt" > ?
          )
        ORDER BY s."generatedAt" ASC, s."login" ASC
        LIMIT ?`,
    )
    .bind(year, cutoff, cutoff, limit)
    .run();
  return Number((result as { meta?: { changes?: number } }).meta?.changes ?? 0);
}

export async function claimOutshipBuilders(db: D1Database, year: number): Promise<number> {
  const result = await db
    .prepare(
      `UPDATE "WrappedSnapshot" SET "claimed" = 1
        WHERE "year" = ? AND "claimed" = 0
          AND "login" IN (SELECT lower("githubLogin") FROM "Builder" WHERE "claimedAt" IS NOT NULL AND "hidden" = 0)`,
    )
    .bind(year)
    .run();
  return Number((result as { meta?: { changes?: number } }).meta?.changes ?? 0);
}

// ── year attestations on Base (migration 0029) ───────────────────────────────

export type WrapAttestationRow = { uid: string; wallet: string; txHash: string | null; attestedAt: string };

export async function getWrapAttestation(db: D1Database, login: string, year: number): Promise<WrapAttestationRow | null> {
  try {
    return await db
      .prepare(`SELECT "uid", "wallet", "txHash", "attestedAt" FROM "WrappedAttestation" WHERE "login" = ? AND "year" = ?`)
      .bind(login.toLowerCase(), year)
      .first<WrapAttestationRow>();
  } catch {
    return null; // migration 0029 not applied yet
  }
}

/** Records a verified attestation. The first one for a login and year stays: the resolver allows only one. */
export async function saveWrapAttestation(db: D1Database, login: string, year: number, uid: string, wallet: string, txHash: string | null): Promise<void> {
  await db
    .prepare(`INSERT OR IGNORE INTO "WrappedAttestation" ("login", "year", "uid", "wallet", "txHash") VALUES (?, ?, ?, ?, ?)`)
    .bind(login.toLowerCase(), year, uid, wallet, txHash)
    .run();
}
