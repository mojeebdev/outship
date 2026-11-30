// Outship Wrapped FAQ. Numbers come from the constants the code uses (store,
// rank, score), so answers can't drift from what Wrapped actually does.

import type { Metadata } from "next";
import { headers } from "next/headers";

import { WrappedFooter, WrappedHeader } from "@/components/wrapped/site-chrome";
import { jsonLd } from "@/lib/structured-data";
import { WRAP_YEAR } from "@/lib/wrapped/load";
import { MIN_POOL } from "@/lib/wrapped/rank";
import { WRAPPED_CANONICAL_ORIGIN, wrappedBasePathFor, wrappedHref, type WrappedBasePath } from "@/lib/wrapped/routing";
import { SNAPSHOT_MAX_AGE_MS } from "@/lib/wrapped/store";

export const metadata: Metadata = {
  title: "FAQ",
  description: "How Outship Wrapped works: where the numbers come from, privacy, ranks, private work, hiding your wrap, and attesting your year on Base.",
  alternates: { canonical: "/faq" },
};

const SUPPORT = "support@mail.outship.dev";
const REFRESH_HOURS = Math.round(SNAPSHOT_MAX_AGE_MS / 3_600_000);
const n = (value: number) => value.toLocaleString("en-US");

type Faq = { q: string; text: string; answer?: (base: WrappedBasePath) => React.ReactNode };

