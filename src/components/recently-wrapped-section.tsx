import { getCloudflareContext } from "@opennextjs/cloudflare";

import { RecentlyWrapped } from "@/components/wrapped/recently-wrapped";
import { WRAP_YEAR } from "@/lib/wrapped/load";
import { WRAPPED_CANONICAL_ORIGIN } from "@/lib/wrapped/routing";
import { recentWraps, wrappedCount } from "@/lib/wrapped/store";

/** outship.dev's "recently wrapped" strip, under "shipped just now". Renders nothing if Wrapped's storage isn't there. */
export async function RecentlyWrappedSection() {
  const { env } = await getCloudflareContext({ async: true });
  const [wraps, count] = await Promise.all([
    recentWraps(env.DB, WRAP_YEAR).catch(() => []),
    wrappedCount(env.DB, WRAP_YEAR).catch(() => null),
  ]);
  return (
    <RecentlyWrapped
      variant="outship"
      wraps={wraps}
      count={count}
      hrefFor={(login) => `${WRAPPED_CANONICAL_ORIGIN}/@${login}/${WRAP_YEAR}`}
      cta={{ href: `${WRAPPED_CANONICAL_ORIGIN}/`, label: `wrap your ${WRAP_YEAR}` }}
    />
  );
}
