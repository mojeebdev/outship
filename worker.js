// Worker entry point. OpenNext's generated worker serves the site; this
// wrapper adds the cron jobs declared in wrangler.jsonc, the MTA-STS policy
// and the www redirect.
//
// Plain JS on purpose: .open-next/worker.js only exists after
// `opennextjs-cloudflare build`, which runs after `next build` type-checks,
// so a .ts entry here fails that check. The logic lives in the type-checked
// src/lib/expire-streaks.ts; this file only wires it up.
import nextHandler from "./.open-next/worker.js";
import { expireStaleStreaks } from "./src/lib/expire-streaks";
import { awardDailyShipmarks, awardWeeklyShipmarks, awardMonthlyShipmarks, awardStreakMilestones, awardFirstShipmarks, awardFoundingBuilderShipmarks, utcDay, utcMonday } from "./src/lib/shipmarks";
import { sendFoundingBuilderEmails } from "./src/lib/email/founding-builder";
import { sendShipmarkAwardEmails } from "./src/lib/email/shipmark-awards";
import { sendWeeklyRecap } from "./src/lib/email/weekly-recap";
import { sendInstallReminders } from "./src/lib/email/install-reminder";
import { sendHistoryReadyEmails } from "./src/lib/email/history-ready";
import { sendUninstallNotes } from "./src/lib/email/uninstall-note";
import { sendWrappedLaunchEmails } from "./src/lib/email/wrapped-launch";
import { adminLogins } from "./src/lib/admin-logins";
import { CRON_HEADER, cronToken } from "./src/lib/cron-auth";
import { logAiAgentRequest } from "./src/lib/ai-agent-log";
import { logAiReferralVisit } from "./src/lib/ai-referral";
import { advertiseMarkdown, serveMarkdown } from "./src/lib/markdown-for-agents";
import { dueProvider, runDailyCheck } from "./src/lib/ai-mentions";

// Must match the crons in wrangler.jsonc.
const DAILY_STREAKS = "5 0 * * *";
const WEEKLY_RECAP = "0 9-11 * * 1";
const MONTHLY_CHALLENGE = "10 0 1 * *";
// Every 10 minutes, so the install reminder lands 30 to 40 minutes after sign-in.
const INSTALL_REMINDER = "*/10 * * * *";
const BACKFILL = "*/2 * * * *";
// Every minute: Outship Wrapped's waiting line (src/lib/wrapped/load.ts drainQueue).
const WRAPPED_QUEUE = "* * * * *";

// MTA-STS (RFC 8461) for mail.outship.dev, whose mail is hosted by Zoho.
// Sending servers fetch this over HTTPS and then refuse to deliver to any MX
// not listed here, or over a connection without valid TLS. The mx lines must
// match mail.outship.dev's MX records. Whenever this text changes, also change
// the id in the _mta-sts.mail TXT record so senders re-fetch it.
const MTA_STS_HOST = "mta-sts.mail.outship.dev";
const MTA_STS_POLICY = [
  "version: STSv1",
  "mode: enforce",
  "mx: mx.zoho.com",
  "mx: mx2.zoho.com",
  "mx: mx3.zoho.com",
  "max_age: 604800",
  "",
].join("\r\n");

