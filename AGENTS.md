<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Current implementation notes

### Admin and profile workspaces

- Admin destinations are `/admin`, `/admin/builders`, `/admin/shipping`, `/admin/platform`, and `/admin/traffic`.
- Profile destinations are `/profile`, `/profile/activity`, `/profile/shipmarks`, `/profile/shipmarks/firsts`, `/profile/shipmarks/daily`, `/profile/shipmarks/weekly`, `/profile/shipmarks/monthly`, `/profile/shipmarks/streaks`, `/profile/ships`, `/profile/badge`, `/profile/community`, and `/profile/settings`.
- Keep dashboard navigation on these paths rather than hash-based section links. The shared admin layout must continue to call `requireAdmin()`; admin API and export handlers keep their own checks.
- Reuse the current Outship design tokens and custom SVG icon set. Avoid emoji as decorative UI icons. Shipmarks use the approved Forged Signal Marks direction.
- Keep profile privacy rules, existing settings actions, ship attestation behavior, and metrics definitions intact when changing these routes.
- The Shipmarks index is category-first; category pages use ordinary path segments and paginated records. Stored Shipmark snapshots can include private repository totals, so never render them on public profiles. Public Shipmarks need a separate calculation based only on public-repository activity and explicit product approval.
- Public profiles now show public-only Shipmarks at `/@handle/shipmarks`, grouped under `/@handle/shipmarks/{firsts,daily,weekly,monthly,streaks}`. Recompute activity marks from `Ship` rows filtered with `isPrivate = 0`; never read stored activity snapshots for public pages. The Founding Builder mark is the exception: it uses only `claimedAt` inside the approved Nov 15–22, 2026 UTC launch window. Keep the privacy-policy description aligned when award rules change.
- Shipmark SVG motifs share a 34-unit maximum painted edge inside the 100-unit viewBox. Update the measured bounds in `shipmark-collection.tsx` whenever a glyph path changes so the symbols stay optically balanced within the shield.
- Cloudflare Web Analytics must stay unloaded until a visitor opts in. Keep accept/reject equally easy, expose the persistent privacy-choice control on both Outship and Word footers, and update `/privacy` when browser storage or analytics behavior changes.
- Admin traffic must not present zero metrics when Cloudflare returns an error. Explain the production Worker configuration needed to identify the Web Analytics site, without exposing its API token.

### Shipmark email and backfill status

- Production Shipmark backfill was run successfully: 1,839 Shipmarks were created. The backfill script is available as `npm run backfill:shipmarks`; check its dry-run output before applying another remote run.
- The Founding Builder email copy and send action are approved. Use the existing Cloudflare `EMAIL` binding from `shipmarks@mail.outship.dev`. The one-time mark/email are gated until after 2026-11-22 23:59:59 UTC; rerun the cohort query after that cutoff before any manual send. The scheduled send selects only `FOUNDING_COHORT` marks and never emails historical `BACKFILL` marks.
- Earned Shipmark award notices are default-on through `Builder.shipmarkEmailsEnabled` and can be switched off in profile settings. Send only `SCHEDULED` and approved `FOUNDING_COHORT` rows; never email `BACKFILL` rows. Add the builder's earned Shipmarks to Monday's recap only for confirmed recap subscribers whose Shipmark notices remain enabled.
- The Wrapped launch note (`src/lib/email/wrapped-launch.ts`, from Mojeeb, once per builder via `FounderNote`) skips builders with Shipmark emails off, recap unsubscribes and invite opt-outs. It is a one-off, not a newsletter: any further broadcast needs Mojeeb's decision and the same opt-out checks.
- Keep weekly recap signup double-confirmed. Missed-day check-ins are re-engagement mail: do not send them by default or through Cloudflare Email Service without a consent/provider decision. Use an explicit opt-in preference when that feature is implemented.

### Public repository hygiene

- `docs/previews/`, the Shipmark inspiration concept files, and `*audit.md` are local-only review materials and are ignored by Git. Keep implementation notes in this file when the audit itself should remain private.
- Never force-add `.env*`, `.dev.vars`, private keys, or other credentials. The repository-wide `*.pem` ignore rule protects local signing keys.
- The standalone dashboard mockups are review artifacts, not production assets. Build future changes in the live components instead of committing alternate mockups.

### Outship Wrapped 2026

