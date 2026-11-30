// The Outship Wrapped launch-week snapshot (spec §10): the funnel, shares by
// channel, the share rate by tier and the viral coefficient, as Markdown for
// docs/metrics/. Pure: rows in, text out. Every number is a count from D1;
// a ratio whose denominator is zero is shown as "n/a", never as 0 or 100%.

export type EventRow = { day: string; event: string; channel: string; tier: string; count: number };
export type Totals = { wraps: number; claimed: number; hidden: number; underReview: number; signedIn: number; queued: number };

const FUNNEL = [
  ["landing", "Landing views"],
  ["generate", "Wraps generated"],
  ["rank_reached", "Reached the rank slide"],
  ["story_complete", "Finished the story"],
  ["share", "Shares"],
  ["referred_visit", "Visits from shared links"],
  ["referred_wrap", "New wraps from shared links"],
  ["claim", "Claimed by signing in"],
] as const;

const sum = (rows: EventRow[], test: (row: EventRow) => boolean) => rows.filter(test).reduce((total, row) => total + row.count, 0);
const ratio = (top: number, bottom: number) => (bottom > 0 ? (top / bottom).toFixed(2) : "n/a");
const pct = (top: number, bottom: number) => (bottom > 0 ? `${Math.round((top / bottom) * 100)}%` : "n/a");

export function metricsReport({ day, rows, totals }: { day: string; rows: EventRow[]; totals: Totals }): string {
  const today = rows.filter((row) => row.day === day);
  const lines: string[] = [];
  lines.push(`# Outship Wrapped — ${day} (UTC)`, "");
  lines.push("Counts from production D1 (`WrappedEvent`, `WrappedSnapshot`). Daily totals only: nothing about who.", "");
  lines.push("## Wraps so far", "");
  lines.push(`| Stored | Claimed | Signed-in (deeper) | Hidden | Under review | Waiting in line |`, `|---|---|---|---|---|---|`);
  lines.push(`| ${totals.wraps} | ${totals.claimed} | ${totals.signedIn} | ${totals.hidden} | ${totals.underReview} | ${totals.queued} |`, "");
  lines.push("## Funnel", "", "| Step | This day | All time |", "|---|---|---|");
  for (const [event, label] of FUNNEL) {
    lines.push(`| ${label} | ${sum(today, (row) => row.event === event)} | ${sum(rows, (row) => row.event === event)} |`);
  }
  lines.push("");

  const shares = (list: EventRow[]) => sum(list, (row) => row.event === "share");
  const referredWraps = (list: EventRow[]) => sum(list, (row) => row.event === "referred_wrap");
  lines.push("## Viral coefficient (new wraps per share)", "");
  lines.push(`- This day: ${ratio(referredWraps(today), shares(today))}`);
  lines.push(`- All time: ${ratio(referredWraps(rows), shares(rows))}`, "");

  const channels = [...new Set(rows.filter((row) => row.event === "share" && row.channel).map((row) => row.channel))].sort();
  lines.push("## Shares by channel (all time)", "", "| Channel | Shares | Visits from it | New wraps from it |", "|---|---|---|---|");
  if (channels.length === 0) lines.push("| none yet | 0 | 0 | 0 |");
  for (const channel of channels) {
    lines.push(
      `| ${channel} | ${sum(rows, (row) => row.event === "share" && row.channel === channel)} | ${sum(rows, (row) => row.event === "referred_visit" && row.channel === channel)} | ${sum(rows, (row) => row.event === "referred_wrap" && row.channel === channel)} |`,
    );
  }
  lines.push("");

  lines.push("## Share rate by tier (all time)", "", "| Tier | Reached the rank slide | Shared | Share rate |", "|---|---|---|---|");
  for (const tier of ["Legendary", "Epic", "Rare", "Rising", ""]) {
    const reached = sum(rows, (row) => row.event === "rank_reached" && row.tier === tier);
    const shared = sum(rows, (row) => row.event === "share" && row.tier === tier);
    if (reached === 0 && shared === 0) continue;
    lines.push(`| ${tier || "no tier yet"} | ${reached} | ${shared} | ${pct(shared, reached)} |`);
  }
  lines.push("");
  lines.push("Notes: Cloudflare Web Analytics only counts visitors who opted in, so its page views will be lower than \"Landing views\" here. If the two disagree, report both; don't pick one.");
  return `${lines.join("\n")}\n`;
}
