/**
 * Hostname routing for Outship Wrapped, mirroring Word's (src/lib/word/routing.ts).
 *
 *   wrapped.outship.dev  Wrapped's canonical home. Pages live under `/wrapped`
 *                        internally and are served from the root here; the
 *                        internal prefix is redirected away. `/@handle` goes
 *                        to the latest edition, `/@handle/2026`.
 *   outship.dev          `/wrapped` and `/wrapped/*` redirect to the subdomain.
 *   anything else        Untouched, so `/wrapped` works locally and on previews.
 *
 * `2026.outship.dev` is redirected in worker.js, before any page runs.
 * Pure, so the rules are tested directly (src/lib/wrapped/__tests__/routing.test.ts).
 */

import type { RouteDecision } from "@/lib/word/routing";

export const WRAPPED_BASE_PATH = "/wrapped";
export const WRAPPED_CANONICAL_HOST = "wrapped.outship.dev";
export const WRAPPED_CANONICAL_ORIGIN = `https://${WRAPPED_CANONICAL_HOST}`;
/** The edition `/@handle` sends people to. */
export const LATEST_EDITION = 2026;

function hostname(hostHeader: string | null | undefined): string {
  return (hostHeader ?? "").split(":")[0]!.trim().toLowerCase();
}

export function wrappedHosts(): string[] {
  const extra = (process.env.WRAPPED_HOSTS ?? "")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
  return [WRAPPED_CANONICAL_HOST, ...extra];
}

export function isWrappedHost(hostHeader: string | null | undefined): boolean {
  return wrappedHosts().includes(hostname(hostHeader));
}

function isMainProductionHost(hostHeader: string | null | undefined): boolean {
  const extra = (process.env.MAIN_HOSTS ?? "")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
  return ["outship.dev", "www.outship.dev", ...extra].includes(hostname(hostHeader));
}

/** `/wrapped` and `/wrapped/...`, never `/wrappedx`. */
export function isWrappedPath(pathname: string): boolean {
  return pathname === WRAPPED_BASE_PATH || pathname.startsWith(`${WRAPPED_BASE_PATH}/`);
}

export function stripWrappedPrefix(pathname: string): string {
  return pathname.slice(WRAPPED_BASE_PATH.length) || "/";
}

/** "/@ada" (or "/%40ada") alone: a handle with no edition. */
function bareHandle(pathname: string): string | null {
  const match = pathname.match(/^\/(?:@|%40)([A-Za-z0-9-]{1,39})\/?$/);
  return match ? match[1] : null;
}

export function decideWrappedRoute(host: string | null | undefined, pathname: string, search = ""): RouteDecision {
  if (isWrappedHost(host)) {
    if (isWrappedPath(pathname)) {
      return { kind: "redirect", location: `${stripWrappedPrefix(pathname)}${search}`, status: 308 };
    }
    const handle = bareHandle(pathname);
    if (handle) {
      // Temporary on purpose: next year this points at 2027.
      return { kind: "redirect", location: `/@${handle.toLowerCase()}/${LATEST_EDITION}${search}`, status: 302 };
    }
    return { kind: "rewrite", pathname: pathname === "/" ? WRAPPED_BASE_PATH : `${WRAPPED_BASE_PATH}${pathname}` };
  }

  if (isMainProductionHost(host) && isWrappedPath(pathname)) {
    return { kind: "redirect", location: `${WRAPPED_CANONICAL_ORIGIN}${stripWrappedPrefix(pathname)}${search}`, status: 308 };
  }

  return { kind: "pass" };
}

/** "" on the Wrapped hostname, "/wrapped" everywhere else (local, previews). */
export type WrappedBasePath = "" | typeof WRAPPED_BASE_PATH;

export function wrappedBasePathFor(hostHeader: string | null | undefined): WrappedBasePath {
  return isWrappedHost(hostHeader) ? "" : WRAPPED_BASE_PATH;
}

/** Join a Wrapped-relative path onto a base path: "/@ada/2026" → "/wrapped/@ada/2026" locally. */
export function wrappedHref(basePath: WrappedBasePath, path: string): string {
  const suffix = path === "/" ? "" : path.startsWith("/") ? path : `/${path}`;
  return `${basePath}${suffix}` || "/";
}
