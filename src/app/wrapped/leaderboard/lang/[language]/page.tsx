import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Board, boardPath, parsePage } from "@/components/wrapped/board";

export const dynamic = "force-dynamic";

function language(raw: string): string | null {
  try {
    const value = decodeURIComponent(raw).trim();
    return value && value.length <= 60 && !/[<>]/.test(value) ? value : null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params, searchParams }: PageProps<"/wrapped/leaderboard/lang/[language]">): Promise<Metadata> {
  const name = language((await params).language);
  if (!name) return { robots: { index: false } };
  const page = parsePage((await searchParams).page);
  return {
    title: `Leaderboard: ${name} builders${page > 1 ? `, page ${page}` : ""}`,
    description: `Outship Wrapped 2026: ${name} builders by 2026 Score, live.`,
    alternates: { canonical: boardPath(name, page) },
  };
}

export default async function LanguageBoard({ params, searchParams }: PageProps<"/wrapped/leaderboard/lang/[language]">) {
  const name = language((await params).language);
  if (!name) notFound();
  return <Board language={name} page={parsePage((await searchParams).page)} />;
}
