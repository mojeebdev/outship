import type { Metadata } from "next";

import { WrappedLanding } from "@/components/wrapped/landing";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  alternates: { canonical: "/2026" },
  openGraph: {
    title: "Outship Wrapped 2026",
    description: "Your year. Your code. Your rank. Your 2026 on GitHub, wrapped and ranked.",
    url: "/2026",
    siteName: "Outship Wrapped",
    type: "website",
  },
  twitter: { card: "summary", title: "Outship Wrapped 2026", description: "Your year. Your code. Your rank." },
};

export default async function WrappedEdition({ searchParams }: PageProps<"/wrapped/2026">) {
  const params = await searchParams;
  return <WrappedLanding error={typeof params.error === "string" ? params.error : null} via={typeof params.via === "string" && /^[a-z]{1,16}$/.test(params.via) ? params.via : null} />;
}
