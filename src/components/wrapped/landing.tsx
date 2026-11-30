// The Outship Wrapped landing page (wrapped.outship.dev and /2026). One
// input, one button, and a real count of builders wrapped so far.

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { headers } from "next/headers";

import { LogoMark } from "@/components/icons";
import { PrivacyChoicesLink } from "@/components/privacy-choices-link";
import { jsonLd } from "@/lib/structured-data";
import { signInHref } from "@/lib/wrapped/depth";
import { WRAP_YEAR } from "@/lib/wrapped/load";
import { WRAPPED_CANONICAL_ORIGIN, wrappedBasePathFor, wrappedHref } from "@/lib/wrapped/routing";
import { countEvent, wrappedCount } from "@/lib/wrapped/store";

const ERRORS: Record<string, string> = {
  invalid: "That isn't a GitHub username. Use the name from github.com/username.",
};

export async function WrappedLanding({ error }: { error: string | null }) {
  const host = (await headers()).get("host");
  const base = wrappedBasePathFor(host);
  const { env, ctx } = await getCloudflareContext({ async: true });
  const count = await wrappedCount(env.DB, WRAP_YEAR).catch(() => null);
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
      <header className="wrw-top">
        <a href={wrappedHref(base, "/")} className="wrw-brand">
          <LogoMark className="wr-mark wrw-brand__mark" aria-hidden="true" />
          <span>Outship Wrapped</span>
        </a>
        <a className="wrw-link" href="https://outship.dev">
          outship.dev
        </a>
      </header>

      <main className="wrw-hero">
        <p className="wrw-eyebrow">{WRAP_YEAR} edition</p>
        <h1 className="wrw-title">
          Your year. Your code. <span>Your rank.</span>
        </h1>
        <p className="wrw-sub">Your {WRAP_YEAR} on GitHub, wrapped and ranked among builders on Outship. Public data only, no sign-up.</p>

        <form className="wrw-form" method="get" action={wrappedHref(base, "/go")}>
          <label htmlFor="wrw-u" className="wr-visually-hidden">
            GitHub username
          </label>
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

      <p className="wrw-depth">
        Most of your work is private? <a href={signInHref("/")}>For deeper results, connect GitHub</a>. Private work shows only as
        counts, never repo names.
      </p>

      <footer className="wrw-foot">
        <span>An Outship product by BlindspotLab Limited</span>
        <span>
          <a href="https://outship.dev/privacy">Privacy</a>
          {" · "}
          <PrivacyChoicesLink className="wrw-footbtn" />
        </span>
      </footer>
    </div>
  );
}
