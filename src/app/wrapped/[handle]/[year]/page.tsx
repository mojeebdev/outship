// A public wrap: wrapped.outship.dev/@handle/2026. The full story, with a
// link preview showing the rank. Indexed only once its owner has claimed it
// (DECISIONS.md), and never when hidden, empty or under review.

import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";

import { loadWrapForRequest, WrapIntro, WrapStoryView } from "@/components/wrapped/wrap-story-view";
import { normalizeLogin } from "@/lib/wrapped/github";
import { loadRank, WRAP_YEAR } from "@/lib/wrapped/load";
import { WRAPPED_CANONICAL_ORIGIN, wrappedBasePathFor, wrappedHref } from "@/lib/wrapped/routing";
import { scoreYear } from "@/lib/wrapped/score";
import { countEvent } from "@/lib/wrapped/store";

export const dynamic = "force-dynamic";

type Params = { handle: string; year: string };

function parse(params: Params): { login: string; raw: string } | null {
  let raw: string;
  try {
    raw = decodeURIComponent(params.handle);
  } catch {
    return null;
  }
  if (!raw.startsWith("@") || params.year !== String(WRAP_YEAR)) return null;
  const login = normalizeLogin(raw.slice(1));
  return login ? { login, raw: raw.slice(1) } : null;
}

export async function generateMetadata({ params }: PageProps<"/wrapped/[handle]/[year]">): Promise<Metadata> {
  const parsed = parse(await params);
  if (!parsed) return { robots: { index: false } };
  const path = `/@${parsed.login.toLowerCase()}/${WRAP_YEAR}`;
  const result = await loadWrapForRequest(parsed.login);
  if (!result.ok || result.snapshot?.hidden) return { title: `@${parsed.login}'s ${WRAP_YEAR} Wrapped`, robots: { index: false }, alternates: { canonical: path } };

  const { stats, snapshot } = result;
  const rank = await loadRank(snapshot);
  const headline = rank?.status === "ranked" && rank.headline ? rank.headline.text : `${scoreYear(stats).score} 2026 Score`;
  const title = `@${stats.login}'s ${WRAP_YEAR} Wrapped: ${headline}`;
  const description = `${stats.contributions.toLocaleString("en-US")} contributions across ${stats.activeDays.toLocaleString("en-US")} active days in ${WRAP_YEAR}. See @${stats.login}'s year on GitHub, and wrap your own.`;
  const image = `${WRAPPED_CANONICAL_ORIGIN}/api/wrapped/card?u=${encodeURIComponent(stats.login.toLowerCase())}&size=link`;
  const indexable = !!snapshot && snapshot.claimed && snapshot.eligible && !snapshot.hidden && stats.contributions > 0;

  return {
    title,
    description,
    alternates: { canonical: path },
    robots: { index: indexable, follow: true },
    openGraph: { title, description, url: path, siteName: "Outship Wrapped", type: "profile", images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function WrapPage({ params, searchParams }: PageProps<"/wrapped/[handle]/[year]">) {
  const parsed = parse(await params);
  if (!parsed) notFound();

  const base = wrappedBasePathFor((await headers()).get("host"));
  const lower = parsed.login.toLowerCase();
  const path = `/@${lower}/${WRAP_YEAR}`;
  // Handles are case-insensitive: one URL per wrap, lowercase.
  if (parsed.raw !== lower) permanentRedirect(wrappedHref(base, path));

  // Visits from a shared link (?ref=x, ?ref=whatsapp...): a daily total per channel, nothing about who.
  const query = await searchParams;
  const ref = query.ref;
  const via = typeof query.via === "string" && /^[a-z]{1,16}$/.test(query.via) ? query.via : null;
  if (typeof ref === "string" && /^[a-z]{1,16}$/.test(ref)) {
    const { env, ctx } = await getCloudflareContext({ async: true });
    ctx.waitUntil(countEvent(env.DB, "referred_visit", { channel: ref }).catch(() => undefined));
  }

  // Checks above run before anything streams, so a wrong year is a real 404
  // and a wrong-case handle a real 308. Then the intro plays while GitHub answers.
  return (
    <Suspense fallback={<WrapIntro />}>
      <WrapStoryView
      handle={parsed.login}
      returnPath={wrappedHref(base, path)}
      homeHref={typeof ref === "string" && /^[a-z]{1,16}$/.test(ref) ? `${wrappedHref(base, "/")}?via=${ref}` : wrappedHref(base, "/")}
      referredVia={via}
      homeLabel={`Wrap your own ${WRAP_YEAR}`}
      challengeAction={wrappedHref(base, "/go")}
      publicUrl={`${WRAPPED_CANONICAL_ORIGIN}${path}`}
      />
    </Suspense>
  );
}
