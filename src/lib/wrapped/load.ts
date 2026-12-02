// Server side of a wrap. In order:
//   1. a stored snapshot that's still fresh (D1, migration 0026);
//   2. if GitHub's hourly budget is low, a real place in the queue;
//   3. otherwise one GitHub query, stored as the new snapshot.
// If GitHub fails and an older snapshot exists, that one is served (with its
// date) rather than an error. If migration 0026 hasn't been applied yet,
// storage is skipped and wraps are simply fetched and edge-cached.

import { getCloudflareContext } from "@opennextjs/cloudflare";

import { adminLogins } from "@/lib/admin-logins";
import { getDb } from "@/lib/db";
import { clientIdentifier, consumeRateLimit } from "@/lib/rate-limit";
import { fetchWrapData, fetchWrapWithToken, normalizeLogin, resolveInstallationId, type FetchFailure, type FetchSuccess } from "./github";
import { DEFAULT_DAILY_CAP, reusableLines, writeLines, type AiLines } from "./ai-lines";
import { buildStats, type WrapStats } from "./metrics";
import { rankView, type RankView } from "./rank";
import {
  aiCallsToday,
  setAiLines,
  QUEUE_BELOW_POINTS,
  QUEUE_RESERVE_POINTS,
  claimSnapshots,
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
  type Snapshot,
} from "./store";

export const WRAP_YEAR = 2026;
const CACHE_TTL_SECONDS = 3_600;
const CACHE_VERSION = "v2";
const OWNER_ACCOUNTS = ["blindspotlab-limited"];

export type WrapResult =
  | { ok: true; stats: WrapStats; snapshot: Snapshot | null; cached: boolean; /** True only when this request made a wrap that didn't exist before. */ created?: boolean }
  | { ok: false; reason: "queued"; position: number }
  | FetchFailure;

type CacheLike = { match(request: Request): Promise<Response | undefined>; put(request: Request, response: Response): Promise<void> };
function edgeCache(): CacheLike | null {
  return (globalThis as { caches?: { default?: CacheLike } }).caches?.default ?? null;
}
const cacheKey = (login: string, year: number) =>
  new Request(`https://outship.dev/__wrapped/${CACHE_VERSION}/${year}/${login.toLowerCase()}`);

async function installationLookup(admins: string[]): Promise<number | null> {
  const db = await getDb();
  const accounts = [...OWNER_ACCOUNTS, ...admins];
  const installs = await db.installation.findMany({
    where: { deletedAt: null, suspendedAt: null },
    select: { id: true, accountLogin: true },
  });
  const match = installs
    .filter((install) => accounts.includes(install.accountLogin.toLowerCase()))
    .sort((a, b) => accounts.indexOf(a.accountLogin.toLowerCase()) - accounts.indexOf(b.accountLogin.toLowerCase()))[0];
  return match?.id ?? null;
}

/** Runs a storage call, or gives `fallback` if D1 or migration 0026 isn't there. */
async function stored<T>(work: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await work();
  } catch (error) {
    console.warn("wrapped: storage unavailable", error instanceof Error ? error.message : error);
    return fallback;
  }
}

async function publicFetch(login: string, year: number): Promise<FetchSuccess | FetchFailure> {
  const { env } = await getCloudflareContext({ async: true });
  const installationId = await resolveInstallationId(env.WRAPPED_GITHUB_INSTALLATION_ID, () =>
    installationLookup(adminLogins(env.ADMIN_GITHUB_LOGINS)).catch(() => null),
  );
  return fetchWrapData(login, year, installationId, { appId: env.GITHUB_APP_ID, privateKey: env.GITHUB_APP_PRIVATE_KEY });
}

/** How long a fresh wrap waits for its AI lines before showing the templates (the lines are saved when they arrive). */
const AI_WAIT_MS = 2_500;

/**
 * Writes (or clears) the AI lines for a wrap that was just saved, so lines
 * never outlive the numbers they were written from. A wrap a public refresh
 * didn't overwrite (a signed-in one) keeps its lines. Never blocks a wrap:
 * after AI_WAIT_MS the templates show and the lines are saved in the background.
 */
