// The Wrapped story slides. Every value comes from WrapStats (real GitHub
// data) or the 2026 Score computed from it; a slide with nothing true to
// say isn't rendered (the caller checks `has*`). Sizes use container query
// units, so one component fits a phone frame, a desktop frame or the full
// screen. Theme is set by the parent's data-theme ("signal" | "paper").

import { LogoMark } from "@/components/icons";
import { intensity } from "@/lib/history";
import { MONTH_NAMES, WEEKDAY_NAMES, windowLabel, type WrapStats } from "@/lib/wrapped/metrics";
import type { Persona } from "@/lib/wrapped/persona";
import { MAX_SCORE, WEIGHTS, type Component, type ScoreBreakdown } from "@/lib/wrapped/score";
import { closingLine, openingLine, rankSummary, standoutStats } from "@/lib/wrapped/copy";
import type { RankView } from "@/lib/wrapped/rank";
import { DEPTH_COPY, type Depth } from "@/lib/wrapped/depth";
import { CountUp, Reveal } from "./motion";
import { ShareButton } from "./share-button";
import { ChallengeButton } from "./challenge-button";
import { CountryButton, VisibilityButton } from "./visibility-button";
import { AttestWrapButton } from "./attest-wrap-button";

const n = (value: number) => value.toLocaleString("en-US");
const percent = (value: number) => `${Math.round(value * 100)}%`;

export const WRAPPED_HOST_LABEL = "wrapped.outship.dev";

export function Mark({ className }: { className?: string }) {
  return <LogoMark className={`wr-mark ${className ?? ""}`} aria-label="Outship" role="img" />;
}

function DataNote({ stats, ai = false }: { stats: WrapStats; ai?: boolean }) {
  return (
    <p className="wr-note">
      Based on GitHub data, {windowLabel(stats)}, {stats.year}.{ai ? " Line written by AI from these numbers." : ""}
    </p>
  );
}

function Avatar({ stats, className }: { stats: WrapStats; className?: string }) {
  if (!stats.avatarUrl) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a GitHub avatar at a fixed size; next/image optimisation isn't available on this Worker
    <img className={className} src={stats.avatarUrl} alt="" width={160} height={160} loading="lazy" decoding="async" />
  );
}


export function ColdOpenSlide({ stats, aiOpening = null }: { stats: WrapStats; aiOpening?: string | null }) {
  return (
    <Reveal className="wr-slide wr-open">
      <div className="wr-open__glow" aria-hidden="true" />
      <header className="wr-top">
        <Mark />
        <span>Wrapped {stats.year}</span>
      </header>
      <div className="wr-open__body">
        <Avatar stats={stats} className="wr-open__avatar wr-rise" />
        <h2 className="wr-open__title wr-rise" style={{ "--d": "120ms" } as React.CSSProperties}>
          In {stats.year}, <span className="wr-open__handle">@{stats.login}</span>
          {stats.contributions > 0 ? " shipped." : "."}
        </h2>
        <p className="wr-open__line wr-rise" style={{ "--d": "260ms" } as React.CSSProperties}>
          {aiOpening ?? openingLine(stats)}
        </p>
      </div>
      <DataNote stats={stats} ai={!!aiOpening} />
    </Reveal>
  );
}

export const hasConsistency = (stats: WrapStats) => stats.activeDays > 0;

export function ConsistencySlide({ stats }: { stats: WrapStats }) {
  const offset = new Date(`${stats.from}T00:00:00Z`).getUTCDay();
  const max = Math.max(0, ...stats.days.map((day) => day.count));
  const weeks = Math.ceil((stats.days.length + offset) / 7);
  return (
    <Reveal className="wr-slide wr-consistency">
      <header className="wr-top">
        <Mark />
        <span>Consistency</span>
      </header>
      <div className="wr-consistency__lead">
        <p className="wr-kicker">Active on</p>
        <p className="wr-big">
          <CountUp value={Math.round(stats.activeShare * 100)} suffix="%" />
        </p>
        <p className="wr-sub">
          of days so far: {n(stats.activeDays)} of {n(stats.elapsedDays)}.
        </p>
        <p className="wr-consistency__story wr-rise" style={{ "--d": "260ms" } as React.CSSProperties}>
          {stats.longestStreak.days > 0
            ? `You kept the rhythm going for ${n(stats.longestStreak.days)} days in a row.`
            : "Your year was made of the days you came back to build."}
          {stats.bestMonth && stats.bestMonth.count > 0 ? ` And ${MONTH_NAMES[stats.bestMonth.month]} was when that rhythm peaked.` : ""}
        </p>
      </div>
      <div
        className="wr-heat"
        style={{ "--weeks": weeks } as React.CSSProperties}
        role="img"
        aria-label={`Contribution calendar: ${n(stats.activeDays)} active days out of ${n(stats.elapsedDays)}`}
      >
        {stats.days.map((day, i) => {
          const cell = i + offset;
          return (
            <span
              key={day.date}
              className="wr-heat__cell"
              data-level={intensity(day.count, max)}
              style={{ gridColumn: Math.floor(cell / 7) + 1, gridRow: (cell % 7) + 1, "--d": `${Math.floor(cell / 7) * 18}ms` } as React.CSSProperties}
            />
          );
        })}
      </div>
      <dl className="wr-facts">
        <div>
          <dt>Longest streak</dt>
          <dd>{n(stats.longestStreak.days)} days</dd>
        </div>
        {stats.bestMonth && (
          <div>
            <dt>Best month</dt>
            <dd>{MONTH_NAMES[stats.bestMonth.month]}</dd>
          </div>
        )}
        {stats.bestWeekday && (
          <div>
            <dt>Best weekday</dt>
            <dd>{WEEKDAY_NAMES[stats.bestWeekday.weekday]}</dd>
          </div>
        )}
      </dl>
      <DataNote stats={stats} />
    </Reveal>
  );
}

