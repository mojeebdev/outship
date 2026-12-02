// The rest of the Wrapped story (slides 2, 4, 5, 6, 7 and 9). Same rules as
// slides.tsx: every value is real, from WrapStats or the live rank; each
// slide has a `has*` check and is skipped when it has nothing true to say.

import { MONTH_NAMES, windowLabel, type WrapStats } from "@/lib/wrapped/metrics";
import type { Persona } from "@/lib/wrapped/persona";
import type { RankLine, RankView } from "@/lib/wrapped/rank";
import { CountUp, Reveal } from "./motion";
import { Mark } from "./slides";

const n = (value: number) => value.toLocaleString("en-US");
const percent = (value: number) => `${Math.round(value * 100)}%`;
const delay = (ms: number) => ({ "--d": `${ms}ms` }) as React.CSSProperties;

function Top({ label }: { label: string }) {
  return (
    <header className="wr-top">
      <Mark />
      <span>{label}</span>
    </header>
  );
}

function DataNote({ stats, ai = false }: { stats: WrapStats; ai?: boolean }) {
  return (
    <p className="wr-note">
      Based on GitHub data, {windowLabel(stats)}, {stats.year}.{ai ? " Lines written by AI from these numbers." : ""}
    </p>
  );
}

// ── 1.5 · the builder community ────────────────────────────────────────────

export function CommunitySlide({
  stats,
  communityOpenCount,
  hasOpenedBefore,
}: {
  stats: WrapStats;
  communityOpenCount: number;
  hasOpenedBefore: boolean;
}) {
  const count = Math.max(0, communityOpenCount);
  const priorCount = Math.max(0, count - (hasOpenedBefore ? 0 : 1));
  return (
    <Reveal className="wr-slide wr-community">
      <Top label="The builder community" />
      <div className="wr-community__body">
        {hasOpenedBefore ? (
          <>
            <p className="wr-kicker wr-rise">You&apos;re part of the story</p>
            <p className="wr-community__number wr-rise" style={delay(180)}>
              <CountUp value={count} duration={1500} />
            </p>
            <p className="wr-community__headline wr-rise" style={delay(420)}>
              {count === 1 ? "builder has" : "builders have"} opened their Wrapped.
            </p>
            <p className="wr-community__next wr-rise" style={delay(760)}>
              And you&apos;re one of them, @{stats.login}. Let&apos;s revisit your year.
            </p>
          </>
        ) : (
          <>
            <p className="wr-kicker wr-rise">Before your story</p>
            {priorCount > 0 ? (
              <>
                <p className="wr-community__number wr-rise" style={delay(180)}>
                  <CountUp value={priorCount} duration={1500} />
                </p>
                <p className="wr-community__headline wr-rise" style={delay(420)}>
                  {priorCount === 1 ? "builder has" : "builders have"} opened their Wrapped.
                </p>
                <p className="wr-community__next wr-rise" style={delay(760)}>
                  You&apos;re next, @{stats.login}. Here&apos;s your year.
                </p>
              </>
            ) : (
              <p className="wr-community__headline wr-rise" style={delay(180)}>
                You&apos;re among the first to open a Wrapped. Let&apos;s make yours count, @{stats.login}.
              </p>
            )}
          </>
        )}
      </div>
      <DataNote stats={stats} />
    </Reveal>
  );
}



// ── surprise · a year before this one ──────────────────────────────────────

