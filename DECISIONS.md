# Decisions — Outship

Owner: Mojeeb Titilayo (BlindspotLab)
Rule: key design, product, data and payment decisions are made by the founder and logged here.

<!-- newest first -->

## 2026-11-30 · Wrapped: sign-in is offered to skip the line, not for "deeper results"

- Decision:
  - The "Most of your work is private? For deeper results, connect GitHub" prompt is removed from the landing page and wrap pages.
  - Sign-in is offered where it really helps: in the queue, "Is this your GitHub? Skip the line". A signed-in rebuild uses the builder's own GitHub access, right away.
  - Slide notes now say "Based on GitHub data", which is true for both public and signed-in wraps.
  - The signed-in note explains what was added: private contributions count in the totals, as numbers only.
- Decided by: Mojeeb (2026-11-30). He connected GitHub and saw no difference, so asked for this.
- Why: depth only adds private contribution counts, and those are often already public (GitHub's "show private contributions" setting). "Deeper results" oversold it. Skipping the queue is a real benefit.
- Revisit when: a signed-in wrap adds something visible beyond the counts.
- Revised the same day (Mojeeb, "Yes, add it back"):
  - **Correction:** private contributions do feed the daily calendar, which drives consistency, streak and volume (half the score).
  - **What returns:** the invitation is back on wrap pages, for visitors who aren't signed in, and only when the wrap shows 0 private contributions (what a profile hiding them looks like). It reads: "Is this you, and do you work in private repos? Sign in with GitHub and your private activity counts toward your streak and score. Numbers only, never repo names."
  - **Not shown:** where GitHub already shows private contributions publicly, it doesn't appear, because signing in would change nothing. It isn't on the landing page.

## 2026-11-30 · Wrapped launch note to every builder

- Decision: one personal email from Mojeeb (`mojeeb@mail.outship.dev`), in his words, goes to every builder with a profile.
  - **Content:** it thanks them and links their own 2026 Wrapped. It asks them to share it on X, tagging @outshipdev with the wrap link.
  - **Delivery:** sent once per builder (`FounderNote` row), a batch of 25 a minute from the Wrapped queue cron.
  - **Pausing:** `WRAPPED_LAUNCH_EMAIL=off` pauses it.
- Decided by: Mojeeb ("send this to all the builders that has their profile … send it asap", 2026-11-30)
- Guardrails: the note skips anyone who already said no to outship email:
  - Shipmark award emails turned off;
  - unsubscribed from the recap;
  - opted out through an invite link.
  The privacy policy and settings now say that the occasional founder launch note is an account message, and that turning off Shipmark emails stops it.
- Why: these builders came early, and Wrapped is the launch to thank them with.
- Revisit when: before any further broadcast. This is a one-off; a regular newsletter would need an explicit opt-in.

## 2026-11-30 — "Attest my 2026 on Base": final years only, one per login
- Decision:
  - A signed-in owner can put their **final** year on Base from January 1, 2027 (option b).
  - **Who pays:** the owner's wallet sends the attestation and pays the gas. Outship's existing attester key only signs the year's stored final numbers: login, year, 2026 Score, tier, contributions, active days, longest streak, releases, merged pull requests and as-of time.
  - **What `OutshipWrappedResolver` refuses:**
    - anything Outship didn't sign;
    - any year that hasn't ended, or numbers fetched before it ended;
    - a second attestation for the same login and year;
    - expiring attestations;
    - attestations where the recipient isn't the attester.
  - Non-revocable and permanent.
  - **Visibility:** nothing about it appears until Mojeeb deploys the resolver and registers the schema (two transactions from his funded wallet). Until the year is final, owners see only when it opens.
- Decided by: Mojeeb ("I'll go with your recommendation", 2026-11-30)
- Why: an attestation is permanent, so it should carry numbers that can't change any more.
- Rejected: (a) attesting a dated snapshot at any time (several permanent receipts with different numbers for the same year).
- Evidence:
  - `contracts/src/OutshipWrappedResolver.sol` and its Foundry tests, compiled with solc 0.8.27 here. Foundry couldn't be installed in this sandbox, so `npm run test:contracts` must be run before deploying.
  - The EIP-712 digest is pinned in both the node and Foundry tests, and the contract's encoding was cross-checked against viem.
  - `src/lib/wrapped/attest.ts`, `/api/wrapped/attest/*`, migration 0029, `docs/eas-wrapped-schema.md`.
- Defensible to: users / regulators — the builder chooses to publish, pays for it themselves, and the record says exactly what Outship verified. The privacy policy already says onchain records are public and permanent.
- Revisit when: before deploying (run the Foundry tests), and for a 2027 edition.
- Deployed (2026-11-30, Mojeeb, via Remix from `contracts/flat/OutshipWrappedResolver.flat.sol`):
  - **Resolver:** `0xd8aF1fD943FA7E11887187f8d3A937848B711612`.
  - **Schema:** #2079, UID `0x87cd…fc14`, non-revocable.
  - **Keys:** the same signer as ships (`0xa1c0…CfDD`, the Worker's `OUTSHIP_ATTESTER_PRIVATE_KEY`; Mojeeb's decision, since the PC copy of the key was lost in a hardware failure, not leaked) and the same owner (`0xaF28…2004`).
  - **Checked onchain:**
    - signer, owner and `yearEnd(2026)` are correct;
    - `wrapDigest` equals the server's viem digest on chain 8453;
    - the registry entry points at this resolver and is non-revocable.
  - **Registered schema text:** it has two stray spaces (`year ,`, `deadline ,`). It parses to the same 12 fields. That's harmless, because the app matches by UID and encodes with fixed params, so it was kept rather than re-registered.
  - **Not done:** the Foundry suite was not run before the deploy.

## 2026-11-30 — AI-written lines on, through OpenRouter, with Claude Haiku 5.5
- Decision:
  - **What's written:** the opening line, one persona line and one line per top project are written by `anthropic/claude-haiku-5.5` on OpenRouter.
  - **Live price on 2026-11-30:** $0.10 per million input tokens and $0.50 per million output tokens, about $0.00014 a wrap, so the current $6.80 credit covers roughly 50,000 wraps.
  - **What the model sees:** verified public facts only. Never private counts.
  - **What's thrown away:** any line with a number not in those facts, a rank or percentile claim, a spelled-out number, a link, an emoji, hype or a superlative about the person. That line falls back to its template.
  - **Caching:** lines are stored with the wrap (migration 0028) and rewritten or cleared on every new GitHub fetch, so they never outlive their numbers.
  - **Spending guards:** a daily cap (default 2,000 calls, about $0.30), plus a 402 (out of credit), any error or a 2.5 s wait all fall back to the templates. Money can't stop a wrap.
  - **Disclosure:** slides with an AI line say so.
  - **Tone:** second person, plain, confident, no hype, at most 140 characters.
  - **Credit:** prompt engineering by Mojeeb Titilayo (BlindspotLab).
- Decided by: Mojeeb (2026-11-30: "go with your recommendation… we're going to use open router… which model won't break me"). Model choice and guards are agent recommendations he accepted.
- Why: lines that read like a person wrote them make the story worth sharing, without any number that isn't real.
- Rejected:
  - Anthropic's API directly (Mojeeb chose OpenRouter).
  - mistral-nemo, about 6× cheaper but noticeably weaker writing.
  - Free models (rate limits too low for a launch spike).
- Evidence: `src/lib/wrapped/ai-lines.ts` and its tests (including a prompt injection planted in a repo description); OpenRouter `/api/v1/models` pricing read on 2026-11-30.
- Defensible to: users / regulators — AI writes only from facts it was given, every line is checked, AI lines are labelled, and the privacy policy names OpenRouter.
- Revisit when: real cost per call from the logs differs from the estimate, or credit runs low.

## 2026-11-30 — Country boards on at launch; partial GitHub answers are never saved
- Decision:
  - **Country ranks and boards** are live at `/leaderboard/country/{code}`.
  - **Where the country comes from:** the public GitHub location, only when it clearly names one country. That means a country name or common alias, a flag emoji, or a big city on a short list that belongs to one country.
  - **What gives no country:** two-letter codes ("CA", "IN"), names shared with other places ("Georgia", "Jersey"), conflicting clues and anything vague. No guessing.
  - **Pool size:** a country pool shows a percentile from 50 wraps and a "so far" position below that.
  - **Owner control:** a signed-in owner can remove their country, and a refresh never brings it back.
  - **Share text** carries no flag emoji, in line with the house rule against emoji in the UI.
  - **Partial GitHub answers:** any GitHub error after the user is found (a throttled search, a timed-out field) means the answer is partial. It goes to the queue if throttled and is otherwise unavailable. It's never saved, because it would quietly lower someone's score.
- Decided by: Mojeeb ("I'll go with your recommendation", 2026-11-30). The city list and matching rules are the agent's.
- Why: country pride drives sharing, but a wrong country is worse than none, and every score must be complete.
- Rejected: geocoding services (a new provider, and they still guess); counting a partial answer as complete.
- Evidence: `src/lib/wrapped/country.ts`, `countries-data.ts`, migration `0027_wrapped_country.sql`, `store.ts` (`applyCountry`, `setCountryOptOut`, `boardCountries`), `github.ts`, and their tests. The GitHub rate-limit docs were read on 2026-11-30.
- Defensible to: users / regulators (Nigeria Data Protection Act) — the country comes only from what the person put on their public profile, it's shown only when unambiguous, it can be removed in one click, and the privacy policy says so.
- Revisit when: country pools pass 50 wraps, or people report a wrong country.

## 2026-11-30 — The /review-2026 design review page is retired
- Decision: `outship.dev/review-2026` and its card and story routes are removed, along with the dark Signal styles that existed only to compare against Paper there. Sign-in no longer returns to `/review-2026`.
- Decided by: Mojeeb ("Retired the review page")
- Why: the design was approved and Wrapped is live on wrapped.outship.dev; a second, older entry point is no longer needed.
- Rejected: keeping it as a noindexed internal tool (it duplicated the public pages).
- Evidence: this change; the public pages under `src/app/wrapped/**`.
- Defensible to: users — one public home for Wrapped, nothing left behind.
- Revisit when: a 2027 edition needs a design review (build it on a preview deployment).

## 2026-11-30 — Stage 7: QA, hiding your own wrap, Outship builders in the pool, referral attribution
- Decision:
  - **Hide your own wrap.** A signed-in owner can hide or show their wrap from the card slide (`POST /api/wrapped/visibility`: session login only, same-site only). A hidden wrap disappears from its page, cards and boards by name, and keeps its place on boards anonymously. Deletion stays on request via support, because a deleted wrap would just be rebuilt from public data on the next visit.
  - **Existing Outship builders join the pool.** When nobody is waiting and more than 2,500 GitHub points are left, the queue cron adds up to 10 visible Outship builders a minute who have no wrap yet. Each is queued once only. Builders who signed in to Outship count as claimed, because it's the same GitHub account.
  - **Referral attribution.** A shared link's `?ref=<channel>` follows the visitor through "Wrap your own" and the form (`?via=`). A wrap that didn't exist before counts once as `referred_wrap` for that channel. That makes the viral coefficient (new wraps per share) a real count. Daily totals only.
  - **Head-to-head lower bounds.** A release count that's only a lower bound ("20+") wins a category only when it's already ahead. Otherwise no winner is shown.
  - **Launch-week metrics.** `npm run metrics:wrapped -- --remote` writes `docs/metrics/wrapped-YYYY-MM-DD.md` from production D1. Local runs only print, so test data can't land there.
- Decided by: Mojeeb ("finalize the remaining in one go"; spec §3.4, §10, §11). Thresholds are the agent's.
- Why: these close the remaining gaps between the spec and the code before launch.
- Rejected: self-serve delete (it would be undone on the next visit); estimating the viral coefficient from visits (that would be a guess).
- Evidence: `docs/wrapped-qa.md`, `docs/screens/`, `store.ts` (`setHidden`, `enqueueOutshipBuilders`, `claimOutshipBuilders`), `versus.ts`, `metrics-report.ts` and their tests.
- Defensible to: users / regulators — owners control visibility, nothing is published by name once hidden, and every metric is a count.
- Revisit when: Cloudflare's bot-detection setting is decided (it holds Lighthouse performance at 88; see `docs/wrapped-qa.md`).

## 2026-11-30 — Head-to-head, leaderboards, How ranking works, README card, sitemap
- Decision:
  - **Head-to-head** at `/@a/vs/@b/2026`. Two real wraps side by side with a winner per category: contributions, active days, longest streak, releases, PRs merged and new public repos. A category either side can't measure is left out. The overall winner is the higher 2026 Score.
    - Sharing uses the spec's copy when @a won ("@b I outshipped you in 2026. Receipts: …"), "@b outshipped me in 2026. Rematch in 2027." when @b won, and a neutral line for a tie.
    - The page is not indexed, because either builder may be unclaimed.
    - "Challenge a friend" on the card and slide 9 both go straight to it.
  - **Leaderboards** at `/leaderboard` and `/leaderboard/lang/{language}`, 50 per page.
    - Live places, with equal scores sharing a place.
    - Every row links to its wrap and unclaimed wraps are labelled. Hidden wraps keep their place but show without a name or link.
    - The pages are indexable and carry `ItemList` structured data.
  - **How ranking works** at `/how-ranking-works`. It's generated from the exact constants the code ranks with, so it can't drift from them.
  - **README card** at `/@handle/2026/card.svg`. It's a static SVG with every value escaped and a strict CSP. "Copy README card" in the share menu gives the Markdown.
  - **Sitemap** at `/sitemap.xml`. It lists the landing page, How ranking works, the overall board, language boards with 5+ wraps, and only the wraps that may be indexed (claimed, eligible, visible, not empty). There's also a `robots.txt`.
- Decided by: Mojeeb (spec §4.3, §4.5, §7.2, §9; "continue from where you stop"). Thresholds and page sizes are the agent's.
- Why: the "I'll outship you" loop, boards as on-ramps, and a public formula.
- Rejected: indexing head-to-heads or unclaimed wraps (privacy decision); removing hidden rows from boards (it would renumber everyone and make places wrong).
- Evidence: `src/lib/wrapped/versus.ts`, `store.ts` (`boardPage`, `boardLanguages`, `indexableWraps`), `readme-card.ts` and their tests; `src/app/wrapped/**`; `src/app/api/wrapped/**`; `worker.js` (`wrappedFileRoute`).
- Defensible to: users — every board place and every head-to-head number is real and live.
- Revisit when: the boards pass a few thousand wraps (precomputed pages may then be needed).

## 2026-11-30 — wrapped.outship.dev goes live: routing, landing, public wraps, sharing
- Decision:
  - **Routing.** `wrapped.outship.dev` serves the `/wrapped` pages from its root, the same way Word works (`src/lib/wrapped/routing.ts`). On outship.dev, `/wrapped/*` permanently redirects to the subdomain, and `2026.outship.dev` 301-redirects to `wrapped.outship.dev/2026`.
  - **Public URLs.** The landing page is at `/` and `/2026` (canonical `/2026`). Each wrap lives at `/@handle/2026` (lowercase). `/@handle` sends to the latest edition with a 302. The landing form posts to `/go`.
  - **Landing.** One input, one button, and a real count of stored wraps, shown only when the count is above zero.
  - **Public wrap page.** It plays the full story behind an intro animation that runs while GitHub answers. Its link preview shows the real rank headline. It's indexed only when claimed, eligible, not hidden and not empty; every other wrap is `noindex`.
  - **Share.** The phone's native share sheet, or X / LinkedIn / WhatsApp / Telegram / copy link. Every link carries `?ref=<channel>`.
  - **Share copy.** Follows the spec's examples, using only the true headline rank and real numbers. Without a headline rank it reads "My 2026 on @outshipdev." No country variant, because country boards are post-launch.
  - **Funnel counts.** Daily totals only: landing, generate, rank reached, story completed, share by channel, referred visit.
- Decided by: Mojeeb (spec §7, §9, §10; added both subdomains 2026-11-29). Share copy follows the spec's own examples; implementation details are the agent's.
- Why: Wrapped needs its own home and links that sell themselves.
- Rejected: serving Wrapped from outship.dev paths (duplicate content, and the spec asks for a dedicated host).
- Evidence: `src/proxy.ts`, `src/lib/wrapped/routing.ts` and its tests, `src/app/wrapped/**`, `src/app/api/wrapped/**`, `worker.js`.
- Defensible to: users / regulators — unclaimed wraps aren't indexed, share counts carry nothing about who, and every claim in a share is true.
- Revisit when: head-to-head and leaderboards land (Stage 6, part 2).

## 2026-11-29 — Depth: signed in gets depth, signed out gets "connect GitHub"
- Decision:
  - **Signed in and viewing your own wrap:** you see the deeper version, built with your own GitHub token, labelled "Includes your private contribution counts. Counts only, never repo names."
  - **Not signed in:** the score slide and the card show "Most of your work is private? For deeper results, connect GitHub".
  - **After sign-in from a Wrapped page:** the builder returns to that same wrap, and the deeper rebuild finishes before the redirect, so it's what they see.
  - **Your own wrap still built from public data** (it was made before you connected): "Refresh with GitHub".
  - **Someone else's deepened wrap:** labelled that it includes private counts its owner added.
- Decided by: Mojeeb (2026-11-29: "If they are logged in to outship, it should do depth for them and if they are not it should show the for depth results, connect GitHub")
- Why: real data only, with a clear, honest path to a fuller rank.
- Rejected: storing GitHub tokens for silent refreshes (tokens are used once and dropped).
- Evidence: `src/lib/wrapped/depth.ts` and `__tests__/depth.test.ts`; login and callback routes; `DepthLine` in `slides.tsx`.
- Defensible to: users / regulators — depth only ever comes from the person's own sign-in, and private work is shown as counts, never names. Sign-in only returns to same-site Wrapped paths (no open redirect).
- Revisit when: Wrapped moves to wrapped.outship.dev; the allowed return paths move with it.

## 2026-11-29 — The full story (Stage 5)
- Decision: ten slides in Paper, in the spec's order: cold open, numbers, consistency, shipped, languages, projects, persona, score and rank, challenge, card. Any slide without real data is skipped.
  - Auto-advance runs 6–12 s per slide; the challenge and the card wait for the user.
  - Tap the right 70% of the screen, swipe left or press → to go forward. Tap the left 30%, swipe right or press ← to go back.
  - Space or the button pauses. Skip to card, Back, Next and Close are always shown, each at least 44 px.
  - With reduced motion, nothing advances on its own, and progress is shown statically.
  - Project lines use each repository's own description, so no AI is involved (AI lines stay off in v1).
  - The challenge slide opens the friend's wrap until head-to-head ships in Stage 6.
- Decided by: Mojeeb (spec §5 and §6, "Now, let's go"); implementation details by agent.
- Evidence: `src/components/wrapped/story-player.tsx`, `story-slides.tsx`, `build-story.tsx`, `/review-2026/story`.
- Defensible to: users — every slide states its data window, and nothing advances against a reduced-motion preference.
- Revisit when: Stage 6 head-to-head replaces the challenge target.

## 2026-11-29 — Privacy policy: Outship Wrapped section
- Decision: `/privacy` now describes Wrapped:
  - which public GitHub data is read;
  - that private work appears only as the count GitHub shows;
  - what is stored per username and year, and the daily refresh that stops after the year ends;
  - live ranks, the unclaimed label, the one-time use of the sign-in token, IP-based rate limiting, aggregate-only funnel counts, and hide or delete on request without an account.
- Decided by: Mojeeb ("/privacy approved")
- Why: the policy must match actual data handling before wraps are stored.
- Evidence: `src/app/privacy/page.tsx` (updated November 29, 2026).
- Defensible to: regulators (Nigeria Data Protection Act) — public data only, published purpose, and removal on request.
- Revisit when: Stage 6 adds public wrap pages, sign-in hiding and the head-to-head.

## 2026-11-29 — Wrapped tiers: Legendary, Epic, Rare, Rising
- Decision: tiers come from the overall percentile: **Legendary** top 1%, **Epic** top 5%, **Rare** top 20%, **Rising** everyone else. Tiers appear once the overall pool has 500 eligible wraps.
- Decided by: Mojeeb (go-ahead on the proposal, 2026-11-29: "Continue cooking")
- Why: rarity names read as collectible, so every tier is worth posting. They don't collide with Outship's deckhand → admiral tiers.
- Rejected: Outship's existing tier names (they measure verified ships, not a year on GitHub).
- Evidence: `src/lib/wrapped/rank.ts` (`WRAPPED_TIERS`), tests in `src/lib/wrapped/__tests__/ranking.test.ts`.
- Defensible to: users — the thresholds are published, and a tier is a reading of the true percentile, nothing more.
- Revisit when: the pool passes 5,000 wraps and the share rate per tier is known.

## 2026-11-29 — Honest rank headlines and minimum pool sizes
- Decision:
  - A percentile is shown only when its pool has at least 500 eligible wraps overall, or 50 for a language. Below that, position only, with "so far" ("#12 of 37 builders on Outship so far").
  - The headline is the best true rank (overall or top language).
  - A percentile is headlined only inside the top 20%, and a small-pool position only inside the top half.
  - Everyone else is **Rising**, and the slide leads with their personal bests (longest streak, best month). Nobody is shown a "bottom X%".
  - Copy always says "on Outship", never "of all GitHub developers".
  - Equal scores share a position.
  - The countdown shows only the steps the builder actually passed (Top 50% → 20% → 10% → 5%).
- Decided by: Mojeeb (spec §4.4), with the 20% and top-half cut-offs proposed by agent and given the go-ahead.
- Why: everyone gets something true worth posting.
- Rejected: always showing the percentile (bottom ranks get screenshotted for the wrong reasons).
- Evidence: `src/lib/wrapped/rank.ts`, `src/lib/wrapped/copy.ts` (`rankSummary`), ranking tests.
- Defensible to: users / media — every rank shown is exactly true; the only choice made is which true rank to lead with.
- Revisit when: language pools pass 50.

## 2026-11-29 — Live ranks instead of a 15-minute recompute
- Decision: rank is computed live as 1 + the number of eligible wraps scoring higher. It's read from indexed D1 counts on each page view, not stored per row or recomputed by a 15-minute cron.
- Decided by: agent (implementation), consistent with Mojeeb's earlier preference for counts that update immediately.
- Why: it's always current, there are no per-row rank writes (D1 write load stays flat under a spike), and the indexes keep reads cheap.
- Rejected: recomputing every 15 minutes (stale, and a write per wrap per run).
- Evidence: `src/lib/wrapped/store.ts` (`poolRanks`), migration 0026 indexes.
- Defensible to: users — the rank you see is the rank right now.
- Revisit when: D1 read latency on rank queries passes 50 ms at p95.

## 2026-11-29 — Anti-gaming: the automated-commit pattern
- Decision: a wrap is held out of the rankings ("unranked: under review"), but still generated and shown, when **all** of the following hold:
  - it has at least 30 active days;
  - it was active on at least 90% of days;
  - at least 80% of active days had the same contribution count;
  - at least 90% of public commit contributions went to one repo.

  Forks never count. Bots and organisations are refused. Daily contributions above 50 don't score.
- Decided by: Mojeeb (spec §4.4), with thresholds proposed by agent.
- Why: it catches scripted daily commits without touching genuinely consistent builders.
- Rejected: silent score penalties (opaque and unfair).
- Evidence: `src/lib/wrapped/eligibility.ts`, ranking tests (the flagged, varied-count and spread-across-repos cases).
- Defensible to: users — the rule is published, the wrap is never hidden, and a flag is reviewable.
- Revisit when: the first flagged wraps are reviewed by hand.

## 2026-11-29 — The waiting line and "skip the line" wording
- Decision: when GitHub's hourly budget for the App falls below 500 points, new public wraps join a queue with a real position (D1 `WrappedJob`). A once-a-minute cron works through the queue while more than 200 points remain. Wording:
  - "You're #N in line. GitHub limits how fast anyone can read its public data, so wraps take turns. Refresh this page to check your place."
  - "Skip the line: sign in with GitHub. Your wrap then uses your own GitHub allowance."

  No time estimates are shown.
- Decided by: Mojeeb (go-ahead on the proposal, 2026-11-29)
- Why: a real position is honest. Signing in moves the work onto the builder's own budget without breaching GitHub's terms.
- Rejected: Cloudflare Queues (a new product to configure, and position isn't knowable there); a time estimate (the budget resets hourly, so any estimate would be a guess).
- Evidence: `src/lib/wrapped/load.ts`, `src/lib/wrapped/store.ts`, `src/app/api/internal/wrapped-queue/route.ts`, `worker.js`.
- Defensible to: users / GitHub — one App, its published limits, and nobody is told a wait time we can't keep.
- Revisit when: real GraphQL cost per wrap is known from the logs.

## 2026-11-29 — Signed-in wraps
- Decision: at every sign-in, the builder's wrap is rebuilt with their own GitHub token, then claimed. A later public refresh never replaces a signed-in wrap, because it would drop counts only their token can see. Private work appears only as counts. Private repo names are filtered out before anything is stored.
- Decided by: Mojeeb (2026-11-29: connect GitHub for depth and a higher, real rank)
- Why: 100% real data and an honest route up the rank.
- Rejected: storing the user's token for later refreshes (it's used for one call and dropped).
- Evidence: `src/app/api/auth/github/callback/route.ts`, `src/lib/wrapped/load.ts` (`refreshSignedInWrap`), store tests.
- Defensible to: users / regulators — the token is used once at their request, and nothing private is published by name.
- Revisit when: signed-in wraps go stale in December (offer a "refresh" button that asks them to sign in again).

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
