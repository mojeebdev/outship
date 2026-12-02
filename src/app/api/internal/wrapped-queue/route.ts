import { getCloudflareContext } from "@opennextjs/cloudflare";

import { timingSafeEqual } from "@/lib/crypto";
import { CRON_HEADER, cronToken } from "@/lib/cron-auth";
import { drainQueue, WRAP_YEAR } from "@/lib/wrapped/load";
import { claimOutshipBuilders, enqueueOutshipBuilders, enqueueStalePublicWraps, queueDepth, remainingBudget } from "@/lib/wrapped/store";

/** Existing Outship builders added per idle minute (DECISIONS.md: they join the pool through a real fetch). */
const BUILDERS_PER_MINUTE = 10;
/** Public snapshots older than 24 hours are refreshed in small background batches. */
const REFRESH_PER_MINUTE = 5;
/** ...and only while more than this many GitHub points are left this hour, so visitors always come first. */
const SEED_ABOVE_POINTS = 2_500;

export const dynamic = "force-dynamic";

// Outship Wrapped's waiting line. The once-a-minute cron in worker.js calls
// this in-process with the same cron token as the backfill route; anyone else
// gets a 404. Works through queued wraps while GitHub's budget allows.
export async function POST(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  const expected = await cronToken(env.SESSION_SECRET);
  const given = request.headers.get(CRON_HEADER) ?? "";
  if (!expected || !timingSafeEqual(given, expected)) return new Response("not found", { status: 404 });

  try {
    // When nobody is waiting, bring in a few existing Outship builders, so
    // visitors never queue behind them.
    const budget = await remainingBudget(env.DB);
    const idle = (await queueDepth(env.DB)) === 0 && (budget === null || budget > SEED_ABOVE_POINTS);
    const seeded = idle ? await enqueueOutshipBuilders(env.DB, WRAP_YEAR, BUILDERS_PER_MINUTE) : 0;
    const refreshed = idle ? await enqueueStalePublicWraps(env.DB, WRAP_YEAR, REFRESH_PER_MINUTE) : 0;
    if ((await queueDepth(env.DB)) === 0) return Response.json({ processed: 0, failed: 0, waiting: false, seeded, refreshed, depth: 0 });
    const summary = await drainQueue(env.DB);
    const claimed = await claimOutshipBuilders(env.DB, WRAP_YEAR);
    return Response.json({ ...summary, seeded, refreshed, claimed, depth: await queueDepth(env.DB) });
  } catch (error) {
    // Migration 0026 not applied yet: nothing to drain.
    return Response.json({ skipped: error instanceof Error ? error.message : "unavailable" });
  }
}
