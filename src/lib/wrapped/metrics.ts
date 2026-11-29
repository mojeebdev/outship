// Every Wrapped statistic, computed from GitHub's GraphQL answer
// (./github.ts WRAP_QUERY). Pure functions: no fetching, no clock reads
// except through the arguments, so the same answer always gives the same
// numbers. A value GitHub didn't give us is null, never a guess, and the
// story skips anything that's null.

const DAY_MS = 86_400_000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Contributions per day that count towards volume; the rest still show, they just don't score. */
export const DAILY_VOLUME_CAP = 50;
/** A new repo counts as shipped once it has this many of the builder's commit contributions this year. */
export const SUBSTANTIAL_REPO_COMMITS = 7;

export type Day = { date: string; count: number };
export type Repo = { name: string; description: string | null; stars: number; language: string | null; contributions: number };
export type Language = { name: string; color: string | null; share: number };

export type WrapStats = {
  login: string;
  name: string | null;
  avatarUrl: string | null;
  location: string | null;
  year: number;
  /** First and last day measured, YYYY-MM-DD (UTC). */
  from: string;
  to: string;
  elapsedDays: number;
  /** Every day measured, zero days included, oldest first. */
  days: Day[];
  contributions: number;
  commits: number;
  pullRequestsOpened: number;
  reviews: number;
  issuesOpened: number;
  /** Private contributions GitHub shows as a count only (the builder chose to show them). */
  privateContributions: number;
  pullRequestsMerged: number | null;
  pullRequestsMergedElsewhere: number | null;
  releases: { count: number; atLeast: boolean } | null;
  newRepos: number;
  substantialNewRepos: number;
  activeDays: number;
  activeShare: number;
  longestStreak: { days: number; from: string | null; to: string | null };
  currentStreak: number;
  months: number[];
  weekdays: number[];
  bestMonth: { month: number; count: number } | null;
  bestWeekday: { weekday: number; count: number } | null;
  weekendShare: number;
  firstHalf: number;
  secondHalf: number;
  cappedVolume: number;
  topRepos: Repo[];
  /** The builder's commit contributions across all public repos GitHub listed (up to 100). */
  publicRepoCommits: number;
  languages: Language[];
};

const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0);
const str = (value: unknown) => (typeof value === "string" && value.trim() ? value : null);
const dayNumber = (date: string) => Math.floor(Date.parse(`${date}T00:00:00Z`) / DAY_MS);
const isoDay = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10);

/** The longest run of consecutive days with at least one contribution. */
export function longestRun(days: Day[]): WrapStats["longestStreak"] {
  let best = { days: 0, from: null as string | null, to: null as string | null };
  let start: string | null = null;
  let run = 0;
  for (const day of days) {
    if (day.count > 0) {
      if (run === 0) start = day.date;
      run++;
      if (run > best.days) best = { days: run, from: start, to: day.date };
    } else run = 0;
  }
  return best;
}

/** The run ending on the last measured day, or the day before it (today can still be extended). */
export function currentRun(days: Day[]): number {
  let i = days.length - 1;
  if (i >= 0 && days[i].count === 0) i--;
  let run = 0;
  for (; i >= 0 && days[i].count > 0; i--) run++;
  return run;
}

type Raw = Record<string, unknown>;

/**
 * Reads GitHub's answer into the year's statistics. Null if the answer
 * isn't the expected shape (the caller shows "GitHub didn't answer").
 */
