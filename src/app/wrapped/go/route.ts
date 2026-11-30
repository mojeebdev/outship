// The landing form and the challenge slide submit here: a GitHub username in,
// a redirect to that wrap out (lowercase, as wraps are stored and routed).

import { normalizeLogin } from "@/lib/wrapped/github";
import { WRAP_YEAR } from "@/lib/wrapped/load";
import { wrappedBasePathFor, wrappedHref } from "@/lib/wrapped/routing";

export function GET(request: Request) {
  const url = new URL(request.url);
  const base = wrappedBasePathFor(request.headers.get("host"));
  const login = normalizeLogin(url.searchParams.get("u") ?? "");
  const location = login ? wrappedHref(base, `/@${login.toLowerCase()}/${WRAP_YEAR}`) : `${wrappedHref(base, "/")}?error=invalid`;
  return new Response(null, { status: 303, headers: { Location: location } });
}
