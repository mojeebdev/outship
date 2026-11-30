// The full Outship Wrapped story for review. Same view as the public wrap
// page, without sharing or funnel counts.

import { WrapNotice, WrapStoryView } from "@/components/wrapped/wrap-story-view";

export const dynamic = "force-dynamic";

export default async function StoryPage({ searchParams }: PageProps<"/review-2026/story">) {
  const params = await searchParams;
  const handle = typeof params.u === "string" ? params.u.trim() : "";
  if (!handle) {
    return (
      <WrapNotice backHref="/review-2026" backLabel="Back to the review page">
        <p>Add a GitHub username to play a story.</p>
      </WrapNotice>
    );
  }
  return (
    <WrapStoryView
      handle={handle}
      returnPath={`/review-2026/story?u=${encodeURIComponent(handle)}`}
      homeHref={`/review-2026?u=${encodeURIComponent(handle)}`}
      homeLabel="Close"
      challengeAction="/review-2026/story"
      publicUrl={null}
    />
  );
}
