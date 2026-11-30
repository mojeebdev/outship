// The landing form, the challenge slide and the card's "Challenge a friend"
// submit here: a GitHub username in, a redirect out (lowercase, as wraps are
// stored and routed). With ?vs=<login>, to the head-to-head.

import { normalizeLogin } from "@/lib/wrapped/github";
import { WRAP_YEAR } from "@/lib/wrapped/load";
import { wrappedBasePathFor, wrappedHref } from "@/lib/wrapped/routing";

export function GET(request: Request) {
  const url = new URL(request.url);
  const base = wrappedBasePathFor(request.headers.get("host"));
  const login = normalizeLogin(url.searchParams.get("u") ?? "")?.toLowerCase();
  const challenger = normalizeLogin(url.searchParams.get("vs") ?? "")?.toLowerCase();
  let location: string;
  if (!login) location = challenger ? wrappedHref(base, `/@${challenger}/${WRAP_YEAR}`) : `${wrappedHref(base, "/")}?error=invalid`;
  else if (challenger && challenger !== login) location = wrappedHref(base, `/@${challenger}/vs/@${login}/${WRAP_YEAR}`);
  else location = wrappedHref(base, `/@${login}/${WRAP_YEAR}`);
  // A visitor who came from a shared wrap: keep the channel so a new wrap can be counted as referred.
  const via = url.searchParams.get("via");
  if (via && /^[a-z]{1,16}$/.test(via) && login && !challenger) location += `?via=${via}`;
  return new Response(null, { status: 303, headers: { Location: location } });
}