function mtaStsResponse(request) {
  const { pathname } = new URL(request.url);
  if (pathname !== "/.well-known/mta-sts.txt") {
    return new Response("not found", { status: 404 });
  }
  return new Response(MTA_STS_POLICY, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}

// www.outship.dev is only an alias: send it to the apex, keeping the path
// and query, with a permanent redirect.
const WWW_HOST = "www.outship.dev";
const APEX_ORIGIN = "https://outship.dev";

const WRAPPED_HOST = "wrapped.outship.dev";

/** /sitemap.xml, /robots.txt and /@login/2026/card.svg on the Wrapped host, or null. */
function wrappedFileRoute(url) {
  if (url.pathname === "/sitemap.xml") return new URL("/api/wrapped/sitemap", url);
  if (url.pathname === "/robots.txt") return new URL("/api/wrapped/robots", url);
  const card = url.pathname.match(/^\/(?:@|%40)([A-Za-z0-9-]{1,39})\/2026\/card\.svg$/);
  if (card) {
    const target = new URL("/api/wrapped/readme", url);
    target.searchParams.set("u", card[1].toLowerCase());
    return target;
  }
  return null;
}

// 2026.outship.dev is a short alias for Outship Wrapped's 2026 edition.
const EDITION_HOST = "2026.outship.dev";
const EDITION_URL = "https://wrapped.outship.dev/2026";

const worker = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.hostname === WWW_HOST) {
      return Response.redirect(`${APEX_ORIGIN}${url.pathname}${url.search}`, 301);
    }
    if (url.hostname === EDITION_HOST) {
      return Response.redirect(`${EDITION_URL}${url.search}`, 301);
    }
    // wrapped.outship.dev paths with a dot skip the page proxy, so they're
    // mapped here onto Wrapped's API routes (src/app/api/wrapped/*).
    if (url.hostname === WRAPPED_HOST) {
      const mapped = wrappedFileRoute(url);
      if (mapped) return nextHandler.fetch(new Request(mapped, request), env, ctx);
    }
    if (url.hostname === MTA_STS_HOST) {
      return mtaStsResponse(request);
    }
    // Markdown for agents: `<path>.md` or `Accept: text/markdown` on key public pages (src/lib/markdown-for-agents.ts).
    const markdown = await serveMarkdown(request, (page) => nextHandler.fetch(page, env, ctx));
    const response = markdown ?? advertiseMarkdown(request, await nextHandler.fetch(request, env, ctx));
    // Count AI crawler/assistant/agent requests (status + format served). Headers only; never the body.
    logAiAgentRequest(request, response, env);
    // Count people arriving from AI assistants (?ref=ai, AI utm_source or Referer). Aggregate counts only.
    logAiReferralVisit(request, response, env);
    return response;
  },

  async scheduled(controller, env, ctx) {
    if (controller.cron === WRAPPED_QUEUE) {
      const response = await nextHandler.fetch(
        new Request("https://outship.dev/api/internal/wrapped-queue", {
          method: "POST",
          headers: { [CRON_HEADER]: await cronToken(env.SESSION_SECRET) },
        }),
        env,
        ctx,
      );
      const body = await response.text();
      if (!body.includes('"depth":0')) console.log(`wrapped-queue: ${response.status} ${body}`);
      // The Wrapped launch note from Mojeeb, a batch a minute until every builder has it.
      // WRAPPED_LAUNCH_EMAIL=off pauses it.
      if (env.WRAPPED_LAUNCH_EMAIL !== "off") {
        const launch = await sendWrappedLaunchEmails(env.DB, env.EMAIL).catch((error) => {
          console.error("wrapped-launch-email:", error instanceof Error ? error.message : error);
          return null;
        });
        if (launch && (launch.sent || launch.failed || launch.stoppedOn)) console.log("wrapped-launch-email:", JSON.stringify(launch));
      }
    } else if (controller.cron === BACKFILL) {
      // Runs through the Next route so it shares the app's database client
      // and helpers. An in-process call: the request never leaves the Worker.
      const response = await nextHandler.fetch(
        new Request("https://outship.dev/api/internal/backfill", {
          method: "POST",
          headers: { [CRON_HEADER]: await cronToken(env.SESSION_SECRET) },
        }),
        env,
        ctx,
      );
      console.log(`backfill: ${response.status} ${await response.text()}`);
    } else if (controller.cron === DAILY_STREAKS) {
      const now = new Date();
      const reset = await expireStaleStreaks(env.DB);
      const yesterday = new Date(now.getTime() - 86_400_000);
      const dailyAwards = await awardDailyShipmarks(env.DB, utcDay(yesterday));
      const firstShipAwards = await awardFirstShipmarks(env.DB);
      const milestoneAwards = await awardStreakMilestones(env.DB);
      const foundingAwards = await awardFoundingBuilderShipmarks(env.DB, now);
      const foundingEmails = await sendFoundingBuilderEmails(env.DB, env.EMAIL, now);
      const shipmarkEmails = await sendShipmarkAwardEmails(env.DB, env.EMAIL, now);
      console.log(`expire-streaks: reset ${reset} builder(s); daily Shipmarks: ${dailyAwards}; first ships: ${firstShipAwards}; streak milestones: ${milestoneAwards}`);
      if (foundingAwards || foundingEmails.sent || foundingEmails.failed || foundingEmails.stoppedOn) {
        console.log("founding-builder:", JSON.stringify({ awarded: foundingAwards, ...foundingEmails }));
      }
      if (shipmarkEmails.sent || shipmarkEmails.failed || shipmarkEmails.stoppedOn) {
        console.log("shipmark-award-email:", JSON.stringify(shipmarkEmails));
      }
    } else if (controller.cron === MONTHLY_CHALLENGE) {
      const previousMonth = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - 1, 1));
      const monthAwards = await awardMonthlyShipmarks(env.DB, previousMonth.toISOString().slice(0, 7));
      console.log(`monthly Shipmarks: ${monthAwards}`);
      const shipmarkEmails = await sendShipmarkAwardEmails(env.DB, env.EMAIL);
      if (shipmarkEmails.sent || shipmarkEmails.failed || shipmarkEmails.stoppedOn) {
        console.log("shipmark-award-email:", JSON.stringify(shipmarkEmails));
      }
    } else if (controller.cron === WEEKLY_RECAP) {
      const previousWeek = new Date(utcMonday(new Date()).getTime() - 7 * 86_400_000);
      const weeklyAwards = await awardWeeklyShipmarks(env.DB, utcDay(previousWeek));
      console.log(`weekly Shipmarks: ${weeklyAwards}`);
      const shipmarkEmails = await sendShipmarkAwardEmails(env.DB, env.EMAIL);
      if (shipmarkEmails.sent || shipmarkEmails.failed || shipmarkEmails.stoppedOn) {
        console.log("shipmark-award-email:", JSON.stringify(shipmarkEmails));
      }
      const result = await sendWeeklyRecap(env.DB, env.EMAIL);
      console.log("weekly-recap:", JSON.stringify(result));
    } else if (controller.cron === INSTALL_REMINDER) {
      const result = await sendInstallReminders(env.DB, env.EMAIL);
      if (result.sent || result.failed || result.stoppedOn) {
        console.log("install-reminder:", JSON.stringify(result));
      }
      // Once a builder's 12-month import is done: one email from Mojeeb.
      // Admins (outship's own account) are skipped.
      const history = await sendHistoryReadyEmails(env.DB, env.EMAIL, {
        skipLogins: adminLogins(env.ADMIN_GITHUB_LOGINS),
      });
      if (history.sent || history.failed || history.stoppedOn) {
        console.log("history-ready:", JSON.stringify(history));
      }
      // Uninstalled the App 30+ minutes ago and didn't come back: one note.
      const uninstall = await sendUninstallNotes(env.DB, env.EMAIL, {
        skipLogins: adminLogins(env.ADMIN_GITHUB_LOGINS),
      });
      if (uninstall.sent || uninstall.failed || uninstall.stoppedOn) {
        console.log("uninstall-note:", JSON.stringify(uninstall));
      }
      // AI buyer-question monitor (docs/AI_AGENTS.md, step 4): off unless AI_MENTION_MONITOR_ENABLED is "true".
      // One provider per hour at minute 10 from 06:00 UTC; each runs at most once per UTC day.
      const mentionProvider = env.AI_MENTION_MONITOR_ENABLED === "true" ? dueProvider(controller.scheduledTime) : undefined;
      if (mentionProvider) {
        const status = await runDailyCheck(env.DB, mentionProvider, env).catch((error) => `failed: ${error?.message ?? error}`);
        console.log(`ai-mentions ${mentionProvider}: ${status}`);
      }
    } else {
      console.warn(`scheduled: no job for cron "${controller.cron}"`);
    }
  },
};

export default worker;
