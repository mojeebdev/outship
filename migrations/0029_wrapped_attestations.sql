-- Outship Wrapped year attestations on Base ("Attest my 2026 on Base", DECISIONS.md). Additive: one new table.
-- One row per GitHub login and year: the EAS attestation UID the builder's own wallet created after outship
-- signed the year's final numbers. Public onchain data; stored so the card can link to it.
-- NOT applied automatically: review, then `npx wrangler d1 migrations apply DB --remote` yourself.
CREATE TABLE "WrappedAttestation" (
  "login" TEXT NOT NULL,
  "year" INTEGER NOT NULL,
  "uid" TEXT NOT NULL,
  "wallet" TEXT NOT NULL,
  "txHash" TEXT,
  "attestedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("login", "year")
);
CREATE UNIQUE INDEX "WrappedAttestation_uid_key" ON "WrappedAttestation"("uid");