const COMPONENT_LABELS: Record<Component, string> = {
  shipping: "Shipping",
  consistency: "Consistency",
  streak: "Longest streak",
  volume: "Volume",
  collaboration: "Collaboration",
};

function componentDetail(key: Component, breakdown: ScoreBreakdown): string {
  const value = breakdown.inputs[key];
  switch (key) {
    case "shipping":
      return `${n(value)} releases, merged PRs and new repos`;
    case "consistency":
      return `${percent(value)} of days active`;
    case "streak":
      return `${n(value)} days in a row`;
    case "volume":
      return `${n(value)} contributions, 50 a day at most`;
    case "collaboration":
      return `${n(value)} reviews, issues and outside PRs`;
  }
}

/** What this wrap includes, and how to get more: see src/lib/wrapped/depth.ts. */
export function DepthLine({ depth, className }: { depth: Depth; className?: string }) {
  const copy = DEPTH_COPY[depth.kind];
  if (!copy.text) return null;
  return (
    <p className={`wr-depth ${className ?? ""}`} data-kind={depth.kind}>
      {copy.text}
      {"href" in depth && copy.link && (
        <>
          {" "}
          <a href={depth.href}>{copy.link}</a>
          {copy.after && <> {copy.after}</>}
        </>
      )}
    </p>
  );
}

export function ScoreRevealSlide({
  stats,
  breakdown,
  rank,
  depth,
}: {
  stats: WrapStats;
  breakdown: ScoreBreakdown;
  rank: RankView | null;
  depth: Depth;
}) {
  const keys = Object.keys(WEIGHTS) as Component[];
  const summary = rankSummary(rank, stats);
  return (
    <Reveal className="wr-slide wr-score">
      <div className="wr-score__beam" aria-hidden="true" />
      <header className="wr-top">
        <Mark />
        <span>Your 2026 Score</span>
      </header>
      <div className="wr-score__hero">
        <p className="wr-score__number">
          <CountUp value={breakdown.score} duration={2200} />
        </p>
        <p className="wr-score__max">out of {n(MAX_SCORE)}</p>
      </div>
      <ul className="wr-bars">
        {keys.map((key, i) => (
          <li key={key} style={{ "--d": `${900 + i * 140}ms` } as React.CSSProperties}>
            <div className="wr-bars__head">
              <span>{COMPONENT_LABELS[key]}</span>
              <span>
                {Math.round(MAX_SCORE * WEIGHTS[key] * breakdown.components[key])} / {Math.round(MAX_SCORE * WEIGHTS[key])}
              </span>
            </div>
            <div className="wr-bars__track">
              <span className="wr-bars__fill" style={{ "--fill": breakdown.components[key] } as React.CSSProperties} />
            </div>
            <p className="wr-bars__detail">{componentDetail(key, breakdown)}</p>
          </li>
        ))}
      </ul>
      <div className="wr-rankslot">
        {summary.countdown.length > 0 && (
          <p className="wr-rankslot__countdown" aria-hidden="true">
            {summary.countdown.map((step, i) => (
              <span key={step} style={{ "--d": `${1700 + i * 380}ms` } as React.CSSProperties}>
                Top {step}%
              </span>
            ))}
          </p>
        )}
        <p className="wr-rankslot__title" style={{ "--d": `${1700 + summary.countdown.length * 380}ms` } as React.CSSProperties}>
          {summary.title}
        </p>
        {summary.lines.map((line) => (
          <p key={line} className="wr-rankslot__line">
            {line}
          </p>
        ))}
        <p className="wr-rankslot__copy">Every builder is measured with this same formula.</p>
        <DepthLine depth={depth} className="wr-rankslot__copy" />
      </div>
      <DataNote stats={stats} />
    </Reveal>
  );
}