const FAQS: { heading: string; faqs: Faq[] }[] = [
  {
    heading: "The basics",
    faqs: [
      {
        q: "What is Outship Wrapped?",
        text: `Your ${WRAP_YEAR} on GitHub as a short story: what you shipped, your streaks, your languages and your biggest projects. It ends with your ${WRAP_YEAR} Score and where you rank among builders on Outship.`,
      },
      {
        q: "Does it cost anything, or do I need to sign up?",
        text: "No. It's free, and you only need a public GitHub username. Signing in is optional.",
      },
      {
        q: "Where do the numbers come from?",
        text: "From GitHub's own data, read through its official API: your contribution calendar, pull requests, reviews, issues, releases and public repositories. Nothing is estimated or made up. If GitHub doesn't give a number, that slide is skipped.",
      },
      {
        q: "What period does my wrap cover?",
        text: `From 1 January ${WRAP_YEAR} to the day your wrap was last built, shown at the bottom of each slide. It stops changing once the year ends.`,
      },
      {
        q: "How often does my wrap update?",
        text: `At most once every ${REFRESH_HOURS} hours: opening a wrap older than that asks GitHub again. Signing in rebuilds yours straight away.`,
      },
    ],
  },
  {
    heading: "Privacy and private work",
    faqs: [
      {
        q: "Will my private repositories be shown?",
        text: "Never. Private work only ever appears as a count, never a repository name, description or anything else about it.",
      },
      {
        q: "Why should I sign in with GitHub?",
        text: "If your GitHub profile hides private contributions, signing in lets them count toward your active days, streak and volume, and so your score. They count as numbers only. If your profile already shows private contributions, your wrap counts them already and signing in changes nothing. When Wrapped is busy, signing in also lets you skip the line, because your wrap is built with your own GitHub access.",
      },
      {
        q: "Can I hide or delete my wrap?",
        text: `Yes. Sign in and open your wrap to hide it, or show it again, any time. A hidden wrap disappears from your page, cards and the recently wrapped list, and keeps its place on leaderboards without your name. To delete it, email ${SUPPORT}.`,
        answer: () => (
          <>
            Yes. Sign in and open your wrap to hide it, or show it again, any time. A hidden wrap disappears from your page, cards and the
            recently wrapped list, and keeps its place on leaderboards without your name. To delete it, email{" "}
            <a href={`mailto:${SUPPORT}`}>{SUPPORT}</a>.
          </>
        ),
      },
      {
        q: "Where does my country come from?",
        text: "From the location on your public GitHub profile, and only when it clearly names one country. Signed in, you can remove your country from your card.",
      },
      {
        q: "Are the short written lines made by AI?",
        text: "Some are. A model writes a few lines from your numbers only, and every line is checked: it can only use numbers from your wrap, with no ranks, hype or links. If a line fails a check, or the AI isn't available, a standard line is shown instead. Slides with AI lines say so.",
      },
    ],
  },
  {
    heading: "Score and ranks",
    faqs: [
      {
        q: `How is the ${WRAP_YEAR} Score worked out?`,
        text: "From five parts of your year: shipping, consistency, longest streak, volume and collaboration. The full formula, weights and every rule are on How ranking works.",
        answer: (base) => (
          <>
            From five parts of your year: shipping, consistency, longest streak, volume and collaboration. The full formula, weights and
            every rule are on <a href={wrappedHref(base, "/how-ranking-works")}>How ranking works</a>.
          </>
        ),
      },
      {
        q: "What does \"unclaimed\" mean?",
        text: "That builder hasn't joined Outship yet. It never stops anyone getting their Wrapped. Joining with GitHub claims your wrap, and Outship then keeps counting what you ship all year: streaks, a public profile and receipts you can put onchain on Base.",
        answer: () => (
          <>
            That builder hasn&apos;t joined Outship yet. It never stops anyone getting their Wrapped.{" "}
            <a href="https://outship.dev/api/auth/github/login">Joining with GitHub</a> claims your wrap, and Outship then keeps counting
            what you ship all year: streaks, a public profile and receipts you can put onchain on Base.
          </>
        ),
      },
      {
        q: "Who am I ranked against?",
        text: "Everyone who has a wrap on Outship Wrapped this year, not every developer on GitHub. Ranks are live, so they move as more builders wrap.",
      },
      {
        q: "Why don't I see a percentile or tier yet?",
        text: `Percentiles and tiers appear once there are enough wraps to make them mean something: ${n(MIN_POOL.global)} overall, ${n(MIN_POOL.language)} for a language and ${n(MIN_POOL.country)} for a country. Until then you see your place, marked "so far".`,
      },
      {
        q: "Is this the same as the Outship leaderboard?",
        text: "No. Wrapped has its own leaderboard and its own score. Outship's main leaderboard counts only ships verified through the Outship GitHub App, and Wrapped never changes it.",
      },
      {
        q: "Can I compare myself with a friend?",
        text: "Yes. At the end of your story, type their GitHub username to see your years side by side, then share it.",
      },
    ],
  },
  {
    heading: "Sharing and Base",
    faqs: [
      {
        q: "How do I share my wrap?",
        text: "At the end of your story: post it on X (tag @outshipdev), download your card, or copy a card for your GitHub README.",
      },
      {
        q: `Why am I in a line?`,
        text: "GitHub limits how fast anyone can read its data. When Wrapped is busy, wraps take turns, and refreshing the page shows your place. If it's your own wrap, sign in with GitHub to skip the line.",
      },
      {
        q: `Can I put my ${WRAP_YEAR} onchain?`,
        text: `Yes, once the year is final. From 1 January ${WRAP_YEAR + 1}, signed-in builders can attest their final ${WRAP_YEAR} on Base from their own wallet, which pays the gas. Outship signs the numbers, and each GitHub account can attest a year once. Attestations are public and permanent.`,
      },
      {
        q: "Something looks wrong. Who do I tell?",
        text: `Email ${SUPPORT}. A real person reads it.`,
        answer: () => (
          <>
            Email <a href={`mailto:${SUPPORT}`}>{SUPPORT}</a>. A real person reads it.
          </>
        ),
      },
    ],
  },
];

export default async function WrappedFaq() {
  const base = wrappedBasePathFor((await headers()).get("host"));
  const structured = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    url: `${WRAPPED_CANONICAL_ORIGIN}/faq`,
    mainEntity: FAQS.flatMap((group) => group.faqs).map((faq) => ({
      "@type": "Question",
      name: faq.q,
      acceptedAnswer: { "@type": "Answer", text: faq.text },
    })),
  };
  return (
    <div className="wr wrw" data-theme="paper">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structured) }} />
      <WrappedHeader base={base} />
      <main className="wrw-doc">
        <h1>FAQ</h1>
        <p className="wrw-lede">Everything about Outship Wrapped, in plain words.</p>
        {FAQS.map((group) => (
          <section key={group.heading}>
            <h2>{group.heading}</h2>
            <div className="wrw-faq">
              {group.faqs.map((faq) => (
                <details key={faq.q}>
                  <summary>{faq.q}</summary>
                  <p>{faq.answer ? faq.answer(base) : faq.text}</p>
                </details>
              ))}
            </div>
          </section>
        ))}
        <p>
          <a href={wrappedHref(base, "/")}>Wrap your {WRAP_YEAR}</a>
        </p>
      </main>
      <WrappedFooter />
    </div>
  );
}
