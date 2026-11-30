// "Depth" for Outship Wrapped (DECISIONS.md "Signed-in wraps"): a wrap built
// with the builder's own GitHub token can include their private contribution
// counts. Signed in and looking at your own wrap: you get that depth. Not
// signed in: "For deeper results, connect GitHub", and sign-in brings you
// straight back to the wrap. Pure, so it's tested on its own.

/** Where sign-in may send someone back to: Wrapped pages on this site only. */
const RETURN_PREFIXES = ["/review-2026", "/wrapped", "/2026"];
export const RETURN_COOKIE = "outship_return";

/** A same-site Wrapped path, or null. Never another host, never `//evil`, never a backslash trick. */
export function safeReturnPath(value: string | null | undefined): string | null {
  if (!value || value.length > 300) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  let url: URL;
  try {
    url = new URL(value, "https://outship.dev");
  } catch {
    return null;
  }
  if (url.origin !== "https://outship.dev") return null;
  const wrappedPage =
    url.pathname === "/" ||
    /^\/@[A-Za-z0-9-]{1,39}\/\d{4}$/.test(url.pathname) ||
    RETURN_PREFIXES.some((prefix) => url.pathname === prefix || url.pathname.startsWith(`${prefix}/`));
  if (!wrappedPage) return null;
  return `${url.pathname}${url.search}`;
}

export function signInHref(returnPath: string): string {
  const safe = safeReturnPath(returnPath);
  return safe ? `/api/auth/github/login?next=${encodeURIComponent(safe)}` : "/api/auth/github/login";
}

export type Depth =
  /** The owner, signed in, and the wrap was built with their own token. */
  | { kind: "deep_own" }
  /** Someone else's wrap that its owner deepened by signing in. */
  | { kind: "deep_other" }
  /** The owner is signed in but the wrap predates it: one more sign-in rebuilds it. */
  | { kind: "refresh"; href: string }
  /** Not signed in: invite them to connect for deeper results. */
  | { kind: "connect"; href: string }
  /** Signed in, looking at someone else's public-data wrap: nothing to add. */
  | { kind: "none" };

export function depthFor({
  viewerLogin,
  wrapLogin,
  source,
  returnPath,
}: {
  viewerLogin: string | null;
  wrapLogin: string;
  source: "PUBLIC" | "SIGNED_IN" | null;
  returnPath: string;
}): Depth {
  const own = viewerLogin !== null && viewerLogin.toLowerCase() === wrapLogin.toLowerCase();
  if (source === "SIGNED_IN") return own ? { kind: "deep_own" } : { kind: "deep_other" };
  if (own) return { kind: "refresh", href: signInHref(returnPath) };
  if (viewerLogin === null) return { kind: "connect", href: signInHref(returnPath) };
  return { kind: "none" };
}

export const DEPTH_COPY: Record<Depth["kind"], { text: string; link?: string }> = {
  deep_own: { text: "Includes your private contribution counts. Counts only, never repo names." },
  deep_other: { text: "Includes private contribution counts this builder added by connecting GitHub." },
  refresh: { text: "Built from public data before you connected.", link: "Refresh with GitHub" },
  connect: { text: "Most of your work is private?", link: "For deeper results, connect GitHub" },
  none: { text: "" },
};
