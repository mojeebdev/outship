import type { Metadata } from "next";

import { Board, boardPath, parsePage } from "@/components/wrapped/board";

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }: PageProps<"/wrapped/leaderboard">): Promise<Metadata> {
  const page = parsePage((await searchParams).page);
  return {
    title: `Leaderboard: all builders${page > 1 ? `, page ${page}` : ""}`,
    description: "Outship Wrapped 2026: every ranked builder by 2026 Score, live.",
    alternates: { canonical: boardPath(null, page) },
  };
}

export default async function Leaderboard({ searchParams }: PageProps<"/wrapped/leaderboard">) {
  return <Board language={null} page={parsePage((await searchParams).page)} />;
}
