// Share-card images for Wrapped: story (1080×1920), feed (1080×1080) and
// link preview (1200×630), in either direction, from real stats only.
// Rendered by next/og (Satori + resvg), as the profile and Word cards are.

import { ImageResponse } from "next/og";

import { rankSummary, standoutStats } from "./copy";
import { windowLabel, type WrapStats } from "./metrics";
import { personaFor } from "./persona";
import type { RankView } from "./rank";
import { scoreYear } from "./score";

export const CARD_SIZES = {
  story: { width: 1080, height: 1920 },
  feed: { width: 1080, height: 1080 },
  link: { width: 1200, height: 630 },
} as const;
export type CardSize = keyof typeof CARD_SIZES;
export type CardTheme = "signal" | "paper";

const BLUE = "#0000ff";
const CREAM = "#f5f5f0";
const VOID = "#000000";

function Mark({ size, bars, point }: { size: number; bars: string; point: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={bars}>
      <rect x="0" y="18" width="5" height="6" />
      <rect x="6" y="14" width="5" height="10" />
      <rect x="12" y="10" width="5" height="14" />
      <polygon points="12,10 17,10 24,0" fill={point} />
    </svg>
  );
}

/** Card width per size; the card is always 5:7 and everything inside it scales from this width. */
const CARD_WIDTH: Record<CardSize, number> = { story: 842, feed: 520, link: 360 };

export function renderCardImage(stats: WrapStats, size: CardSize, theme: CardTheme, rank: RankView | null = null, updatedAt: Date | null = null): ImageResponse {
  const summary = rankSummary(rank, stats);
  const { score } = scoreYear(stats);
  const persona = personaFor(stats);
  const standout = standoutStats(stats);
  const { width, height } = CARD_SIZES[size];
  const wide = size === "link";
  const cardWidth = CARD_WIDTH[size];
  // u: one unit inside the card (1 at the story card's width).
  const u = cardWidth / CARD_WIDTH.story;

  const bg = theme === "paper" ? CREAM : VOID;
  const ink = theme === "paper" ? VOID : CREAM;
  const muted = theme === "paper" ? "#555555" : "rgba(245,245,240,0.66)";
  const glow = theme === "paper" ? "rgba(0,0,255,0.14)" : "rgba(0,0,255,0.5)";
  const final = updatedAt !== null && updatedAt.getTime() >= Date.UTC(stats.year + 1, 0, 1);
  const freshness = updatedAt ? ` · ${final ? "FINAL" : "LIVE"} · updated ${updatedAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}` : "";

  const card = (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: cardWidth,
        height: cardWidth * 1.4,
        padding: 60 * u,
        borderRadius: 48 * u,
        background: BLUE,
        backgroundImage: "radial-gradient(120% 80% at 100% 0%, rgba(245,245,240,0.24), rgba(245,245,240,0) 55%)",
        color: CREAM,
        boxShadow: `0 ${30 * u}px ${90 * u}px rgba(0,0,255,0.32)`,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 16 * u, fontSize: 28 * u, letterSpacing: 3 * u }}>
        <Mark size={46 * u} bars={CREAM} point={CREAM} />
        <span>{`WRAPPED ${stats.year}`}</span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 28 * u, marginTop: 48 * u }}>
        {stats.avatarUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- satori renders plain <img> only
          <img src={stats.avatarUrl} width={120 * u} height={120 * u} style={{ borderRadius: 999, border: `${5 * u}px solid ${CREAM}` }} alt="" />
        )}
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <span style={{ fontSize: 52 * u }}>{`@${stats.login}`}</span>
          {persona && <span style={{ fontSize: 30 * u, opacity: 0.86 }}>{persona.name}</span>}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: "auto" }}>
        <span style={{ fontSize: 240 * u, lineHeight: 0.9, letterSpacing: -8 * u }}>{score.toLocaleString("en-US")}</span>
        <span style={{ fontSize: 28 * u, letterSpacing: 3 * u, opacity: 0.86 }}>2026 SCORE</span>
      </div>
      <div
        style={{
          display: "flex",
          alignSelf: "flex-start",
          marginTop: 28 * u,
          padding: `${12 * u}px ${24 * u}px`,
          borderRadius: 999,
          border: "1px solid rgba(245,245,240,0.5)",
          fontSize: 28 * u,
        }}
      >
        {summary.pill}
      </div>
      <div style={{ display: "flex", gap: 28 * u, marginTop: 40 * u, paddingTop: 32 * u, borderTop: "1px solid rgba(245,245,240,0.35)" }}>
        {standout.map((item) => (
          <div key={item.label} style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <span style={{ fontSize: 60 * u }}>{item.value}</span>
            <span style={{ fontSize: 24 * u, opacity: 0.86 }}>{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );

  const signature = (
    <div style={{ display: "flex", flexDirection: "column", alignItems: wide ? "flex-start" : "center", gap: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: wide ? 28 : 32 }}>
        <Mark size={wide ? 32 : 38} bars={ink} point={BLUE} />
        <span>wrapped.outship.dev</span>
      </div>
      <span style={{ fontSize: wide ? 18 : 22, color: muted }}>{`Public GitHub data, ${windowLabel(stats)}, ${stats.year}${freshness}${rank?.status === "ranked" ? ` · rank as of ${stats.to}` : ""}`}</span>
    </div>
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: wide ? "row" : "column",
          alignItems: "center",
          justifyContent: "center",
          gap: wide ? 64 : 56,
          padding: wide ? 48 : 64,
          background: bg,
          backgroundImage: `radial-gradient(60% 50% at ${wide ? "30% 50%" : "50% 55%"}, ${glow}, rgba(0,0,0,0))`,
          color: ink,
        }}
      >
        {size === "story" && (
          <span style={{ fontSize: 68, letterSpacing: -2, textAlign: "center", maxWidth: 900 }}>{`In ${stats.year}, @${stats.login} shipped.`}</span>
        )}
        {card}
        {wide ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 32, maxWidth: 620 }}>
            <span style={{ fontSize: 60, lineHeight: 1.05, letterSpacing: -2 }}>
              {rank?.status === "ranked" && rank.headline ? `@${stats.login}: ${rank.headline.text}` : `@${stats.login}'s ${stats.year} on GitHub`}
            </span>
            {signature}
          </div>
        ) : (
          signature
        )}
      </div>
    ),
    {
      width,
      height,
      headers: { "Cache-Control": "public, max-age=3600", "X-Robots-Tag": "noindex" },
    },
  );
}

