// Writes the Outship Wrapped daily snapshot to docs/metrics/wrapped-YYYY-MM-DD.md
// (spec §10, launch week). Reads only; never writes to the database.
//
//   npm run metrics:wrapped -- --remote               # yesterday (UTC), production
//   npm run metrics:wrapped -- --remote --day 2026-12-03
//   npm run metrics:wrapped                           # local database: prints only, writes nothing

import { writeFileSync, mkdirSync } from "node:fs";

import { metricsReport } from "../src/lib/wrapped/metrics-report.ts";
import { d1, d1Target } from "./lib/d1.mjs";

const args = process.argv.slice(2);
const target = d1Target(args);
const dayIndex = args.indexOf("--day");
const day = dayIndex >= 0 ? args[dayIndex + 1] : new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error("--day must be YYYY-MM-DD");

const [rows, [totals], [queue]] = d1(
  `SELECT "day", "event", "channel", "tier", "count" FROM "WrappedEvent" WHERE "day" <= '${day}';
   SELECT COUNT(*) AS wraps, SUM("claimed") AS claimed, SUM("hidden") AS hidden,
          SUM(CASE WHEN "eligible" = 0 THEN 1 ELSE 0 END) AS underReview,
          SUM(CASE WHEN "source" = 'SIGNED_IN' THEN 1 ELSE 0 END) AS signedIn
     FROM "WrappedSnapshot" WHERE "year" = 2026;
   SELECT COUNT(*) AS queued FROM "WrappedJob" WHERE "status" = 'PENDING'`,
  target,
);

const report = metricsReport({
  day,
  rows: rows.map((row) => ({ ...row, count: Number(row.count) })),
  totals: {
    wraps: Number(totals.wraps ?? 0),
    claimed: Number(totals.claimed ?? 0),
    hidden: Number(totals.hidden ?? 0),
    underReview: Number(totals.underReview ?? 0),
    signedIn: Number(totals.signedIn ?? 0),
    queued: Number(queue.queued ?? 0),
  },
});
// Only production numbers go in docs/metrics. A local run (test data) just prints.
if (target !== "--remote") {
  console.log(report.replace("Counts from production D1", "LOCAL database (not real data)"));
} else {
  mkdirSync("docs/metrics", { recursive: true });
  const path = `docs/metrics/wrapped-${day}.md`;
  writeFileSync(path, report);
  console.log(`wrote ${path}`);
}