export function WrappedCard({
  stats,
  breakdown,
  persona,
  rank,
}: {
  stats: WrapStats;
  breakdown: ScoreBreakdown;
  persona: Persona | null;
  rank: RankView | null;
}) {
  return (
    <article className="wr-card" aria-label={`@${stats.login}'s ${stats.year} Wrapped card`}>
      <header className="wr-card__top">
        <Mark />
        <span>Wrapped {stats.year}</span>
      </header>
      <div className="wr-card__who">
        <Avatar stats={stats} className="wr-card__avatar" />
        <div className="wr-card__identity">
          {stats.name && <p className="wr-card__name">{stats.name}</p>}
          <p className="wr-card__handle">@{stats.login}</p>
          <p className="wr-card__persona">{persona?.name ?? (stats.languages[0]?.name ? `${stats.languages[0].name} Builder` : "Independent Builder")}</p>
        </div>
      </div>
      <div className="wr-card__score">
        <span className="wr-card__score-kicker">Your builder score</span>
        <span className="wr-card__score-n">{n(breakdown.score)}</span>
        <span className="wr-card__score-l">{stats.year} Score</span>
      </div>
      <p className="wr-card__rank">{rankSummary(rank, stats).pill}</p>
      <dl className="wr-card__stats">
        {standoutStats(stats).map((item) => (
          <div key={item.label}>
            <dd>{item.value}</dd>
            <dt>{item.label}</dt>
          </div>
        ))}
      </dl>
      <footer className="wr-card__foot">{WRAPPED_HOST_LABEL}</footer>
    </article>
  );
}

export function FinalCardSlide({
  stats,
  breakdown,
  persona,
  rank,
  depth,
  downloadHref,
  share = null,
  challengeAction = null,
  canHide = false,
  ownerCountry = null,
  ownerAttest = null,
}: {
  stats: WrapStats;
  breakdown: ScoreBreakdown;
  persona: Persona | null;
  rank: RankView | null;
  depth: Depth;
  downloadHref: string;
  /** Where "Challenge a friend" submits (the /go route); null hides it. */
  challengeAction?: string | null;
  /** The signed-in owner can hide their wrap from here. */
  canHide?: boolean;
  /** The owner's country controls: the code shown, and whether they removed it. */
  ownerCountry?: { country: string | null; optedOut: boolean } | null;
  /** The owner's "Attest my year on Base" state. */
  ownerAttest?: { final: boolean; attestedUid: string | null; opensAt: string } | null;
  /** Null on the review page: sharing only happens from a public wrap URL. */
  share?: { url: string; text: string; title: string; tier: string; readme?: string } | null;
}) {
  const base = downloadHref.split("?")[0];
  const u = new URLSearchParams(downloadHref.split("?")[1] || "").get("u") || "";
  const storyHref = `${base}?u=${encodeURIComponent(u)}&size=story`;
  const feedHref = `${base}?u=${encodeURIComponent(u)}&size=feed`;
  const linkHref = `${base}?u=${encodeURIComponent(u)}&size=link`;

  return (
    <Reveal className="wr-slide wr-final">
      <div className="wr-final__card wr-flip">
        <WrappedCard stats={stats} breakdown={breakdown} persona={persona} rank={rank} />
      </div>
      <div className="wr-final__actions">
        {share ? (
          <ShareButton {...share} imageUrl={storyHref} />
        ) : (
          <button type="button" className="wr-btn wr-btn--primary" disabled>
            Share
          </button>
        )}
        <div className="wr-final__downloads">
          <a className="wr-btn" href={storyHref} download>
            Story
          </a>
          <a className="wr-btn" href={feedHref} download>
            Square
          </a>
          <a className="wr-btn" href={linkHref} download>
            Link
          </a>
        </div>
        {challengeAction ? (
          <ChallengeButton action={challengeAction} login={stats.login.toLowerCase()} />
        ) : (
          <button type="button" className="wr-btn" disabled>
            Challenge a friend
          </button>
        )}
      </div>
      {!share && <p className="wr-final__pending">Sharing works from the public wrap page.</p>}
      <p className="wr-final__closing">{closingLine(stats)}</p>
      {canHide && (
        <div className="wr-final__owner">
          <VisibilityButton hidden={false} />
          {ownerCountry && <CountryButton country={ownerCountry.country} optedOut={ownerCountry.optedOut} />}
          {ownerAttest && <AttestWrapButton year={stats.year} {...ownerAttest} />}
        </div>
      )}
      <DepthLine depth={depth} className="wr-final__pending" />
      {persona && <p className="wr-final__why">{persona.name}, because {persona.because}.</p>}
      <DataNote stats={stats} />
    </Reveal>
  );
}
