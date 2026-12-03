# Outship Wrapped (wrapped.outship.dev)

A recap of a builder's 2026 on GitHub that ends with a rank. It's served from this same Next.js app, like Word. Every product decision is in `DECISIONS.md`; implementation rules are in `AGENTS.md`.

## Where things are

| What | Where |
|---|---|
| Host routing (`wrapped.outship.dev` → `/wrapped`) | `src/lib/wrapped/routing.ts`, `src/proxy.ts` |
| `2026.outship.dev`, `/sitemap.xml`, `/robots.txt`, `/@x/2026/card.svg` | `worker.js` |
| GitHub data (one GraphQL query per wrap) | `src/lib/wrapped/github.ts` |
| Stats, score, persona, ranks, eligibility | `src/lib/wrapped/{metrics,score,persona,rank,eligibility}.ts` |
| Storage, queue, budget, funnel counts | `src/lib/wrapped/store.ts`, migration `0026_wrapped.sql` |
| Loading, queueing, signed-in rebuilds | `src/lib/wrapped/load.ts` |
| Pages | `src/app/wrapped/**` |
| Images, README card, events, sitemap | `src/app/api/wrapped/**` |
| Slides and the story player | `src/components/wrapped/**` |

## Public URLs

- `/` and `/2026`: the landing page (canonical `/2026`).
- `/@handle/2026`: a wrap. `/@handle` → the latest edition. Handles are lowercase; any other casing gets a 308 redirect.
- `/@a/vs/@b/2026`: head-to-head (never indexed).
- `/leaderboard` and `/leaderboard/lang/{language}`: the boards (indexed).
- `/how-ranking-works`: the formula, generated from the code's own constants.
- `/@handle/2026/card.svg`: the README card.

## Settings outside the code

- **Cloudflare custom domains:** `wrapped.outship.dev` and `2026.outship.dev` (both added).
- **GitHub App `outshipdev`:** callback URLs for `https://outship.dev/api/auth/github/callback` and `https://wrapped.outship.dev/api/auth/github/callback` (both added). One webhook, unchanged.
- **D1 migrations:** `0026_wrapped.sql` applied; `0027_wrapped_country.sql` (country ranks) and `0028_wrapped_ai_lines.sql` (AI lines) to run with `npx wrangler d1 migrations apply DB --remote`.
- **AI lines (OpenRouter):** add the `OPENROUTER_API_KEY` secret on the Worker (Cloudflare dashboard → Workers → outship → Settings → Variables and secrets → Add, type Secret). Optional variables: `WRAPPED_AI_MODEL` (default `anthropic/claude-haiku-5.5`), `WRAPPED_AI_DAILY_CAP` (default 2000 calls a day) and `WRAPPED_AI=off` to switch the lines off. Without a key, or when OpenRouter runs out of credit, every wrap keeps its template lines; nothing breaks. Worker logs show `wrapped: ai lines=… cost=…` per call. Needs migration `0028`.
- **Optional `WRAPPED_GITHUB_INSTALLATION_ID`:** pins the App installation that answers public queries. Without it, the live installation on BlindspotLab-Limited or an admin's account is used.

## Running it

- **The queue:** the `* * * * *` cron drains it while GitHub's budget allows. When nobody is waiting and more than 2,500 points are left, it also brings in up to 10 existing Outship builders a minute.
- **Daily numbers (launch week):**

  ```
  npm run metrics:wrapped -- --remote
  ```

  This writes `docs/metrics/wrapped-YYYY-MM-DD.md` for yesterday (UTC). A run without `--remote` reads the local database and only prints.
- **Hide or delete a wrap on request:** owners can hide their own from the card when signed in. For anyone else, use `UPDATE "WrappedSnapshot" SET "hidden" = 1 WHERE "login" = '<lowercase login>';` (or `DELETE` the row) with `npx wrangler d1 execute DB --remote --command "..."`.
- **Worker logs:** `wrapped: graphql cost=… remaining=…` shows the real cost of each
- wrap, and `wrapped-queue: …` shows queue activity.

## After December 31

Wraps generated on or after January 1, 2027 are final and never refresh, and `/@handle` keeps pointing at 2026 until a 2027 edition exists (`LATEST_EDITION` in `routing.ts`).



