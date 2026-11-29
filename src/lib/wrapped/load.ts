// Server side of a wrap: choose the App installation, rate-limit the caller,
// serve from the edge cache when we can, otherwise ask GitHub once.
// Nothing here is stored in D1 yet: the review page (Stage 3) only reads.

import { getCloudflareContext } from "@opennextjs/cloudflare";

import { adminLogins } from "@/lib/admin-logins";
import { getDb } from "@/lib/db";
import { clientIdentifier, consumeRateLimit } from "@/lib/rate-limit";
import { fetchWrapData, normalizeLogin, resolveInstallationId, type FetchFailure } from "./github";
import { buildStats, type WrapStats } from "./metrics";

export const WRAP_YEAR = 2026;
/** A wrap is fetched from GitHub at most this often per handle. */
const CACHE_TTL_SECONDS = 3_600;
const CACHE_VERSION = "v1";
const OWNER_ACCOUNTS = ["blindspotlab-limited"];

export type WrapResult = { ok: true; stats: WrapStats; cached: boolean } | FetchFailure;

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

/**
 * The year's stats for one handle. `request` identifies the caller for the
 * rate limit; cache hits don't count against it.
 */
export async function loadWrap(rawHandle: string, request: Request | null, year = WRAP_YEAR): Promise<WrapResult> {
  const login = normalizeLogin(rawHandle);
  if (!login) return { ok: false, reason: "invalid" };

  const cache = edgeCache();
  try {
    const hit = await cache?.match(cacheKey(login, year));
    if (hit) return { ok: true, stats: (await hit.json()) as WrapStats, cached: true };
  } catch {
    // A cache miss is never a reason to fail.
  }

  if (request) {
    const verdict = await consumeRateLimit(clientIdentifier(request), "wrapped", [
      { name: "minute", windowSeconds: 60, max: 10 },
      { name: "hour", windowSeconds: 3_600, max: 60 },
    ]);
    if (!verdict.allowed) return { ok: false, reason: "rate_limited" };
  }

  const { env } = await getCloudflareContext({ async: true });
  const installationId = await resolveInstallationId(env.WRAPPED_GITHUB_INSTALLATION_ID, () =>
    installationLookup(adminLogins(env.ADMIN_GITHUB_LOGINS)).catch(() => null),
  );
  const started = Date.now();
  const fetched = await fetchWrapData(login, year, installationId, {
    appId: env.GITHUB_APP_ID,
    privateKey: env.GITHUB_APP_PRIVATE_KEY,
  });
  if (!fetched.ok) return fetched;
  const stats = buildStats(fetched.json, year);
  if (!stats) return { ok: false, reason: "unavailable" };
  console.log(`wrapped: built ${stats.login} in ${Date.now() - started}ms`);

  try {
    await cache?.put(
      cacheKey(login, year),
      new Response(JSON.stringify(stats), {
        headers: { "content-type": "application/json", "cache-control": `max-age=${CACHE_TTL_SECONDS}` },
      }),
    );
  } catch {
    // Uncached is fine.
  }
  return { ok: true, stats, cached: false };
}
