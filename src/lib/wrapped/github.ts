// Public GitHub data for one builder's year, for Outship Wrapped.
//
// One GraphQL request per wrap, made server-side with an installation token
// of the outshipdev App (never a personal token, never rotated). It asks only
// for public data, and asks GitHub what the request cost (`rateLimit`), so the
// cost per wrap is measured rather than guessed. The parsing and every
// statistic live in ./metrics.ts as pure functions; this file only talks to
// GitHub.

import { getInstallationToken, type AppCredentials } from "@/lib/github-app-auth";
import { isBotLogin } from "@/lib/bots";

export const WRAP_QUERY = `query Wrap($login: String!, $from: DateTime!, $to: DateTime!, $mergedAll: String!, $mergedOthers: String!) {
  rateLimit { cost remaining resetAt }
  owner: repositoryOwner(login: $login) { __typename login }
  user(login: $login) {
    login
    name
    avatarUrl(size: 400)
    location
    createdAt
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      totalIssueContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
      totalRepositoryContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount weekday } }
      }
      commitContributionsByRepository(maxRepositories: 100) {
        contributions { totalCount }
        repository {
          nameWithOwner
          description
          isPrivate
          isFork
          stargazerCount
          owner { login }
          primaryLanguage { name color }
        }
      }
      repositoryContributions(first: 100) {
        totalCount
        nodes { repository { nameWithOwner isFork isPrivate createdAt } }
      }
    }
    repositories(first: 20, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false, orderBy: { field: PUSHED_AT, direction: DESC }) {
      nodes {
        nameWithOwner
        pushedAt
        releases(first: 20, orderBy: { field: CREATED_AT, direction: DESC }) {
          totalCount
          nodes { publishedAt isDraft }
        }
      }
    }
  }
  mergedAll: search(query: $mergedAll, type: ISSUE, first: 1) { issueCount }
  mergedOthers: search(query: $mergedOthers, type: ISSUE, first: 1) { issueCount }
}`;

/** GitHub logins: 1–39 characters, letters, digits and single inner hyphens. */
const LOGIN = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

/** Accepts "Name", "@name" or a github.com profile URL; null if it can't be a login. */
export function normalizeLogin(input: string): string | null {
  let value = input.trim();
  const url = value.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/?#]+)/i);
  if (url) value = url[1];
  value = value.replace(/^@/, "");
  return LOGIN.test(value) ? value : null;
}

/** The year's window: Jan 1 00:00 UTC to now, or to the year's end once it's over. */
export function yearWindow(year: number, now = new Date()): { from: string; to: string } {
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1) - 1000;
  return { from: new Date(start).toISOString(), to: new Date(Math.min(end, now.getTime())).toISOString() };
}

export function wrapVariables(login: string, year: number, now = new Date()) {
  const window = yearWindow(year, now);
  const range = `${window.from.slice(0, 10)}..${window.to.slice(0, 10)}`;
  return {
    login,
    ...window,
    mergedAll: `type:pr author:${login} is:merged is:public merged:${range}`,
    mergedOthers: `type:pr author:${login} is:merged is:public -user:${login} merged:${range}`,
  };
}

export type FetchFailure =
  | { ok: false; reason: "invalid" | "bot" | "organization" | "not_found" | "unavailable" | "rate_limited" };

/**
 * Which installation's token answers public queries. Explicit
 * WRAPPED_GITHUB_INSTALLATION_ID first; otherwise the live installation on
 * the BlindspotLab-Limited account or an admin's own account.
 */
export async function resolveInstallationId(
  configured: string | undefined,
  lookup: () => Promise<number | null>,
): Promise<number | null> {
  const explicit = Number.parseInt(configured ?? "", 10);
  if (Number.isSafeInteger(explicit) && explicit > 0) return explicit;
  return lookup();
}

export type FetchSuccess = { ok: true; json: unknown; cost: number | null; remaining: number | null; resetAt: string | null };

/**
 * One wrap query with a given token: the App installation's (public wraps)
 * or a signed-in builder's own (their wrap, on their own GitHub allowance).
 * The token is used for this call only and never stored.
 */
export async function fetchWrapWithToken(
  login: string,
  year: number,
  token: string,
  { now = new Date(), fetcher = fetch }: { now?: Date; fetcher?: typeof fetch } = {},
): Promise<FetchSuccess | FetchFailure> {
  if (!normalizeLogin(login)) return { ok: false, reason: "invalid" };
  if (isBotLogin(login)) return { ok: false, reason: "bot" };

  let response: Response;
  try {
    response = await fetcher("https://api.github.com/graphql", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": "outship-wrapped",
      },
      body: JSON.stringify({ query: WRAP_QUERY, variables: wrapVariables(login, year, now) }),
    });
  } catch {
    return { ok: false, reason: "unavailable" };
  }
  if (response.status === 403 || response.status === 429) return { ok: false, reason: "rate_limited" };
  if (!response.ok) return { ok: false, reason: "unavailable" };

  const json = (await response.json()) as {
    data?: {
      rateLimit?: { cost?: number; remaining?: number; resetAt?: string } | null;
      owner?: { __typename?: string } | null;
      user?: unknown;
    } | null;
    errors?: { type?: string; message?: string; path?: unknown[] }[];
  };
  if (json.errors?.some((error) => error.type === "RATE_LIMITED")) return { ok: false, reason: "rate_limited" };
  const data = json.data;
  if (!data) return { ok: false, reason: "unavailable" };
  if (data.owner?.__typename === "Organization") return { ok: false, reason: "organization" };
  if (!data.user) return { ok: false, reason: "not_found" };
  // The user exists, so any other error means part of the answer is missing
  // (a throttled search, a timed-out field). A partial wrap is never stored:
  // it would quietly lower someone's score. Throttling queues it instead.
  const partial = (json.errors ?? []).filter((error) => !(error.type === "NOT_FOUND" && error.path?.[0] === "owner"));
  if (partial.length > 0) {
    const throttled = partial.some((error) => /rate limit|secondary|abuse|too many/i.test(`${error.type ?? ""} ${error.message ?? ""}`));
    console.warn(`wrapped: partial GitHub answer (${partial.map((error) => error.type ?? "error").join(", ")})`);
    return { ok: false, reason: throttled ? "rate_limited" : "unavailable" };
  }

  const cost = typeof data.rateLimit?.cost === "number" ? data.rateLimit.cost : null;
  const remaining = typeof data.rateLimit?.remaining === "number" ? data.rateLimit.remaining : null;
  const resetAt = typeof data.rateLimit?.resetAt === "string" ? data.rateLimit.resetAt : null;
  console.log(`wrapped: graphql cost=${cost} remaining=${remaining}`);
  return { ok: true, json, cost, remaining, resetAt };
}

/** A public wrap, with the App installation's token. */
export async function fetchWrapData(
  login: string,
  year: number,
  installationId: number | null,
  credentials: AppCredentials,
  options: { now?: Date; fetcher?: typeof fetch } = {},
): Promise<FetchSuccess | FetchFailure> {
  if (!normalizeLogin(login)) return { ok: false, reason: "invalid" };
  if (isBotLogin(login)) return { ok: false, reason: "bot" };
  if (!installationId) return { ok: false, reason: "unavailable" };
  const token = await getInstallationToken(installationId, credentials);
  if (!token) return { ok: false, reason: "unavailable" };
  return fetchWrapWithToken(login, year, token, options);
}
