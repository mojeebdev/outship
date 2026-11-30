declare global {
  interface CloudflareEnv {
    GITHUB_WEBHOOK_SECRET?: string;
    GITHUB_APP_ID?: string;
    GITHUB_APP_PRIVATE_KEY?: string;
    GITHUB_APP_CLIENT_ID?: string;
    GITHUB_APP_CLIENT_SECRET?: string;
    SESSION_SECRET?: string;
    // Signs v2 ship attestations (EIP-712). Only signs, never sends a
    // transaction, so the account needs no funds. Its address is the
    // OutshipShipResolver's outshipSigner.
    OUTSHIP_ATTESTER_PRIVATE_KEY?: string;
    // Base JSON-RPC endpoint for verifying attestations; falls back to Base's
    // public endpoint when unset.
    BASE_RPC_URL?: string;
    // Public OUTSHIP token contract address. Add the o1 Exchange deployment
    // address here after launch; /token reads it at request time.
    OUTSHIP_TOKEN_ADDRESS?: string;
    // GitHub requests per 5-minute backfill run (default 12, safe on the
    // Workers free plan). Raise it on a paid plan to import history faster.
    BACKFILL_REQUEST_BUDGET?: string;
    // GitHub logins allowed into /admin, comma-separated (default: mojeebdev).
    ADMIN_GITHUB_LOGINS?: string;
    // Cloudflare Web Analytics, read for the admin panel (src/lib/cf-analytics.ts).
    CLOUDFLARE_ANALYTICS_TOKEN?: string;
    CF_WEB_ANALYTICS_SITE_TAG?: string;
    // Outship Wrapped: the outshipdev App installation whose token answers
    // public GitHub queries. Optional: without it, the live installation on
    // BlindspotLab-Limited or an admin's account is used (src/lib/wrapped/load.ts).
    WRAPPED_GITHUB_INSTALLATION_ID?: string;
    // Outship Wrapped AI-written lines (src/lib/wrapped/ai-lines.ts) through OpenRouter.
    // Secret: OPENROUTER_API_KEY. Optional: WRAPPED_AI_MODEL (default anthropic/claude-haiku-5.5),
    // WRAPPED_AI_DAILY_CAP (default 2000 calls a day), WRAPPED_AI="off" to switch the lines off.
    OPENROUTER_API_KEY?: string;
    WRAPPED_AI_MODEL?: string;
    WRAPPED_AI_DAILY_CAP?: string;
    WRAPPED_AI?: string;
  }
}

export {};