export function TimeCapsuleSlide({ stats }: { stats: WrapStats }) {
  const month = stats.bestMonth && stats.bestMonth.count > 0 ? MONTH_NAMES[stats.bestMonth.month] : null;
  return (
    <Reveal className="wr-slide wr-timecapsule">
      <Top label="A year before this one" />
      <div className="wr-timecapsule__body">
        <p className="wr-kicker wr-rise">Your 2025, reopened</p>
        <p className="wr-timecapsule__year wr-rise" style={delay(160)}>2025</p>
        <p className="wr-timecapsule__line wr-rise" style={delay(360)}>
          Before this chapter, you made {n(stats.contributions)} contributions across {n(stats.activeDays)} active days.
        </p>
        <div className="wr-timecapsule__facts wr-rise" style={delay(560)}>
          <div><strong>{n(stats.longestStreak.days)}</strong><span>day longest streak</span></div>
          <div><strong>{n(stats.commits)}</strong><span>commits</span></div>
          {stats.pullRequestsMerged !== null && <div><strong>{n(stats.pullRequestsMerged)}</strong><span>PRs merged</span></div>}
        </div>
        <p className="wr-timecapsule__close wr-rise" style={delay(800)}>
          {month ? `${month} was your strongest month. ` : ""}That was the builder you were becoming. This is the year you’re building now.
        </p>
      </div>
      <DataNote stats={stats} />
    </Reveal>
  );
}

// ── surprise · your builder twin ───────────────────────────────────────────

export function BuilderTwinSlide({ stats, twin, shareUrl }: {
  stats: WrapStats;
  twin: { login: string; displayLogin: string; avatarUrl: string; sharedOn: "persona" | "language" | "both" };
  shareUrl?: string | null;
}) {
  const shared = twin.sharedOn === "both"
    ? "You share the same builder DNA and top language."
    : twin.sharedOn === "persona"
      ? "You share the same builder DNA."
      : `You both lean into ${stats.languages[0]?.name ?? "the same tech"}.`;
  const twinProfile = `https://github.com/${encodeURIComponent(twin.login)}`;
  const postText = `@outshipdev found my builder twin: @${twin.login}. ${shared} Who's your builder twin? ${shareUrl ?? "https://outship.dev"} #OutshipWrapped`;
  const xShare = `https://x.com/intent/post?text=${encodeURIComponent(postText)}`;
  return (
    <Reveal className="wr-slide wr-twin">
      <Top label="A little Outship surprise" />
      <div className="wr-twin__body">
        <p className="wr-kicker wr-rise">We found your</p>
        <p className="wr-twin__title wr-rise" style={delay(160)}>Builder twin.</p>
        <img className="wr-twin__avatar wr-rise" style={delay(340)} src={twin.avatarUrl} alt="" width={112} height={112} loading="lazy" />
        <a className="wr-twin__handle wr-rise" style={delay(500)} href={twinProfile} target="_blank" rel="noreferrer">
          @{twin.displayLogin}
        </a>
        <p className="wr-twin__why wr-rise" style={delay(680)}>{shared}</p>
        <p className="wr-twin__foot wr-rise" style={delay(850)}>Not a clone. Just another builder moving in a similar direction.</p>
        <div className="wr-twin__actions wr-rise" style={delay(1000)}>
          <a className="wr-btn wr-btn--primary" href={twinProfile} target="_blank" rel="noreferrer">Say hello on GitHub</a>
          <a className="wr-btn" href={xShare} target="_blank" rel="noreferrer">Share your twin on X</a>
        </div>
      </div>
      <DataNote stats={stats} />
    </Reveal>
  );
}

function comparableYearTotals(current: WrapStats, previous: WrapStats) {
  // Compare Jan 1 through the same month/day in both years.
  const currentCutoff = `${current.year}-${current.to.slice(5)}`;
  const previousCutoff = `${previous.year}-${current.to.slice(5)}`;
  const total = (days: WrapStats["days"], cutoff: string) => ({
    contributions: days.filter((day) => day.date <= cutoff).reduce((sum, day) => sum + day.count, 0),
    activeDays: days.filter((day) => day.date <= cutoff && day.count > 0).length,
  });
  return { current: total(current.days, currentCutoff), previous: total(previous.days, previousCutoff), cutoff: current.to.slice(5) };
}

function changeLabel(current: number, previous: number) {
  if (previous === 0) return current > 0 ? "a new rhythm" : "the same starting point";
  const change = Math.round(((current - previous) / previous) * 100);
  if (change === 0) return "about the same";
  return `${Math.abs(change)}% ${change > 0 ? "more" : "fewer"}`;
}

