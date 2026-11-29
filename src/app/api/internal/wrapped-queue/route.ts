import { getCloudflareContext } from "@opennextjs/cloudflare";

import { timingSafeEqual } from "@/lib/crypto";
import { CRON_HEADER, cronToken } from "@/lib/cron-auth";
import { drainQueue } from "@/lib/wrapped/load";
import { queueDepth } from "@/lib/wrapped/store";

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
    if ((await queueDepth(env.DB)) === 0) return Response.json({ processed: 0, failed: 0, waiting: false, depth: 0 });
    const summary = await drainQueue(env.DB);
    return Response.json({ ...summary, depth: await queueDepth(env.DB) });
  } catch (error) {
    // Migration 0026 not applied yet: nothing to drain.
    return Response.json({ skipped: error instanceof Error ? error.message : "unavailable" });
  }
}
