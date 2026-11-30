# Outship Wrapped — Stage 7 QA (2026-11-30)

Every check against the spec's §11. **Pass** means it was run and passed; **Untested** means it wasn't run, and says why. Screenshots of every main screen, taken from production with real data, are in `docs/screens/`.

## Automated

| Check | Result |
|---|---|
| Unit tests (`npm test`) | **Pass**: 74 Word + 237 lib/Wrapped, 0 failures |
| Lint, typecheck | **Pass** |
| `next build`, `opennextjs-cloudflare build` | **Pass** |
| Accessibility, axe-core (WCAG 2.0/2.1 A and AA) on the landing page, story, leaderboard, How ranking works, head-to-head and not-found, at phone and desktop size | **Pass**: 0 violations on every page |
| Lighthouse (mobile) on `/2026` | Accessibility **100**, SEO **100**, Performance **88**, Best practices **82** (see "Open items") |

## Production checks (wrapped.outship.dev, real data)

| §11 item | Result |
|---|---|
| Valid username | **Pass**: @mojeebdev and @torvalds wraps render all 10 slides |
| Invalid username | **Pass**: `/go?u=bad--name` returns to the landing page with an error |
| Unknown user | **Pass**: honest "no GitHub user" notice |
| Mixed case | **Pass**: `/@MojeebDev/2026` 308 → `/@mojeebdev/2026` |
| Organization, bot | **Pass** in unit tests (bot list, org detection). Not tried live |
| Renamed or suspended user | GitHub answers "not found" for an old or suspended login, so the page says there's no such user. It doesn't follow renames, because GitHub's API doesn't expose them |
| Zero, low, typical activity | **Pass**: zero in unit tests; typical with real wraps |
| Extreme (100k+ contributions) | **Untested** live (no such account tried). The volume cap and log scaling are unit-tested |
| Auto-commit pattern | **Pass** (unit tests): flagged "under review", the wrap still shows |
| Missing or partial data | **Pass**: null values skip their slide (unit tests); "11+" lower bounds shown and never over-claimed |
| GitHub errors | **Pass**: "GitHub didn't answer… nothing is made up" notice |
| Exhausted rate limit and queue | **Pass** in unit tests (real positions, one place per login, retries, budget expiry). Not triggered live: that would mean draining GitHub's real hourly budget |
| Ranking: determinism, percentile maths, ties, minimum pools, no bottom ranks | **Pass**: unit tests. Production shows "#1 of 2 builders on Outship so far" |
| Snapshot vs live rank | **Pass**: cards say "rank as of {date}", and pages compute ranks live |
| Hide and claim | **Pass**: claim on sign-in is live (your wrap is signed-in and claimed). Hide/show is unit-tested at the store level; the endpoint only accepts the session's own login, from the same site |
| Head-to-head: normal, same user, invalid side | **Pass**: @mojeebdev vs @torvalds (4–2 categories, 758 vs 617); same user gets a friendly notice |
| Share cards 1080×1920, 1080×1080, 1200×630; head-to-head preview; README SVG | **Pass**: rendered from production (`docs/screens/card-*.webp`, `head-to-head-preview.webp`, `readme-card.svg`) |
| X and LinkedIn preview inspectors | **Untested**: needs Mojeeb's logged-in X Card Validator and LinkedIn Post Inspector. `summary_large_image` and Open Graph tags are present |
| Phone and desktop, no sideways scroll | **Pass** at 390 and 1440 px |
| Reduced motion | **Pass**: nothing auto-advances; slides render static |
| Keyboard | **Pass**: ←/→ arrows, Space, Home/End; every control ≥ 44 px |
| Screen reader | axe passes, the slide-change live region is present, and every stat has text. **Untested** with a real screen reader (VoiceOver or TalkBack), which needs a device |
| Load | **Pass**: 400 requests at concurrency 25 (wrap page, leaderboard, README card, formula page), 400/400 200s. Wrap page p50 0.54 s / p95 1.42 s, within the 1.5 s cached target. Fresh-generation spikes weren't load-tested, because that would spend GitHub's real budget; the queue covers it |
| Existing Outship and Word | **Pass**: outship.dev and word.outship.dev 200; full test suite green |

## Open items for Mojeeb

1. **Cloudflare "JavaScript detections" on wrapped.outship.dev.** Cloudflare injects `/cdn-cgi/challenge-platform/…` into every page. Its script spends about 460 ms on the main thread during load, the largest single contributor to the 420 ms Total Blocking Time. It's also the source of the only deprecation warning. Together these hold mobile performance at 88 and best practices at 82. Turning it off for the Wrapped host would likely clear both targets, but it's a bot-defence trade-off, so it's your call (Cloudflare dashboard → Security → Bots).
2. **Preview inspectors:** paste a wrap URL into the X Card Validator and LinkedIn Post Inspector once.
3. **Test wrap for @torvalds:** created while testing the head-to-head. It's real public data, unclaimed and not indexed. Keep it, or hide/delete it (see `docs/wrapped.md`).
4. **Launch date (§12.11):** the target is early December.
