-- Outship Wrapped AI-written lines (DECISIONS.md). Additive: one new column.
-- "aiLines" is JSON: {"opening"?, "persona"?, "projects"?: {"owner/repo": line}}, written by a small model on
-- OpenRouter from the wrap's verified facts and checked line by line (src/lib/wrapped/ai-lines.ts).
-- NOT applied automatically: review, then `npx wrangler d1 migrations apply DB --remote` yourself.
-- Until it's applied, wraps keep their template lines.
ALTER TABLE "WrappedSnapshot" ADD COLUMN "aiLines" TEXT;
