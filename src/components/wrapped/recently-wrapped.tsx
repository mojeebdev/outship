// "Recently wrapped": a slow strip of the latest public wraps, on outship.dev
// (under "shipped just now") and on the Wrapped landing page. Real wraps only,
// newest first; hidden wraps and wraps held for review never appear. The strip
// pauses under a pointer or focus and doesn't move for reduced-motion visitors.

import type { RecentWrap } from "@/lib/wrapped/store";

import "./recently-wrapped.css";

/** Fewer than this and the row just sits still: a loop of three looks broken. */
const SCROLL_FROM = 8;
const SECONDS_PER_WRAP = 3;

function Chip({ wrap, href, hidden = false }: { wrap: RecentWrap; href: string; hidden?: boolean }) {
  return (
    <li className="rwr-chip" aria-hidden={hidden || undefined}>
      <a href={href} tabIndex={hidden ? -1 : undefined}>
        {/* GitHub's own avatar, already sized: nothing to optimise. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={wrap.avatarUrl} alt="" width={28} height={28} loading="lazy" decoding="async" />
        <span>@{wrap.displayLogin}</span>
      </a>
    </li>
  );
}

export function RecentlyWrapped({
  wraps,
  count,
  hrefFor,
  cta,
  heading = "recently wrapped",
  variant,
}: {
  wraps: RecentWrap[];
  count: number | null;
  hrefFor: (login: string) => string;
  cta?: { href: string; label: string };
  heading?: string;
  variant: "outship" | "wrapped";
}) {
  if (wraps.length === 0) return null;
  const scrolling = wraps.length >= SCROLL_FROM;
  return (
    <section className={`rwr rwr--${variant}`} aria-labelledby="rwr-heading">
      <div className="rwr-head">
        <h2 id="rwr-heading">{heading}</h2>
        {count !== null && count > 0 && (
          <p>
            <strong>{count.toLocaleString("en-US")}</strong> builder{count === 1 ? "" : "s"} wrapped their 2026 so far
          </p>
        )}
      </div>
      <div className={scrolling ? "rwr-viewport rwr-viewport--scroll" : "rwr-viewport"}>
        <ul
          className={scrolling ? "rwr-track rwr-track--scroll" : "rwr-track"}
          style={scrolling ? ({ "--rwr-duration": `${wraps.length * SECONDS_PER_WRAP}s` } as React.CSSProperties) : undefined}
        >
          {wraps.map((wrap) => (
            <Chip key={wrap.login} wrap={wrap} href={hrefFor(wrap.login)} />
          ))}
          {/* The second copy makes the loop seamless; it's skipped by screen readers and the keyboard. */}
          {scrolling && wraps.map((wrap) => <Chip key={`copy-${wrap.login}`} wrap={wrap} href={hrefFor(wrap.login)} hidden />)}
        </ul>
      </div>
      {cta && (
        <a className="rwr-cta" href={cta.href}>
          {cta.label}
        </a>
      )}
    </section>
  );
}
