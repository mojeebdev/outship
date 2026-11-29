// The full Outship Wrapped story, full screen, for review (Stage 5). Real
// public GitHub data only. Signed in and looking at your own wrap: the deeper
// version built with your own token. Not signed in: "For deeper results,
// connect GitHub", which brings you straight back here.

import { headers } from "next/headers";
import Link from "next/link";

import { buildStorySlides } from "@/components/wrapped/build-story";
import { StoryPlayer } from "@/components/wrapped/story-player";
import { getCurrentBuilder } from "@/lib/auth/current-builder";
import { depthFor } from "@/lib/wrapped/depth";
import { loadRank, loadWrap } from "@/lib/wrapped/load";

export const dynamic = "force-dynamic";

const MESSAGES = {
  invalid: "That isn't a GitHub username.",
  bot: "That's a bot account. Wrapped is for people.",
  organization: "That's an organization. Wraps are for individual builders, so try one of its members.",
  not_found: "There's no GitHub user with that name.",
  unavailable: "GitHub didn't answer just now, so there's nothing to show. Nothing is made up in its place.",
  rate_limited: "Too many wraps from here right now. Try again in a minute.",
} as const;

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <main className="wrr">
      <div className="wrr-error" role="status">
        {children}
      </div>
      <Link href="/review-2026" className="wrr-back">
        Back to the review page
      </Link>
    </main>
  );
}

export default async function StoryPage({ searchParams }: PageProps<"/review-2026/story">) {
  const params = await searchParams;
  const handle = typeof params.u === "string" ? params.u.trim() : "";
  if (!handle) return <Notice>Add a GitHub username to play a story.</Notice>;

  const returnPath = `/review-2026/story?u=${encodeURIComponent(handle)}`;
  const [result, viewer] = await Promise.all([
    loadWrap(handle, new Request("https://outship.dev/review-2026/story", { headers: await headers() })),
    getCurrentBuilder().catch(() => null),
  ]);

  if (!result.ok) {
    if (result.reason === "queued") {
      return (
        <Notice>
          <p>
            <strong>You&apos;re #{result.position.toLocaleString("en-US")} in line.</strong> GitHub limits how fast anyone can read its
            public data, so wraps take turns. Refresh this page to check your place.
          </p>
          <p>
            <a href={`/api/auth/github/login?next=${encodeURIComponent(returnPath)}`}>Skip the line: sign in with GitHub</a>. Your wrap
            then uses your own GitHub allowance.
          </p>
        </Notice>
      );
    }
    return <Notice>{MESSAGES[result.reason]}</Notice>;
  }
  if (result.snapshot?.hidden) return <Notice>This wrap was hidden by its owner.</Notice>;

  const { stats } = result;
  const rank = await loadRank(result.snapshot);
  const depth = depthFor({
    viewerLogin: viewer?.githubLogin ?? null,
    wrapLogin: stats.login,
    source: result.snapshot?.source ?? null,
    returnPath,
  });
  const slides = buildStorySlides({
    stats,
    rank,
    depth,
    challengeAction: "/review-2026/story",
    downloadHref: `/review-2026/card?u=${encodeURIComponent(stats.login)}&size=story`,
  });

  return <StoryPlayer slides={slides} closeHref={`/review-2026?u=${encodeURIComponent(stats.login)}`} title={`@${stats.login}'s ${stats.year} Wrapped`} />;
}
