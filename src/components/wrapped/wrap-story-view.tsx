// Loads one wrap and renders its full-screen story, or an honest notice
// (queued, not found, hidden...). Shared by the public wrap page
// (wrapped.outship.dev/@handle/2026) and the review page.

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { headers } from "next/headers";
import { cache } from "react";

import { LogoMark } from "@/components/icons";
import { getCurrentBuilder } from "@/lib/auth/current-builder";
import { shareText } from "@/lib/wrapped/copy";
import { readmeMarkdown } from "@/lib/wrapped/readme-card";
import { depthFor, signInHref } from "@/lib/wrapped/depth";
import { loadRank, loadWrap, type WrapResult } from "@/lib/wrapped/load";
import { countEvent, findBuilderTwin, getWrapAttestation, recordWrappedOpen } from "@/lib/wrapped/store";
import { isFinal, yearEnd } from "@/lib/wrapped/attest";
import { buildStorySlides } from "./build-story";
import { StoryPlayer } from "./story-player";
import { VisibilityButton } from "./visibility-button";

const MESSAGES: Record<Exclude<Extract<WrapResult, { ok: false }>["reason"], "queued">, string> = {
  invalid: "That isn't a GitHub username.",
  bot: "That's a bot account. Wrapped is for people.",
  organization: "That's an organization. Wraps are for individual builders, so try one of its members.",
  not_found: "There's no GitHub user with that name.",
  unavailable: "GitHub didn't answer just now, so there's nothing to show. Nothing is made up in its place.",
  rate_limited: "Too many wraps from here right now. Try again in a minute.",
};

/** One wrap per request: page metadata and the page share this, so GitHub is asked once. */
export const loadWrapForRequest = cache(async (handle: string) =>
  loadWrap(handle, new Request("https://outship.dev/wrapped", { headers: await headers() })),
);

/** The intro that plays while GitHub answers, so the wait is part of the show. */
export function WrapIntro() {
  return (
    <main className="wr wrw-intro" data-theme="paper" aria-busy="true">
      <LogoMark className="wr-mark wrw-intro__mark" aria-hidden="true" />
      <p className="wrw-intro__title">Wrapping your 2026</p>
      <p className="wrw-intro__sub" role="status">
        Reading your year from GitHub
      </p>
    </main>
  );
}

export function WrapNotice({ children, backHref, backLabel }: { children: React.ReactNode; backHref: string; backLabel: string }) {
  return (
    <main className="wr wrw-notice" data-theme="paper">
      <div className="wrw-notice__box" role="status">
        {children}
      </div>
      <a className="wrw-link" href={backHref}>
        {backLabel}
      </a>
    </main>
  );
}

export async function WrapStoryView({
  handle,
  returnPath,
  homeHref,
  homeLabel,
  challengeAction,
  publicUrl,
  referredVia = null,
}: {
  handle: string;
  /** This page, for "connect GitHub" to come back to. */
  returnPath: string;
  /** Where Close / "Wrap your own" goes. */
  homeHref: string;
  homeLabel: string;
  challengeAction: string;
  /** The canonical public URL: enables Share and funnel counts. Null on review pages. */
  publicUrl: string | null;
  /** The share channel that brought this visitor here; a wrap generated now counts as referred by it. */
  referredVia?: string | null;
}) {
  const [result, viewer] = await Promise.all([
    loadWrapForRequest(handle),
    getCurrentBuilder().catch(() => null),
  ]);

  if (!result.ok) {
    if (result.reason === "queued") {
      return (
        <WrapNotice backHref={homeHref} backLabel={homeLabel}>
          <p>
            <strong>You&apos;re #{result.position.toLocaleString("en-US")} in line.</strong> GitHub limits how fast anyone can read its
            public data, so wraps take turns. Refresh this page to check your place.
          </p>
          <p>
            Is this your GitHub? <a href={signInHref(returnPath)}>Skip the line: sign in with GitHub</a>, and your wrap is built right away with
            your own GitHub access.
          </p>
        </WrapNotice>
      );
    }
    return (
      <WrapNotice backHref={homeHref} backLabel={homeLabel}>
        <p>{MESSAGES[result.reason]}</p>
      </WrapNotice>
    );
  }
  const isOwner = viewer !== null && viewer.githubLogin.toLowerCase() === result.stats.login.toLowerCase();
  if (result.snapshot?.hidden) {
    return (
      <WrapNotice backHref={homeHref} backLabel={homeLabel}>
        <p>{isOwner ? "You hid this wrap. Nobody else can see it, and it shows without a name on leaderboards." : "This wrap was hidden by its owner."}</p>
        {isOwner && <VisibilityButton hidden />}
      </WrapNotice>
    );
  }

  const { stats } = result;
  const { env, ctx } = await getCloudflareContext({ async: true });
  const communityOpen = await recordWrappedOpen(env.DB, stats.login, stats.year).catch(() => ({ count: 0, returning: false }));
  if (referredVia && result.created) {
    ctx.waitUntil(countEvent(env.DB, "referred_wrap", { channel: referredVia }).catch(() => undefined));
  }
  const [rank, previousYear, builderTwin] = await Promise.all([
    loadRank(result.snapshot),
    loadWrap(stats.login, null, 2025).then((historical) => historical.ok && !historical.snapshot?.hidden ? historical.stats : null).catch(() => null),
    findBuilderTwin(env.DB, stats).catch(() => null),
  ]);
  const isOwnerNow = viewer !== null && viewer.githubLogin.toLowerCase() === stats.login.toLowerCase();
  const attestation = isOwnerNow && result.snapshot
    ? await getWrapAttestation((await getCloudflareContext({ async: true })).env.DB, stats.login, stats.year)
    : null;
  const own = viewer !== null && viewer.githubLogin.toLowerCase() === stats.login.toLowerCase();
  const depth = depthFor({ viewerLogin: viewer?.githubLogin ?? null, wrapLogin: stats.login, source: result.snapshot?.source ?? null, returnPath, privateContributions: stats.privateContributions });
  const tier = rank?.status === "ranked" ? (rank.tier?.name ?? "") : "";
  const slides = buildStorySlides({
    stats,
    rank,
    depth,
    challengeAction,
    downloadHref: `/api/wrapped/card?u=${encodeURIComponent(stats.login)}&size=story`,
    canHide: isOwner && result.snapshot !== null && publicUrl !== null,
    ownerCountry: isOwner && result.snapshot ? { country: result.snapshot.country, optedOut: result.snapshot.countryOptOut } : null,
    ai: result.snapshot?.aiLines ?? null,
    communityOpenCount: communityOpen.count,
    hasOpenedBefore: communityOpen.returning,
    previousYear,
    builderTwin,
    ownerAttest:
      isOwnerNow && result.snapshot
        ? {
            final: isFinal(result.snapshot),
            attestedUid: attestation?.uid ?? null,
            opensAt: new Date(yearEnd(stats.year)).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }),
          }
        : null,
    share: publicUrl
      ? { url: publicUrl, text: shareText(stats, rank, publicUrl), title: `@${stats.login}'s ${stats.year} Wrapped`, tier, readme: readmeMarkdown(stats.login, stats.year) }
      : null,
  });

  return (
    <StoryPlayer
      slides={slides}
      closeHref={homeHref}
      closeLabel={own ? "Home" : homeLabel}
      title={`@${stats.login}'s ${stats.year} Wrapped`}
      track={publicUrl !== null}
      tier={tier}
      updatedAt={result.snapshot?.generatedAt ?? null}
      final={result.snapshot ? isFinal(result.snapshot) : false}
    />
  );
}
