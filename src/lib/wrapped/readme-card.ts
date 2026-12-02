// The README card (spec §7.2): a small static SVG a builder can put on their
// GitHub profile. Plain text and shapes, every value escaped, nothing that runs.

import { rankSummary, standoutStats } from "./copy";
import type { WrapStats } from "./metrics";
import type { RankView } from "./rank";
import { scoreYear } from "./score";

// Built with concatenation so the source stays valid even if a tool decodes entities.
const AMP = "&" + "amp;";
const LT = "&" + "lt;";
const GT = "&" + "gt;";
const QUOT = "&" + "quot;";
const APOS = "&" + "#39;";

const escape = (value: string) =>
  value.replace(/&/g, AMP).replace(/</g, LT).replace(/>/g, GT).replace(/"/g, QUOT).replace(/'/g, APOS);

const FONT = "-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";

export function readmeCardSvg(stats: WrapStats, rank: RankView | null): string {
  const score = scoreYear(stats).score.toLocaleString("en-US");
  const pill = rankSummary(rank, stats).pill;
  const facts = standoutStats(stats).slice(0, 4);
  const handle = escape(`@${stats.login}`);
  const pillWidth = Math.min(200, 24 + pill.length * 7.4);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="200" viewBox="0 0 520 200" role="img" aria-label="${escape(`${handle}'s ${stats.year} Wrapped: 2026 Score ${score}, ${pill}`)}">
  <title>${escape(`@${stats.login}'s ${stats.year} Wrapped on Outship: 2026 Score ${score}`)}</title>
  <rect width="520" height="200" rx="18" fill="#f5f5f0" stroke="#dcdcd4"/>
  <g transform="translate(20 20) scale(0.75)" fill="#000000">
    <rect x="0" y="18" width="5" height="6"/><rect x="6" y="14" width="5" height="10"/><rect x="12" y="10" width="5" height="14"/>
    <polygon points="12,10 17,10 24,0" fill="#0000ff"/>
  </g>
  <text x="44" y="35" font-family="${FONT}" font-size="12" letter-spacing="1.2" fill="#555555">OUTSHIP WRAPPED ${stats.year}</text>
  <text x="20" y="66" font-family="${FONT}" font-size="18" font-weight="600" fill="#000000">${handle}</text>
  <text x="20" y="122" font-family="${FONT}" font-size="54" font-weight="600" letter-spacing="-2" fill="#0000ff">${score}</text>
  <text x="20" y="142" font-family="${FONT}" font-size="11" letter-spacing="1.2" fill="#555555">2026 SCORE</text>
  <rect x="20" y="152" width="${pillWidth.toFixed(0)}" height="18" rx="9" fill="#e6e6ff"/>
  <text x="${(20 + pillWidth / 2).toFixed(0)}" y="165" text-anchor="middle" font-family="${FONT}" font-size="11" fill="#000000">${escape(pill)}</text>
  ${facts
    .map(
      (fact, i) => `<text x="320" y="${50 + i * 36}" font-family="${FONT}" font-size="18" font-weight="600" fill="#000000">${escape(fact.value)}</text>
  <text x="320" y="${64 + i * 36}" font-family="${FONT}" font-size="11" fill="#555555">${escape(fact.label)}</text>`,
    )
    .join("\n  ")}
  <text x="500" y="190" text-anchor="end" font-family="${FONT}" font-size="10" fill="#555555">wrapped.outship.dev</text>
</svg>`;
}

/** Copy-paste Markdown for a profile README. */
export function readmeMarkdown(login: string, year: number): string {
  const lower = login.toLowerCase();
  return `[![@${login}'s ${year} Wrapped on Outship](https://wrapped.outship.dev/@${lower}/${year}/card.svg)](https://wrapped.outship.dev/@${lower}/${year})`;
}
