-- Count distinct builders who have opened their own Wrapped edition.
-- Store only a public GitHub login and year, never an IP or visitor cookie.
CREATE TABLE IF NOT EXISTS "WrappedOpen" (
  "login" TEXT NOT NULL,
  "year" INTEGER NOT NULL,
  "openedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("login", "year")
);
CREATE INDEX IF NOT EXISTS "WrappedOpen_year_idx" ON "WrappedOpen"("year");
