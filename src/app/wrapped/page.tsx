import type { Metadata } from "next";

import { WrappedLanding } from "@/components/wrapped/landing";

export const dynamic = "force-dynamic";

// The canonical landing is /2026 (spec §7.1); the root serves the same page.
export const metadata: Metadata = { alternates: { canonical: "/2026" } };

export default async function WrappedHome({ searchParams }: PageProps<"/wrapped">) {
  const params = await searchParams;
  return <WrappedLanding error={typeof params.error === "string" ? params.error : null} via={typeof params.via === "string" && /^[a-z]{1,16}$/.test(params.via) ? params.via : null} />;
}