async function withAiLines(db: D1Database, snapshot: Snapshot | null, savedAt: Date, previous: Snapshot | null = null): Promise<Snapshot | null> {
  if (!snapshot || snapshot.generatedAt.getTime() !== savedAt.getTime()) return snapshot;
  // A refresh whose numbers didn't change keeps its lines: no model call.
  const kept = previous ? reusableLines(previous.stats, previous.aiLines, snapshot.stats) : null;
  if (kept) {
    await stored(() => setAiLines(db, snapshot.login, snapshot.year, kept), undefined);
    return { ...snapshot, aiLines: kept };
  }
  const { env, ctx } = await getCloudflareContext({ async: true });
  const work = (async (): Promise<AiLines | null> => {
    if (env.WRAPPED_AI === "off" || !env.OPENROUTER_API_KEY) {
      await setAiLines(db, snapshot.login, snapshot.year, null);
      return null;
    }
    const cap = Number(env.WRAPPED_AI_DAILY_CAP) || DEFAULT_DAILY_CAP;
    if ((await stored(() => aiCallsToday(db), 0)) >= cap) {
      console.log("wrapped: ai lines skipped (daily cap)");
      await setAiLines(db, snapshot.login, snapshot.year, null);
      return null;
    }
    await stored(() => countEvent(db, "ai_call"), undefined);
    const result = await writeLines(snapshot.stats, { apiKey: env.OPENROUTER_API_KEY, model: env.WRAPPED_AI_MODEL });
    if (result.ok) console.log(`wrapped: ai lines=${Object.keys(result.lines).length} cost=${result.cost} model=${result.model}`);
    else console.log(`wrapped: ai lines skipped (${result.reason})`);
    const lines = result.ok && Object.keys(result.lines).length > 0 ? result.lines : null;
    await setAiLines(db, snapshot.login, snapshot.year, lines);
    return lines;
  })().catch(() => null);
  const late = Symbol("late");
  const first = await Promise.race([work, new Promise<typeof late>((resolve) => setTimeout(() => resolve(late), AI_WAIT_MS))]);
  if (first === late) {
    ctx.waitUntil(work);
    return { ...snapshot, aiLines: null };
  }
  return { ...snapshot, aiLines: first };
}

/** Fetch, build and store one public wrap. Shared by page loads and the queue. */
async function generate(db: D1Database, login: string, year: number): Promise<{ ok: true; stats: WrapStats; snapshot: Snapshot | null } | FetchFailure> {
  const started = Date.now();
  const fetched = await publicFetch(login, year);
  if (!fetched.ok) return fetched;
  await stored(() => recordBudget(db, fetched.remaining, fetched.resetAt), undefined);
  const stats = buildStats(fetched.json, year);
  if (!stats) return { ok: false, reason: "unavailable" };
  const previous = await stored(() => getSnapshot(db, login, year), null);
  // Refresh public activity daily without discarding the last owner-verified
  // private contribution count. That count is refreshed on the next sign-in.
  const refreshedStats =
    previous?.source === "SIGNED_IN"
      ? { ...stats, privateContributions: previous.stats.privateContributions }
      : stats;
  const savedAt = new Date();
  const saved = await stored(
    () => saveSnapshot(db, refreshedStats, { source: previous?.source === "SIGNED_IN" ? "SIGNED_IN" : "PUBLIC", cost: fetched.cost, now: savedAt }),
    null,
  );
  const snapshot = await withAiLines(db, saved, savedAt, previous);
  await stored(() => countEvent(db, "generate"), undefined);
  console.log(`wrapped: built ${stats.login} in ${Date.now() - started}ms, cost ${fetched.cost}`);
  return { ok: true, stats: snapshot?.stats ?? refreshedStats, snapshot };
}

/**
 * The year's wrap for one handle. `request` identifies the caller for the
 * per-IP limit; stored and cached wraps don't count against it.
 */