export function buildStats(json: unknown, year: number, now = new Date()): WrapStats | null {
  const data = (json as { data?: Raw })?.data;
  const user = data?.user as Raw | undefined;
  const collection = user?.contributionsCollection as Raw | undefined;
  const calendar = collection?.contributionCalendar as { totalContributions?: unknown; weeks?: unknown } | undefined;
  if (!user || !collection || !calendar || !Array.isArray(calendar.weeks)) return null;
  const login = str(user.login);
  if (!login) return null;

  const first = dayNumber(`${year}-01-01`);
  const lastOfYear = dayNumber(`${year}-12-31`);
  const today = Math.floor(now.getTime() / DAY_MS);
  const last = Math.min(lastOfYear, today);
  if (last < first) return null;

  const counts = new Map<number, number>();
  for (const week of calendar.weeks as { contributionDays?: { date?: unknown; contributionCount?: unknown }[] }[]) {
    for (const day of week?.contributionDays ?? []) {
      if (typeof day.date !== "string" || !DATE.test(day.date)) continue;
      const n = dayNumber(day.date);
      if (n >= first && n <= last) counts.set(n, num(day.contributionCount));
    }
  }

  const days: Day[] = [];
  const months = Array<number>(12).fill(0);
  const weekdays = Array<number>(7).fill(0);
  let activeDays = 0;
  let cappedVolume = 0;
  let firstHalf = 0;
  let secondHalf = 0;
  const midYear = dayNumber(`${year}-07-01`);
  for (let n = first; n <= last; n++) {
    const count = counts.get(n) ?? 0;
    const date = isoDay(n);
    days.push({ date, count });
    if (count > 0) activeDays++;
    cappedVolume += Math.min(count, DAILY_VOLUME_CAP);
    months[Number(date.slice(5, 7)) - 1] += count;
    weekdays[new Date(n * DAY_MS).getUTCDay()] += count;
    if (n < midYear) firstHalf += count;
    else secondHalf += count;
  }
  const elapsedDays = last - first + 1;
  const total = days.reduce((sum, day) => sum + day.count, 0);

  const maxIndex = (values: number[]) => values.reduce((best, value, i) => (value > values[best] ? i : best), 0);
  const bestMonthIndex = maxIndex(months);
  const bestWeekdayIndex = maxIndex(weekdays);

  // Repos the builder committed to this year. Only public ones are ever shown or weighted.
  const byRepo = (Array.isArray(collection.commitContributionsByRepository) ? collection.commitContributionsByRepository : []) as {
    contributions?: { totalCount?: unknown };
    repository?: Raw;
  }[];
  const publicRepos = byRepo
    .map((entry) => ({ repo: entry.repository, contributions: num(entry.contributions?.totalCount) }))
    .filter((entry): entry is { repo: Raw; contributions: number } => !!entry.repo && entry.repo.isPrivate === false);

  const topRepos: Repo[] = publicRepos
    .filter((entry) => entry.repo.isFork !== true)
    .sort((a, b) => b.contributions - a.contributions)
    .slice(0, 3)
    .map((entry) => ({
      name: str(entry.repo.nameWithOwner) ?? "",
      description: str(entry.repo.description),
      stars: num(entry.repo.stargazerCount),
      language: str((entry.repo.primaryLanguage as Raw | null)?.name),
      contributions: entry.contributions,
    }))
    .filter((repo) => repo.name);

  // Each repo counts as its main language, weighted by the builder's commits there.
  const weights = new Map<string, { color: string | null; weight: number }>();
  for (const entry of publicRepos) {
    const language = entry.repo.primaryLanguage as Raw | null;
    const name = str(language?.name);
    if (!name || entry.contributions === 0) continue;
    const current = weights.get(name) ?? { color: str(language?.color), weight: 0 };
    current.weight += entry.contributions;
    weights.set(name, current);
  }
  const weightTotal = [...weights.values()].reduce((sum, value) => sum + value.weight, 0);
  const languages: Language[] = [...weights.entries()]
    .map(([name, value]) => ({ name, color: value.color, share: weightTotal ? value.weight / weightTotal : 0 }))
    .sort((a, b) => b.share - a.share)
    .slice(0, 5);

  // New repos: GitHub's "created a repository" contributions, public and not forks.
  const created = ((collection.repositoryContributions as Raw | undefined)?.nodes ?? []) as { repository?: Raw }[];
  const newRepoNames = created
    .map((node) => node.repository)
    .filter((repo): repo is Raw => !!repo && repo.isFork === false && repo.isPrivate === false)
    .map((repo) => str(repo.nameWithOwner))
    .filter((name): name is string => !!name);
  const commitsByName = new Map(publicRepos.map((entry) => [str(entry.repo.nameWithOwner), entry.contributions]));
  const substantialNewRepos = newRepoNames.filter((name) => (commitsByName.get(name) ?? 0) >= SUBSTANTIAL_REPO_COMMITS).length;

  // Releases published this year on public repos the builder owns. GitHub
  // returns the 20 most recently pushed repos and each one's 20 latest
  // releases; if either list could go further, the count is a lower bound.
  const repositories = (user.repositories as Raw | undefined)?.nodes;
  let releases: WrapStats["releases"] = null;
  if (Array.isArray(repositories)) {
    const fromMs = first * DAY_MS;
    const toMs = (last + 1) * DAY_MS;
    let count = 0;
    let atLeast = false;
    for (const repo of repositories as Raw[]) {
      const list = repo?.releases as { totalCount?: unknown; nodes?: { publishedAt?: unknown; isDraft?: unknown }[] } | undefined;
      const nodes = list?.nodes ?? [];
      let oldestInYear = true;
      for (const release of nodes) {
        const at = typeof release.publishedAt === "string" ? Date.parse(release.publishedAt) : NaN;
        if (release.isDraft === true || !Number.isFinite(at)) continue;
        if (at >= fromMs && at < toMs) count++;
        else if (at < fromMs) oldestInYear = false;
      }
      if (nodes.length > 0 && num(list?.totalCount) > nodes.length && oldestInYear) atLeast = true;
    }
    const lastPushed = (repositories as Raw[]).at(-1)?.pushedAt;
    if (repositories.length >= 20 && typeof lastPushed === "string" && Date.parse(lastPushed) >= fromMs) atLeast = true;
    releases = { count, atLeast };
  }

  const search = (key: string) => {
    const value = (data?.[key] as { issueCount?: unknown } | undefined)?.issueCount;
    return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : null;
  };

  return {
    login,
    name: str(user.name),
    avatarUrl: str(user.avatarUrl),
    location: str(user.location),
    year,
    from: isoDay(first),
    to: isoDay(last),
    elapsedDays,
    days,
    contributions: total,
    commits: num(collection.totalCommitContributions),
    pullRequestsOpened: num(collection.totalPullRequestContributions),
    reviews: num(collection.totalPullRequestReviewContributions),
    issuesOpened: num(collection.totalIssueContributions),
    privateContributions: num(collection.restrictedContributionsCount),
    pullRequestsMerged: search("mergedAll"),
    pullRequestsMergedElsewhere: search("mergedOthers"),
    releases,
    newRepos: newRepoNames.length,
    substantialNewRepos,
    activeDays,
    activeShare: elapsedDays ? activeDays / elapsedDays : 0,
    longestStreak: longestRun(days),
    currentStreak: currentRun(days),
    months,
    weekdays,
    bestMonth: total > 0 ? { month: bestMonthIndex, count: months[bestMonthIndex] } : null,
    bestWeekday: total > 0 ? { weekday: bestWeekdayIndex, count: weekdays[bestWeekdayIndex] } : null,
    weekendShare: total ? (weekdays[0] + weekdays[6]) / total : 0,
    firstHalf,
    secondHalf,
    cappedVolume,
    topRepos,
    publicRepoCommits: publicRepos.reduce((sum, entry) => sum + entry.contributions, 0),
    languages,
  };
}

export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;
export const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

/** "Jan 1 – Nov 29" for the data note on every slide. */
export function windowLabel(stats: Pick<WrapStats, "from" | "to">): string {
  const format = (date: string) =>
    new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return `${format(stats.from)} – ${format(stats.to)}`;
}