export function EvolutionSlide({ stats, previousYear }: { stats: WrapStats; previousYear: WrapStats }) {
  const comparison = comparableYearTotals(stats, previousYear);
  const contributionChange = changeLabel(comparison.current.contributions, comparison.previous.contributions);
  const activeChange = changeLabel(comparison.current.activeDays, comparison.previous.activeDays);
  const hasBaseline = comparison.previous.contributions > 0 || comparison.previous.activeDays > 0;
  const cutoffLabel = new Date(`${stats.year}-${comparison.cutoff}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
  return (
    <Reveal className="wr-slide wr-evolution">
      <Top label="Your builder evolution" />
      <div className="wr-evolution__body">
        <p className="wr-kicker wr-rise">Same window. Two chapters.</p>
        <p className="wr-evolution__title wr-rise" style={delay(160)}>Look how far you&apos;ve come.</p>
        <p className="wr-evolution__note wr-rise" style={delay(300)}>Jan 1 – {cutoffLabel} in both years.</p>
        <div className="wr-evolution__grid wr-rise" style={delay(480)}>
          <div><span>2025</span><strong>{n(comparison.previous.contributions)}</strong><small>contributions</small></div>
          <div><span>2026</span><strong>{n(comparison.current.contributions)}</strong><small>contributions</small></div>
        </div>
        <p className="wr-evolution__change wr-rise" style={delay(680)}>
          {hasBaseline ? `That’s ${contributionChange} contributions and ${activeChange} active days compared with the same stretch last year.` : "This is the beginning of your measurable baseline. Next year, you’ll have a story to compare."}
        </p>
        <p className="wr-evolution__close wr-rise" style={delay(850)}>The point isn&apos;t to beat last year. It&apos;s to notice what you&apos;re becoming.</p>
      </div>
      <DataNote stats={stats} />
    </Reveal>
  );
}

// ── 2 · the year in numbers ────────────────────────────────────────────────

type Tile = { label: string; value: number; suffix?: string };

function numberTiles(stats: WrapStats): Tile[] {
  const tiles: (Tile | null)[] = [
    { label: "contributions", value: stats.contributions },
    { label: "active days", value: stats.activeDays },
    stats.pullRequestsMerged ? { label: "pull requests merged", value: stats.pullRequestsMerged } : null,
    stats.releases && stats.releases.count > 0
      ? { label: "releases shipped", value: stats.releases.count, suffix: stats.releases.atLeast ? "+" : "" }
      : null,
  ];
  return tiles.filter((tile): tile is Tile => tile !== null);
}

export const hasNumbers = (stats: WrapStats) => stats.contributions > 0;

function numberStoryLine(stats: WrapStats): string {
  if (stats.bestMonth && stats.bestMonth.count > 0) {
    return `Your busiest chapter came in ${MONTH_NAMES[stats.bestMonth.month]}.`;
  }
  if (stats.bestWeekday && stats.contributions > 0) {
    return `You did your best work on ${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][stats.bestWeekday.weekday]}s.`;
  }
  return "Every contribution became part of the year you're looking back on.";
}

export function NumbersSlide({ stats }: { stats: WrapStats }) {
  return (
    <Reveal className="wr-slide wr-numbers">
      <Top label="Your year in numbers" />
      <p className="wr-numbers__story wr-rise" style={delay(100)}>{numberStoryLine(stats)} This is the pace your year took.</p>
      <ul className="wr-tiles">
        {numberTiles(stats).map((tile, i) => (
          <li key={tile.label} className="wr-rise" style={delay(150 + i * 220)}>
            <span className="wr-tiles__n">
              <CountUp value={tile.value} suffix={tile.suffix} duration={1600 + i * 200} />
            </span>
            <span className="wr-tiles__l">{tile.label}</span>
          </li>
        ))}
      </ul>
      <DataNote stats={stats} />
    </Reveal>
  );
}

// ── 4 · what you shipped ───────────────────────────────────────────────────

export const hasShipped = (stats: WrapStats) =>
  (stats.releases?.count ?? 0) > 0 || (stats.pullRequestsMerged ?? 0) > 0 || stats.newRepos > 0;

export function ShippedSlide({ stats }: { stats: WrapStats }) {
  const releases = stats.releases?.count ?? 0;
  const merged = stats.pullRequestsMerged ?? 0;
  const elsewhere = stats.pullRequestsMergedElsewhere;
  const lead = releases > 0 ? { value: releases, suffix: stats.releases?.atLeast ? "+" : "", label: releases === 1 ? "release shipped" : "releases shipped" } : merged > 0 ? { value: merged, suffix: "", label: merged === 1 ? "pull request merged" : "pull requests merged" } : { value: stats.newRepos, suffix: "", label: stats.newRepos === 1 ? "new public repo" : "new public repos" };
  const rows: { label: string; value: string }[] = [];
  if (releases > 0 && merged > 0) rows.push({ label: "Pull requests merged", value: n(merged) });
  if (stats.newRepos > 0 && lead.label.indexOf("repo") === -1) rows.push({ label: "New public repos", value: `${n(stats.newRepos)} (${n(stats.substantialNewRepos)} with 7+ commits)` });
  if (merged > 0 && elsewhere !== null) rows.push({ label: "Merged in other people's projects", value: `${n(elsewhere)} (${percent(elsewhere / merged)})` });
  return (
    <Reveal className="wr-slide wr-shipped">
      <Top label="What you shipped" />
      <div className="wr-shipped__lead">
        <p className="wr-big">
          <CountUp value={lead.value} suffix={lead.suffix} />
        </p>
        <p className="wr-sub">{lead.label}</p>
      </div>
      <dl className="wr-rows">
        {rows.map((row, i) => (
          <div key={row.label} className="wr-rise" style={delay(500 + i * 200)}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
      <p className="wr-shipped__motto wr-rise" style={delay(1200)}>
        {releases > 0 && merged > 0
          ? "The work did not stop at writing code. You turned it into releases and merged changes."
          : releases > 0
            ? "Those releases are the moments your work became something others could use."
            : merged > 0
              ? "A merged pull request means your work made it into something beyond a draft."
              : "These repositories are where your year started taking shape."}
      </p>
      <DataNote stats={stats} />
    </Reveal>
  );
}

// ── 5 · tech fingerprint ───────────────────────────────────────────────────

export const hasLanguages = (stats: WrapStats) => stats.languages.length > 0;

function languageRank(rank: RankView | null): RankLine | null {
  if (!rank || rank.status !== "ranked") return null;
  return [rank.headline, ...rank.secondary].find((line): line is RankLine => !!line && line.kind === "language") ?? null;
}

export function LanguagesSlide({ stats, rank }: { stats: WrapStats; rank: RankView | null }) {
  const top = stats.languages[0];
  const line = languageRank(rank);
  return (
    <Reveal className="wr-slide wr-langs">
      <Top label="Your tech fingerprint" />
      <div className="wr-langs__lead">
        <p className="wr-kicker">Mostly</p>
        <p className="wr-langs__name">{top.name}</p>
        <p className="wr-sub">{percent(top.share)} of your public commits, weighted by repo</p>
      <p className="wr-langs__observation wr-rise" style={delay(260)}>Across the projects you touched, this is the language your public work kept returning to.</p>
      </div>
      <div className="wr-stack" role="img" aria-label={stats.languages.map((language) => `${language.name} ${percent(language.share)}`).join(", ")}>
        {stats.languages.map((language, i) => (
          <span key={language.name} className="wr-stack__part" data-rank={i} style={{ ...delay(400 + i * 160), flexGrow: language.share }} />
        ))}
      </div>
      <ul className="wr-legend">
        {stats.languages.map((language, i) => (
          <li key={language.name}>
            <span className="wr-legend__dot" data-rank={i} aria-hidden="true" />
            <span>{language.name}</span>
            <span className="wr-legend__pct">{percent(language.share)}</span>
          </li>
        ))}
      </ul>
      {line && <p className="wr-langs__rank wr-rise" style={delay(1400)}>{line.text}</p>}
      <DataNote stats={stats} />
    </Reveal>
  );
}

// ── 6 · biggest projects ───────────────────────────────────────────────────

export const hasProjects = (stats: WrapStats) => stats.topRepos.length > 0;

export function ProjectsSlide({ stats, aiLines = null }: { stats: WrapStats; aiLines?: Record<string, string> | null }) {
  const usedAi = stats.topRepos.some((repo) => aiLines?.[repo.name]);
  return (
    <Reveal className="wr-slide wr-projects">
      <Top label="Your biggest projects" />
      <p className="wr-projects__story wr-rise" style={delay(100)}>
        The pattern in your year has a few familiar places. The biggest is {stats.topRepos[0]?.name}, with {n(stats.topRepos[0]?.contributions ?? 0)} commit contributions.
      </p>
      <ol className="wr-projects__list">
        {stats.topRepos.map((repo, i) => (
          <li key={repo.name} className="wr-rise" style={delay(200 + i * 260)}>
            <span className="wr-projects__n">{i + 1}</span>
            <div>
              <p className="wr-projects__name">{repo.name}</p>
              {(aiLines?.[repo.name] ?? repo.description) && <p className="wr-projects__desc">{aiLines?.[repo.name] ?? repo.description}</p>}
              <p className="wr-projects__meta">
                {n(repo.contributions)} commit contribution{repo.contributions === 1 ? "" : "s"} this year
                {repo.language ? ` · ${repo.language}` : ""}
                {repo.stars > 0 ? ` · ${n(repo.stars)} star${repo.stars === 1 ? "" : "s"}` : ""}
              </p>
            </div>
          </li>
        ))}
      </ol>
      <DataNote stats={stats} ai={usedAi} />
    </Reveal>
  );
}

// ── 7 · developer DNA ──────────────────────────────────────────────────────

export function PersonaSlide({ stats, persona, aiLine = null }: { stats: WrapStats; persona: Persona; aiLine?: string | null }) {
  return (
    <Reveal className="wr-slide wr-persona">
      <Top label="Your developer DNA" />
      <div className="wr-persona__body">
        <p className="wr-kicker wr-rise">You&apos;re</p>
        <p className="wr-persona__name wr-rise" style={delay(200)}>
          {persona.name}
        </p>
        <p className="wr-persona__why wr-rise" style={delay(700)}>
          because {persona.because}.
        </p>
        {aiLine && (
          <p className="wr-sub wr-rise" style={delay(1000)}>
            {aiLine}
          </p>
        )}
      </div>
      {stats.bestMonth && stats.bestMonth.count > 0 && (
        <p className="wr-sub wr-rise" style={delay(1100)}>
          Your strongest month was {MONTH_NAMES[stats.bestMonth.month]}.
        </p>
      )}
      <DataNote stats={stats} ai={!!aiLine} />
    </Reveal>
  );
}

// ── 9 · outship someone ────────────────────────────────────────────────────

export function ChallengeSlide({ stats, action }: { stats: WrapStats; action: string }) {
  return (
    <Reveal className="wr-slide wr-challenge">
      <Top label="Outship someone" />
      <div className="wr-challenge__body">
        <p className="wr-challenge__title wr-rise">Think a friend outshipped you?</p>
        <p className="wr-challenge__prove wr-rise" style={delay(300)}>
          Prove it.
        </p>
        <form className="wr-challenge__form wr-rise" style={delay(600)} method="get" action={action}>
          <input type="hidden" name="vs" value={stats.login.toLowerCase()} />
          <label htmlFor="wr-friend" className="wr-challenge__label">
            Their GitHub username
          </label>
          <div>
            <input id="wr-friend" name="u" placeholder="username" autoComplete="off" spellCheck={false} required maxLength={100} />
            <button type="submit" className="wr-btn wr-btn--primary">
              Compare
            </button>
          </div>
        </form>
      </div>
      <DataNote stats={stats} />
    </Reveal>
  );
}