/** The head-to-head link preview (1200×630): both builders, their 2026 Scores and who outshipped whom. */
export function renderVersusImage(a: WrapStats, b: WrapStats, scoreA: number, scoreB: number): ImageResponse {
  const side = (stats: WrapStats, score: number, won: boolean) => (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        flex: 1,
        gap: 18,
        padding: 44,
        borderRadius: 36,
        background: won ? BLUE : "#ffffff",
        color: won ? CREAM : VOID,
        border: won ? "none" : "2px solid #dcdcd4",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        {stats.avatarUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- satori renders plain <img> only
          <img src={stats.avatarUrl} width={84} height={84} style={{ borderRadius: 999 }} alt="" />
        )}
        <span style={{ fontSize: 40 }}>{`@${stats.login}`}</span>
      </div>
      <span style={{ fontSize: 150, lineHeight: 0.9, letterSpacing: -6 }}>{score.toLocaleString("en-US")}</span>
      <span style={{ fontSize: 24, letterSpacing: 3, opacity: 0.86 }}>{won ? "2026 SCORE · OUTSHIPPED" : "2026 SCORE"}</span>
    </div>
  );
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", gap: 28, padding: 48, background: CREAM, color: VOID }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 30 }}>
            <Mark size={38} bars={VOID} point={BLUE} />
            <span>{`Outship Wrapped ${a.year} · head-to-head`}</span>
          </div>
          <span style={{ fontSize: 24, color: "#555555" }}>wrapped.outship.dev</span>
        </div>
        <div style={{ display: "flex", flex: 1, gap: 28, alignItems: "stretch" }}>
          {side(a, scoreA, scoreA > scoreB)}
          <div style={{ display: "flex", alignItems: "center", fontSize: 40, color: "#555555" }}>vs</div>
          {side(b, scoreB, scoreB > scoreA)}
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
