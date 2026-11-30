// The Wrapped launch note: one personal email from Mojeeb to every builder
// with an outship profile, thanking them and linking their own 2026 Wrapped.
// Run every minute by the Wrapped queue cron in worker.js until everyone has it.
//
// Skips anyone who said no to outship email: account emails turned off in
// settings (shipmarkEmailsEnabled = 0), unsubscribed from the recap, or
// opted out through an invite's "never email me again" link.
import { shareOnXHref } from "@/lib/share";
import { WRAPPED_CANONICAL_ORIGIN } from "@/lib/wrapped/routing";
import { FROM_FOUNDER, SITE_URL, STOP_CODES, sendEmail } from "./send";
import { wrappedLaunchEmail } from "./templates";

export const WRAPPED_LAUNCH_NOTE = "wrapped-2026-launch";
const YEAR = 2026;
const BATCH = 25;

type Recipient = { id: string; githubLogin: string; name: string | null; email: string };

export function wrapUrlFor(login: string): string {
  return `${WRAPPED_CANONICAL_ORIGIN}/@${login.toLowerCase()}/${YEAR}`;
}

export async function sendWrappedLaunchEmails(
  db: D1Database,
  emailBinding: SendEmail | undefined,
  { now = new Date() }: { now?: Date } = {},
): Promise<{ sent: number; failed: number; stoppedOn?: string }> {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS "FounderNote" ("builderId" TEXT NOT NULL, "note" TEXT NOT NULL, "sentAt" DATETIME NOT NULL, PRIMARY KEY ("builderId", "note"))`,
    )
    .run();
  const { results } = await db
    .prepare(
      `SELECT b."id", b."githubLogin", b."name", b."email"
         FROM "Builder" b
        WHERE b."claimedAt" IS NOT NULL
          AND b."email" IS NOT NULL
          AND b."shipmarkEmailsEnabled" = 1
          AND NOT EXISTS (SELECT 1 FROM "FounderNote" n WHERE n."builderId" = b."id" AND n."note" = ?1)
          AND NOT EXISTS (SELECT 1 FROM "Subscriber" s WHERE lower(s."email") = lower(b."email") AND s."unsubscribedAt" IS NOT NULL)
          AND NOT EXISTS (SELECT 1 FROM "Invite" i WHERE lower(i."email") = lower(b."email") AND i."optedOutAt" IS NOT NULL)
        ORDER BY b."claimedAt"
        LIMIT ${BATCH}`,
    )
    .bind(WRAPPED_LAUNCH_NOTE)
    .all<Recipient>();

  let sent = 0;
  let failed = 0;
  for (const builder of results) {
    // Claim first, so overlapping runs never send twice.
    const claim = await db
      .prepare(`INSERT OR IGNORE INTO "FounderNote" ("builderId", "note", "sentAt") VALUES (?1, ?2, ?3)`)
      .bind(builder.id, WRAPPED_LAUNCH_NOTE, now.toISOString())
      .run();
    if (claim.meta.changes !== 1) continue;

    const wrapUrl = wrapUrlFor(builder.githubLogin);
    const outcome = await sendEmail(emailBinding, {
      to: builder.email,
      from: FROM_FOUNDER,
      replyTo: FROM_FOUNDER,
      email: wrappedLaunchEmail({
        login: builder.githubLogin,
        name: builder.name,
        wrapUrl,
        shareHref: shareOnXHref(`My ${YEAR} Wrapped on @outshipdev is here. Think you outshipped me? #OutshipWrapped`, wrapUrl),
        settingsUrl: `${SITE_URL}/profile/settings`,
      }),
    });
    if (outcome.ok) {
      sent += 1;
      continue;
    }
    if (STOP_CODES.has(outcome.code)) {
      // Not this builder's fault: release the claim and try again next run.
      await db.prepare(`DELETE FROM "FounderNote" WHERE "builderId" = ?1 AND "note" = ?2`).bind(builder.id, WRAPPED_LAUNCH_NOTE).run();
      return { sent, failed, stoppedOn: outcome.code };
    }
    failed += 1;
  }
  return { sent, failed };
}
