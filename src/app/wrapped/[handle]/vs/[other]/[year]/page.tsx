// Head-to-head: wrapped.outship.dev/@a/vs/@b/2026 (spec §4.3). Two real
// wraps side by side. Not indexed: either builder may not have claimed theirs.

import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";

import { VersusView } from "@/components/wrapped/versus-view";
import { WrapIntro, WrapNotice } from "@/components/wrapped/wrap-story-view";
import { normalizeLogin } from "@/lib/wrapped/github";
import { WRAP_YEAR } from "@/lib/wrapped/load";
import { WRAPPED_CANONICAL_ORIGIN, wrappedBasePathFor, wrappedHref } from "@/lib/wrapped/routing";

export const dynamic = "force-dynamic";

type Params = { handle: string; other: string; year: string };

function login(segment: string): { login: string; raw: string } | null {
  let raw: string;
  try {
    raw = decodeURIComponent(segment);
  } catch {
    return null;
  }
  if (!raw.startsWith("@")) return null;
  const value = normalizeLogin(raw.slice(1));
  return value ? { login: value.toLowerCase(), raw: raw.slice(1) } : null;
}

function parse(params: Params) {
  const a = login(params.handle);
  const b = login(params.other);
  if (!a || !b || params.year !== String(WRAP_YEAR)) return null;
  return { a, b, path: `/@${a.login}/vs/@${b.login}/${WRAP_YEAR}` };
}

export async function generateMetadata({ params }: PageProps<"/wrapped/[handle]/vs/[other]/[year]">): Promise<Metadata> {
  const parsed = parse(await params);
  if (!parsed) return { robots: { index: false } };
  const title = `@${parsed.a.login} vs @${parsed.b.login}: who outshipped who in ${WRAP_YEAR}?`;
  const image = `${WRAPPED_CANONICAL_ORIGIN}/api/wrapped/vs-card?a=${parsed.a.login}&b=${parsed.b.login}`;
  const description = `A head-to-head of two real ${WRAP_YEAR}s on GitHub. Think you outshipped them? Wrap your own.`;
  return {
    title,
    description,
    alternates: { canonical: parsed.path },
    robots: { index: false, follow: true },
    openGraph: { title, description, url: parsed.path, siteName: "Outship Wrapped", images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function VersusPage({ params }: PageProps<"/wrapped/[handle]/vs/[other]/[year]">) {
  const parsed = parse(await params);
  if (!parsed) notFound();
  const base = wrappedBasePathFor((await headers()).get("host"));
  if (parsed.a.raw !== parsed.a.login || parsed.b.raw !== parsed.b.login) permanentRedirect(wrappedHref(base, parsed.path));
  if (parsed.a.login === parsed.b.login) {
    return (
      <WrapNotice backHref={wrappedHref(base, `/@${parsed.a.login}/${WRAP_YEAR}`)} backLabel={`Back to @${parsed.a.login}'s wrap`}>
        <p>That&apos;s the same builder twice. Pick someone else to challenge.</p>
      </WrapNotice>
    );
  }
  return (
    <Suspense fallback={<WrapIntro />}>
      <VersusView a={parsed.a.login} b={parsed.b.login} base={base} publicUrl={`${WRAPPED_CANONICAL_ORIGIN}${parsed.path}`} />
    </Suspense>
  );
}