export async function loadWrap(rawHandle: string, request: Request | null, year = WRAP_YEAR): Promise<WrapResult> {
  const login = normalizeLogin(rawHandle);
  if (!login) return { ok: false, reason: "invalid" };
  const { env } = await getCloudflareContext({ async: true });
  const db = env.DB;

  const existing = await stored(() => getSnapshot(db, login, year), null);
  if (existing && isFresh(existing)) return { ok: true, stats: existing.stats, snapshot: existing, cached: true };

  const cache = edgeCache();
  if (!existing) {
    try {
      const hit = await cache?.match(cacheKey(login, year));
      if (hit) return { ok: true, stats: (await hit.json()) as WrapStats, snapshot: null, cached: true };
    } catch {
      // A cache miss is never a reason to fail.
    }
  }

  // Already waiting in line: say where, don't jump it.
  const waiting = await stored(() => queuePosition(db, login, year), null);
  if (waiting !== null) return { ok: false, reason: "queued", position: waiting };

  if (request) {
    const verdict = await consumeRateLimit(clientIdentifier(request), "wrapped", [
      { name: "minute", windowSeconds: 60, max: 10 },
      { name: "hour", windowSeconds: 3_600, max: 60 },
    ]);
    if (!verdict.allowed) return { ok: false, reason: "rate_limited" };
  }

  const budget = await stored(() => remainingBudget(db), null);
  if (budget !== null && budget < QUEUE_BELOW_POINTS) {
    // A stale snapshot can still be served while its refresh waits for GitHub's
    // budget to recover. Queue it instead of leaving it stale indefinitely.
    const position = await stored(() => enqueue(db, login, year), null);
    if (existing) return { ok: true, stats: existing.stats, snapshot: existing, cached: true };
    if (position !== null) return { ok: false, reason: "queued", position };
  }

  const result = await generate(db, login, year);
  if (!result.ok) {
    if (existing) return { ok: true, stats: existing.stats, snapshot: existing, cached: true };
    if (result.reason === "rate_limited") {
      const position = await stored(() => enqueue(db, login, year), null);
      if (position !== null) return { ok: false, reason: "queued", position };
    }
    return result;
  }

  if (!result.snapshot) {
    try {
      await cache?.put(
        cacheKey(login, year),
        new Response(JSON.stringify(result.stats), {
          headers: { "content-type": "application/json", "cache-control": `max-age=${CACHE_TTL_SECONDS}` },
        }),
      );
    } catch {
      // Uncached is fine.
    }
  }
  return { ok: true, stats: result.stats, snapshot: result.snapshot, cached: false, created: !existing };
}

/** Live rank for a stored wrap, or null if it isn't stored (or storage isn't there yet). */
export async function loadRank(snapshot: Snapshot | null): Promise<RankView | null> {
  if (!snapshot) return null;
  const { env } = await getCloudflareContext({ async: true });
  return stored(async () => rankView(await poolRanks(env.DB, snapshot), snapshot.eligible), null);
}

/**
 * Works through the queue while GitHub's budget allows. Run by the
 * once-a-minute cron (worker.js → /api/internal/wrapped-queue).
 */
export async function drainQueue(db: D1Database, { max = 30 }: { max?: number } = {}) {
  const summary = { processed: 0, failed: 0, waiting: false };
  for (const job of await nextJobs(db, max)) {
    const budget = await remainingBudget(db);
    if (budget !== null && budget < QUEUE_RESERVE_POINTS) {
      summary.waiting = true;
      break;
    }
    const result = await generate(db, job.login, job.year);
    if (result.ok) {
      await finishJob(db, job.id, { ok: true });
      summary.processed++;
    } else if (result.reason === "rate_limited") {
      summary.waiting = true;
      break;
    } else {
      // Not found, an organisation, a bot: nothing to retry.
      const final = result.reason !== "unavailable" || job.attempts + 1 >= 3;
      await finishJob(db, job.id, { ok: false, error: result.reason, final });
      summary.failed++;
    }
  }
  return summary;
}

/**
 * At sign-in: the builder's wrap with their own token, so it includes the
 * private contribution counts GitHub shows them (counts only, never repo
 * names), and it's claimed. Runs in waitUntil; the token is used for this one
 * call and dropped.
 */
export async function refreshSignedInWrap(db: D1Database, login: string, accessToken: string, year = WRAP_YEAR): Promise<boolean> {
  await stored(() => claimSnapshots(db, login), undefined);
  const fetched = await fetchWrapWithToken(login, year, accessToken);
  if (!fetched.ok) return false;
  const stats = buildStats(fetched.json, year);
  if (!stats) return false;
  const previous = await stored(() => getSnapshot(db, login, year), null);
  const savedAt = new Date();
  const snapshot = await withAiLines(
    db,
    await stored(() => saveSnapshot(db, stats, { source: "SIGNED_IN", cost: fetched.cost, claimed: true, now: savedAt }), null),
    savedAt,
    previous,
  );
  if (snapshot) await stored(() => countEvent(db, "claim"), undefined);
  return snapshot !== null;
}
