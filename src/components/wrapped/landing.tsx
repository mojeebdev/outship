// The Outship Wrapped landing page (wrapped.outship.dev and /2026). One
// input, one button, and a real count of builders wrapped so far.

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { headers } from "next/headers";

import { jsonLd } from "@/lib/structured-data";
import { WRAP_YEAR } from "@/lib/wrapped/load";
import { WRAPPED_CANONICAL_ORIGIN, wrappedBasePathFor, wrappedHref } from "@/lib/wrapped/routing";
import { countEvent, recentWraps, wrappedCount } from "@/lib/wrapped/store";
import { RecentlyWrapped } from "./recently-wrapped";
import { WrappedFooter, WrappedHeader } from "./site-chrome";

/** Outship's own sign-up (the same as "connect with github" on outship.dev); joining also claims your wrap. */
const JOIN_HREF = "https://outship.dev/api/auth/github/login";

const ERRORS: Record<string, string> = {
  invalid: "That isn't a GitHub username. Use the name from github.com/username.",
};

export async function WrappedLanding({ error, via = null }: { error: string | null; via?: string | null }) {
  const host = (await headers()).get("host");
  const base = wrappedBasePathFor(host);
  const finalEdition = Date.now() >= Date.UTC(WRAP_YEAR + 1, 0, 1);
  const { env, ctx } = await getCloudflareContext({ async: true });
  const [count, recent] = await Promise.all([
    wrappedCount(env.DB, WRAP_YEAR).catch(() => null),
    recentWraps(env.DB, WRAP_YEAR).catch(() => []),
  ]);
  ctx.waitUntil(countEvent(env.DB, "landing").catch(() => undefined));

  const structured = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Outship Wrapped 2026",
    url: `${WRAPPED_CANONICAL_ORIGIN}/2026`,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Web",
    description: "A recap of your 2026 on GitHub that ends with your rank among builders on Outship.",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: { "@type": "Organization", name: "BlindspotLab Limited", url: "https://outship.dev" },
  };

  return (
    <div className="wr wrw" data-theme="paper">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structured) }} />
      <WrappedHeader base={base} />

      <main className="wrw-hero">
        <p className="wrw-eyebrow">{WRAP_YEAR} edition</p>
        <h1 className="wrw-title">
          Your year. Your code. <span>Your rank.</span>
        </h1>
        <p className="wrw-sub">Your {WRAP_YEAR} on GitHub, wrapped and ranked among builders on Outship. Public data only, no sign-up. {finalEdition ? "The year is complete; this is the final edition." : "This is a live edition: activity keeps counting through December 31."}</p>

        <form className="wrw-form" method="get" action={wrappedHref(base, "/go")}>
          <label htmlFor="wrw-u" className="wr-visually-hidden">
            GitHub username
          </label>
          {via && <input type="hidden" name="via" value={via} />}
          <input id="wrw-u" name="u" placeholder="Your GitHub username" autoComplete="off" autoCapitalize="none" spellCheck={false} required maxLength={100} />
          <button type="submit">Wrap my {WRAP_YEAR}</button>
        </form>
        {error && ERRORS[error] && (
          <p className="wrw-error" role="alert">
            {ERRORS[error]}
          </p>
        )}
        {count !== null && count > 0 && (
          <p className="wrw-count">
            <strong>{count.toLocaleString("en-US")}</strong> builder{count === 1 ? "" : "s"} wrapped so far
          </p>
        )}
      </main>

      <RecentlyWrapped variant="wrapped" heading="Recently wrapped" wraps={recent} count={null} hrefFor={(login) => wrappedHref(base, `/@${login}/${WRAP_YEAR}`)} />

      <section className="wrw-steps" aria-label="How it works">
        <div>
          <span>1</span>
          <p>Type your GitHub username.</p>
        </div>
        <div>
          <span>2</span>
          <p>Watch your year: streaks, what you shipped, your languages.</p>
        </div>
        <div>
          <span>3</span>
          <p>Get your 2026 Score and rank, then post your card.</p>
        </div>
      </section>


      <section className="wrw-join" aria-labelledby="wrw-join-h">
        <h2 id="wrw-join-h">
          Seeing <span className="wrw-tag">unclaimed</span> next to your name?
        </h2>
        <p>
          It just means you haven&apos;t joined Outship yet. It never stops you getting your Wrapped. Join, and Outship keeps counting
          what you ship all year: daily streaks, a public profile, and receipts you can put onchain on Base.
        </p>
        <a className="wrw-join__cta" href={JOIN_HREF}>
          Join Outship with GitHub
        </a>
      </section>

      <WrappedFooter />
    </div>
  );
}
