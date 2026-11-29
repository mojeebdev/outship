# Decisions — Outship

Owner: Mojeeb Titilayo (BlindspotLab)
Rule: key design, product, data and payment decisions are made by the founder and logged here.

<!-- newest first -->

## 2026-11-29 — Wrapped visual direction: Paper (cream-first)
- Decision: Outship Wrapped uses **Paper**: Outship's cream `#F5F5F0` page, black type, Base Blue `#0000FF` accents and the Base Blue collectible card. The story, the cards and the preview images are all built in Paper. Signal (dark-first) is not used.
- Decided by: Mojeeb ("Paper (cream). It looks sleek")
- Why: it is Outship's own look, so Wrapped reads as part of Outship, and Base Blue on cream reads at 8:1 contrast, so the accent can carry text as well as fill.
- Rejected: Signal, dark-first (Base Blue on black is only 2.4:1, so blue can only be a field or glow, never text).
- Evidence: `/review-2026` (PR #49), `src/components/wrapped/wrapped.css` (`[data-theme="paper"]`), `src/lib/wrapped/card-image.tsx`.
- Defensible to: users — consistent with outship.dev and readable at WCAG AA.
- Revisit when: after launch, if share-rate data by card style suggests otherwise.

## 2026-11-29 — Wrapped design review lives at /review-2026
- Decision: Stage 3 (design) of Outship Wrapped 2026 is reviewed at `outship.dev/review-2026`, a `noindex` page that renders the key slides (cold open, 2026 Score reveal, final card) in both visual directions, at phone and desktop size, plus the share cards in all three sizes. It loads live public GitHub data for any handle typed into it. Nothing on it is sample or placeholder data.
- Decided by: Mojeeb ("Deploy on /review-2026")
- Why: review the real components with real data before building the full story, instead of static mockups (AGENTS.md: build in live components, not alternate mockups).
- Rejected: a static HTML mockup with invented numbers (breaks the real-data rule); building on `wrapped.outship.dev` straight away (the host and its custom domain are not set up yet).
- Evidence: `src/app/review-2026/`, `src/components/wrapped/`, `src/lib/wrapped/`.
- Defensible to: users — the page only shows what GitHub shows publicly, is not indexed, and stores nothing.
- Revisit when: the Stage 3 design is approved; the page is then removed or redirected to `wrapped.outship.dev`.

## 2026-11-29 — Signing in with GitHub adds depth, never a gate
- Decision: every wrap is built from public GitHub data with no sign-in. A builder who wants the fuller picture (and so a rank that reflects all their real work) can connect GitHub and sign up on Outship. Their own token then adds the private contribution **counts** GitHub holds for them. Private repo names, content or details never appear in a wrap. Both kinds of wrap rank in the same pool, and a signed-in wrap is labelled "includes private contribution counts".
- Decided by: Mojeeb
- Why: 100% real data, and an honest route up the rank for people whose work is mostly private.
- Rejected: estimating private work (fabrication); requiring sign-in (violates the zero-gates rule).
- Evidence: owner instruction, 2026-11-29.
- Defensible to: users / media — every number is GitHub's own; signing in only adds counts GitHub already holds for that person, at their request.
- Revisit when: Stage 4 (data core) wires the signed-in fetch.

## 2026-11-29 — Wrapped's score is the "2026 Score", separate from Outship's score
- Decision: the Wrapped composite (0–1000) is called the **2026 Score**, not "Outship Score". Its rarity tiers get their own names, so they never collide with Outship's existing deckhand → admiral tiers.
- Decided by: Mojeeb (accepted the audit recommendation)
- Why: Outship's score is unbounded points from webhook-verified ships only (`src/lib/score.ts`). Reusing the name for a contribution composite would contradict the leaderboard, FAQ and emails.
- Rejected: "Outship Score" (name collision); replacing Outship's score (breaks existing ranks and attestations).
- Evidence: `src/lib/score.ts`, `src/lib/tiers.ts`, `src/lib/history.ts` header.
- Defensible to: users — two different scores, two different names, each formula published.
- Revisit when: tier names are chosen (decision §12.2).

## 2026-11-29 — Wrapped boards stay separate from Outship's main leaderboard
- Decision: Wrapped ranks live on Wrapped's own boards. Every row links to the builder's Outship profile, with an "Install the App to rank on Outship" path. GitHub history is never merged into Outship's leaderboard score.
- Decided by: Mojeeb (accepted the audit recommendation)
- Why: Outship's rule is that history is context, never score. Only ships verified by webhooks rank.
- Rejected: feeding Wrapped scores into `/leaderboard` (mixes unverified history into verified ranks).
- Evidence: `src/lib/history.ts` ("nothing in this file is ever read by scoring"), `src/lib/leaderboard.ts`.
- Defensible to: users — Outship's rank stays "verified shipping only"; Wrapped is the yearly recap that leads there.
- Revisit when: Wrapped launches and referral data shows how many wraps become installs.

## 2026-11-29 — Named Wrapped entries: unclaimed label, noindex until claimed, quick removal
- Decision: every generated wrap counts anonymously toward percentiles. Named board entries and public wrap pages show **unclaimed** until the person signs in. Unclaimed wraps are `noindex`. Anyone can sign in to hide themselves straight away, and a no-sign-in removal request is offered for people without an account.
- Decided by: Mojeeb (accepted the audit recommendation, option a)
- Why: anyone can type anyone's handle, which is a far wider reach than today's unclaimed profiles (people who shipped in a repo with the App installed).
- Rejected: (b) off the boards until claimed (thin boards at launch); (c) anonymous only (loses the named-rank sharing that drives the product).
- Evidence: `src/lib/builders.ts` (`RANKED_BUILDER`, `hidden`), audit 2026-11-29.
- Defensible to: regulators (Nigeria Data Protection Act) — only data the person already made public on GitHub is shown, it isn't indexed until they claim it, and removal is quick and available without an account. The privacy policy must describe this before launch.
- Revisit when: before launch, with the `/privacy` update.

## 2026-11-29 — Existing Outship builders join the pool through a real 2026 fetch
- Decision: existing Outship profiles enter the Wrapped pool only with a real calendar-year 2026 fetch (a cron spending the App installation's GraphQL budget), never from their stored rolling-365-day history.
- Decided by: Mojeeb (accepted the audit recommendation)
- Why: the stored `ContributionDay` rows have no releases or merged-PR data, so scores from them wouldn't be comparable.
- Rejected: scoring from stored history (partial data in a shared pool).
- Evidence: `src/lib/history.ts`, `prisma/schema.prisma` (`ContributionDay`).
- Defensible to: users — everyone in the pool is measured the same way.
- Revisit when: Stage 4.

## 2026-11-29 — v1 launch scope
- Decision: v1 ships the story, the 2026 Score, the global rank and tiers, language ranks, share cards, head-to-head and boards. Country boards, AI-written lines and the README PR follow after launch. Onchain attestation is Phase 2.
- Decided by: Mojeeb (accepted the audit recommendation)
- Why: the early-December target leaves about a week for build, QA and deploy.
- Rejected: everything in v1 (QA would be rushed and we'd risk shipping wrong numbers).
- Evidence: audit 2026-11-29.
- Defensible to: users — fewer features at launch, none of them guessed at.
- Revisit when: v1 is live and stable.

## 2026-11-29 — GitHub data for Wrapped: one App installation, measured cost
- Decision: public Wrapped queries use one `outshipdev` App installation token, server-side. It's chosen with `WRAPPED_GITHUB_INSTALLATION_ID`, or else the live installation on the BlindspotLab-Limited account or an admin's account. There's no token rotation. Every query asks GitHub for its own point cost (`rateLimit { cost remaining }`), and that cost is logged.
- Decided by: agent (implementation only)
- Why: GitHub's terms forbid rotating tokens to evade limits. A measured cost, not an estimate, sizes the queue.
- Rejected: personal access tokens; scraping github.com.
- Evidence: `src/lib/wrapped/github.ts`.
- Defensible to: GitHub / users — one App, its own published limits, no private data requested.
- Revisit when: real cost per wrap is known from production logs.

## 2026-11-29 — 2026 Score formula (proposed weights, fixed scales)
- Decision: 2026 Score = round(1000 × Σ weight × component). Each component is 0–1, and volume-type components are log-scaled against a **fixed** ceiling, so a score never changes just because other people wrapped. Weights: Shipping 35%, Consistency 25%, Longest streak 10%, Volume 15%, Collaboration 15%. Ceilings:
  - Shipping: 150 units (releases + PRs merged in 2026 + new non-fork repos with ≥7 commit contributions).
  - Consistency: active days ÷ elapsed days, linear.
  - Streak: 100 days.
  - Volume: 5,000 contributions, each day capped at 50.
  - Collaboration: 300 (reviews + issues opened + PRs merged in repos the builder doesn't own).
- Decided by: Mojeeb (weights as proposed in the spec; fixed ceilings recommended by agent)
- Why: pool-normalised scores drift and would make "as of" snapshots disagree with live scores. Fixed log ceilings give diminishing returns and determinism.
- Rejected: normalising against the pool (unstable); raw sums (volume wins).
- Evidence: `src/lib/wrapped/score.ts` and its tests.
- Defensible to: users / media — the formula is published on "How ranking works", and the same data always gives the same score.
- Revisit when: the first 500 real wraps show the distribution (ceilings might be too low or too high).
- Note: the spec's "new repos with ≥7 active days" can't be measured per repo (GitHub's calendar is account-wide). "≥7 commit contributions in 2026" is the measurable stand-in.

## 2026-11-29 — Night Owl persona dropped
- Decision: no time-of-day persona.
- Decided by: agent, pending Mojeeb's confirmation in §12.5
- Why: the contribution calendar has no hours, and GitHub's API returns commit times normalised to UTC, so a builder's local hour can't be known reliably. The spec says to drop it in that case.
- Rejected: guessing timezone from location (forbidden by the spec).
- Evidence: GitHub GraphQL `ContributionCalendarDay` has only `date`.
- Defensible to: users — no persona built on a guess.
- Revisit when: GitHub exposes contribution times with a timezone.
