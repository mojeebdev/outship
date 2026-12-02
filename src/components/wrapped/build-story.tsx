// The Wrapped story, in order (spec §5). Slides with nothing true to say are
// left out rather than filled in. Seconds per slide drive auto-advance;
// null means the slide waits for the builder (the challenge form, the card).

import type { AiLines } from "@/lib/wrapped/ai-lines";
import type { Depth } from "@/lib/wrapped/depth";
import type { WrapStats } from "@/lib/wrapped/metrics";
import { personaFor } from "@/lib/wrapped/persona";
import type { RankView } from "@/lib/wrapped/rank";
import { scoreYear } from "@/lib/wrapped/score";
import { ColdOpenSlide, ConsistencySlide, FinalCardSlide, ScoreRevealSlide, hasConsistency } from "./slides";
import {
  ChallengeSlide,
  CommunitySlide,
  LanguagesSlide,
  NumbersSlide,
  PersonaSlide,
  ProjectsSlide,
  ShippedSlide,
  hasLanguages,
  hasNumbers,
  hasProjects,
  hasShipped,
  TimeCapsuleSlide,
  BuilderTwinSlide,
  EvolutionSlide,
} from "./story-slides";
import type { StorySlide } from "./story-player";

export function buildStorySlides({
  stats,
  rank,
  depth,
  challengeAction,
  downloadHref,
  share = null,
  canHide = false,
  ownerCountry = null,
  ownerAttest = null,
  ai = null,
  communityOpenCount = 0,
  hasOpenedBefore = false,
  previousYear = null,
  builderTwin = null,
}: {
  stats: WrapStats;
  rank: RankView | null;
  depth: Depth;
  challengeAction: string;
  downloadHref: string;
  share?: { url: string; text: string; title: string; tier: string; readme?: string } | null;
  canHide?: boolean;
  ownerCountry?: { country: string | null; optedOut: boolean } | null;
  ownerAttest?: { final: boolean; attestedUid: string | null; opensAt: string } | null;
  /** Checked AI-written lines; each falls back to its template when missing. */
  ai?: AiLines | null;
  /** Unique builders who have opened their own Wrapped this year, including this builder. */
  communityOpenCount?: number;
  /** True when this builder's Wrapped was opened before the current request. */
  hasOpenedBefore?: boolean;
  previousYear?: WrapStats | null;
  builderTwin?: { login: string; displayLogin: string; avatarUrl: string; sharedOn: "persona" | "language" | "both" } | null;
}): StorySlide[] {
  const breakdown = scoreYear(stats);
  const persona = personaFor(stats);
  const slides: (StorySlide | null)[] = [
    { id: "open", label: "Cold open", seconds: 6, node: <ColdOpenSlide stats={stats} aiOpening={ai?.opening ?? null} /> },
    { id: "community", label: "The builder community", seconds: 6, node: <CommunitySlide stats={stats} communityOpenCount={communityOpenCount} hasOpenedBefore={hasOpenedBefore} /> },
    hasNumbers(stats) ? { id: "numbers", label: "Your year in numbers", seconds: 7, node: <NumbersSlide stats={stats} /> } : null,
    hasConsistency(stats) ? { id: "consistency", label: "Consistency", seconds: 8, node: <ConsistencySlide stats={stats} /> } : null,
    hasShipped(stats) ? { id: "shipped", label: "What you shipped", seconds: 7, node: <ShippedSlide stats={stats} /> } : null,
    hasLanguages(stats) ? { id: "languages", label: "Your tech fingerprint", seconds: 7, node: <LanguagesSlide stats={stats} rank={rank} /> } : null,
    hasProjects(stats) ? { id: "projects", label: "Your biggest projects", seconds: 8, node: <ProjectsSlide stats={stats} aiLines={ai?.projects ?? null} /> } : null,
    persona ? { id: "persona", label: "Your developer DNA", seconds: 7, node: <PersonaSlide stats={stats} persona={persona} aiLine={ai?.persona ?? null} /> } : null,
    builderTwin ? { id: "builder-twin", label: "Your builder twin", seconds: 8, node: <BuilderTwinSlide stats={stats} twin={builderTwin} shareUrl={share?.url ?? null} /> } : null,
    previousYear ? { id: "time-capsule", label: "A year before this one", seconds: 9, node: <TimeCapsuleSlide stats={previousYear} /> } : null,
    previousYear && previousYear.year === stats.year - 1 ? { id: "evolution", label: "Your builder evolution", seconds: 9, node: <EvolutionSlide stats={stats} previousYear={previousYear} /> } : null,
    { id: "score", label: "Your 2026 Score and rank", seconds: 12, node: <ScoreRevealSlide stats={stats} breakdown={breakdown} rank={rank} depth={depth} /> },
    { id: "challenge", label: "Outship someone", seconds: null, node: <ChallengeSlide stats={stats} action={challengeAction} /> },
    {
      id: "card",
      label: "Your Wrapped card",
      seconds: null,
      node: <FinalCardSlide stats={stats} breakdown={breakdown} persona={persona} rank={rank} depth={depth} downloadHref={downloadHref} share={share} challengeAction={share ? challengeAction : null} canHide={canHide} ownerCountry={ownerCountry} ownerAttest={ownerAttest} />,
    },
  ];
  return slides.filter((slide): slide is StorySlide => slide !== null);
}
