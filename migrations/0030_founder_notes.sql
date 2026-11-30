-- One-time personal notes from Mojeeb to builders (src/lib/email/wrapped-launch.ts).
-- One row per builder per note, claimed before sending so no one gets a note twice.
-- The sender also creates this table if it's missing, so the launch note never waits on this migration.
CREATE TABLE IF NOT EXISTS "FounderNote" (
    "builderId" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "sentAt" DATETIME NOT NULL,
    PRIMARY KEY ("builderId", "note")
);
