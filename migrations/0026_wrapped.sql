-- Outship Wrapped 2026 (DECISIONS.md). Additive: four new, empty tables. Nothing existing changes.
-- NOT applied automatically: review, then `npx wrangler d1 migrations apply DB --remote` yourself.
-- Until it's applied, Wrapped still works: it just doesn't store wraps, rank them or queue them.

-- One wrap per GitHub login per year: the stats GitHub returned (public data only; private work is a
-- count, never a name), the 2026 Score computed from them, and whether the wrap counts towards ranks.
-- Logins are stored lowercase; displayLogin keeps GitHub's own casing.
CREATE TABLE "WrappedSnapshot" (
  "login" TEXT NOT NULL,
  "year" INTEGER NOT NULL,
  "displayLogin" TEXT NOT NULL,
  "stats" TEXT NOT NULL,
  "score" INTEGER NOT NULL,
  "language" TEXT,
  "personaId" TEXT,
  "eligible" INTEGER NOT NULL DEFAULT 1,
  "reviewReason" TEXT,
  "source" TEXT NOT NULL DEFAULT 'PUBLIC' CHECK ("source" IN ('PUBLIC', 'SIGNED_IN')),
  "claimed" INTEGER NOT NULL DEFAULT 0,
  "hidden" INTEGER NOT NULL DEFAULT 0,
  "graphqlCost" INTEGER,
  "generatedAt" DATETIME NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("login", "year")
);
-- Rank = 1 + how many eligible wraps scored higher, read live from these indexes.
CREATE INDEX "WrappedSnapshot_year_eligible_score_idx" ON "WrappedSnapshot"("year", "eligible", "score");
CREATE INDEX "WrappedSnapshot_year_eligible_language_score_idx" ON "WrappedSnapshot"("year", "eligible", "language", "score");

-- The waiting line for when GitHub's hourly budget runs low. One open job per login and year.
CREATE TABLE "WrappedJob" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "login" TEXT NOT NULL,
  "year" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING' CHECK ("status" IN ('PENDING', 'DONE', 'FAILED')),
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "error" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "WrappedJob_open_login_year_key" ON "WrappedJob"("login", "year") WHERE "status" = 'PENDING';
CREATE INDEX "WrappedJob_status_id_idx" ON "WrappedJob"("status", "id");

-- What GitHub last said about the App installation's GraphQL budget (one row).
CREATE TABLE "WrappedBudget" (
  "id" INTEGER NOT NULL PRIMARY KEY CHECK ("id" = 1),
  "remaining" INTEGER NOT NULL,
  "resetAt" DATETIME NOT NULL,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Funnel counts per UTC day (landing, generate, story completed, rank reached, share by channel...).
-- Aggregate numbers only: no login, IP or cookie.
CREATE TABLE "WrappedEvent" (
  "day" TEXT NOT NULL,
  "event" TEXT NOT NULL,
  "channel" TEXT NOT NULL DEFAULT '',
  "tier" TEXT NOT NULL DEFAULT '',
  "count" INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY ("day", "event", "channel", "tier")
);