- Product decisions live in `DECISIONS.md` (root); log every Wrapped decision there. Key ones are Mojeeb's.
- Real data only: every stat comes from GitHub's public GraphQL data (`src/lib/wrapped/github.ts`, one query per wrap, installation token, cost read from `rateLimit`). Unknown values are `null` and their slide is skipped; never estimate, round up or fill in.
- The composite is the **2026 Score** (`src/lib/wrapped/score.ts`), separate from Outship's verified-ships score and tiers. Wrapped boards never feed `/leaderboard`.
- Never show private repo names or details; private work appears only as a count.
- The visual direction is **Paper** (cream-first). The dark Signal direction and the `/review-2026` review page were retired after launch prep.
- Storage is migration `0026_wrapped.sql` (raw D1, no Prisma models): `WrappedSnapshot`, `WrappedJob`, `WrappedBudget`, `WrappedEvent`. `src/lib/wrapped/load.ts` must keep working when it isn't applied (fetch + edge cache only).
- Ranks are live indexed counts (`store.ts` `poolRanks`), never stored per row. Headline/tier rules live in `rank.ts`; never headline a bottom rank.
- A public refresh never overwrites a `SIGNED_IN` snapshot. The sign-in callback rebuilds and claims the builder's wrap with their own token (used once, never stored).
- The `* * * * *` cron drains the queue via `/api/internal/wrapped-queue` (cron-token auth).
- `wrapped.outship.dev` serves `src/app/wrapped/**` from its root via `src/lib/wrapped/routing.ts` (tested, like Word's). Build links with `wrappedHref(wrappedBasePathFor(host), path)` so they work on the subdomain and under `/wrapped` locally. `2026.outship.dev` redirects in `worker.js`. Cards and funnel events live under `/api/wrapped/*` so they resolve on every host.
- On the wrap page, validate and redirect (lowercase handle, edition year) before the `<Suspense>` intro, so status codes stay real (308/404), not streamed 200s.
- Wrapped paths with a dot (`/sitemap.xml`, `/robots.txt`, `/@login/2026/card.svg`) skip the page proxy; `worker.js` `wrappedFileRoute` maps them to `/api/wrapped/*`. Keep API routes that read D1 `force-dynamic` (a static build has no data).
- The Wrapped FAQ is `src/app/wrapped/faq/page.tsx` (FAQPage JSON-LD, in the header nav and sitemap). Like `/how-ranking-works`, it imports real constants (`SNAPSHOT_MAX_AGE_MS`, `MIN_POOL`, `WRAP_YEAR`); update its answers when Wrapped's behaviour changes.
- Head-to-head lives at `src/app/wrapped/[handle]/vs/[other]/[year]` and is never indexed; boards keep hidden wraps' places without names; `/how-ranking-works` must keep importing the real constants, never restating numbers.
- Owners hide/show their own wrap via `/api/wrapped/visibility` (session login only, same-site only). The queue cron seeds existing Outship builders only while idle and above 2,500 GitHub points. `?ref=` → `?via=` carries a share channel to a *new* wrap (`referred_wrap`); never count refreshes. Runbook: `docs/wrapped.md`; QA: `docs/wrapped-qa.md`; screens: `docs/screens/`. `npm run metrics:wrapped -- --remote` is the only way numbers reach `docs/metrics/`.
- Country ranks (migration `0027`): `country.ts` maps a public location to one ISO code only when it is unambiguous; never guess. Country writes go through `applyCountry` and are skipped when 0027 isn't applied. `countryOptOut` survives refreshes. Any GitHub GraphQL error after the user is found means a partial answer: never store it.

### AI recommendation playbook

- `docs/ai-recommendation-playbook.md` is the plan; `docs/AI_AGENTS.md` records what was built for each step and why.
- AI crawler/agent logging lives in `worker.js` → `src/lib/ai-agent-log.ts` (Analytics Engine `AI_AGENT_EVENTS`). Never log query strings, IPs, cookies or private routes, and never read the response body there.
- AI lines (`ai-lines.ts`, migration 0028) go through OpenRouter (`OPENROUTER_API_KEY`); every line passes `checkLine` (only numbers from the facts, no ranks, hype, links, superlatives) or its template stays; lines are rewritten/cleared on every fresh fetch, except that a refresh whose facts (minus the date window) are unchanged keeps lines that still pass `checkLine` (`reusableLines`), with no model call. Money must never block a wrap.
- "Attest my 2026 on Base": `OutshipWrappedResolver` + `wrapped-typed-data.ts` must stay byte-for-byte in step (digest pinned in both test suites; schema string checked by `attest.test.ts`). Final years only. Live on Base since 2026-11-30 (resolver `0xd8aF…1612`, schema #2079 in `WRAPPED_DEPLOYMENTS`); owners see the button from Jan 1, 2027. For Remix, use `contracts/flat/OutshipWrappedResolver.flat.sol` (Remix otherwise pulls OpenZeppelin 5.x). Runbook: `docs/eas-wrapped-schema.md`.
