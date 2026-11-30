import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Board, boardPath, parsePage } from "@/components/wrapped/board";
import { countryName } from "@/lib/wrapped/country";

export const dynamic = "force-dynamic";

function country(raw: string): { code: string; name: string } | null {
  const code = raw.toUpperCase();
  const name = /^[A-Z]{2}$/.test(code) ? countryName(code) : null;
  return name ? { code, name } : null;
}

export async function generateMetadata({ params, searchParams }: PageProps<"/wrapped/leaderboard/country/[code]">): Promise<Metadata> {
  const found = country((await params).code);
  if (!found) return { robots: { index: false } };
  const page = parsePage((await searchParams).page);
  return {
    title: `Leaderboard: builders in ${found.name}${page > 1 ? `, page ${page}` : ""}`,
    description: `Outship Wrapped 2026: builders in ${found.name} by 2026 Score, live.`,
    alternates: { canonical: boardPath(null, page, found.code) },
  };
}

export default async function CountryBoard({ params, searchParams }: PageProps<"/wrapped/leaderboard/country/[code]">) {
  const raw = (await params).code;
  const found = country(raw);
  if (!found) notFound();
  return <Board language={null} country={found.code} page={parsePage((await searchParams).page)} />;
}
