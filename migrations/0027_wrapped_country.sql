-- Outship Wrapped country boards (DECISIONS.md). Additive: two new columns and an index.
-- "country" is an ISO 3166-1 alpha-2 code read from the builder's public GitHub location, only when it
-- maps confidently (src/lib/wrapped/country.ts). "countryOptOut" = 1 when the owner removed their country:
-- it then stays empty, even after refreshes.
-- NOT applied automatically: review, then `npx wrangler d1 migrations apply DB --remote` yourself.
-- Until it's applied, Wrapped keeps working without country ranks.
ALTER TABLE "WrappedSnapshot" ADD COLUMN "country" TEXT;
ALTER TABLE "WrappedSnapshot" ADD COLUMN "countryOptOut" INTEGER NOT NULL DEFAULT 0;
CREATE INDEX "WrappedSnapshot_year_eligible_country_score_idx" ON "WrappedSnapshot"("year", "eligible", "country", "score");
