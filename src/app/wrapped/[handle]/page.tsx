// /@handle with no edition: the latest one. On wrapped.outship.dev the proxy
// already does this; this covers local development and previews.
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { LATEST_EDITION, wrappedBasePathFor, wrappedHref } from "@/lib/wrapped/routing";

export default async function HandleOnly({ params }: PageProps<"/wrapped/[handle]">) {
  let handle: string;
  try {
    handle = decodeURIComponent((await params).handle);
  } catch {
    notFound();
  }
  if (!/^@[A-Za-z0-9-]{1,39}$/.test(handle)) notFound();
  const base = wrappedBasePathFor((await headers()).get("host"));
  redirect(wrappedHref(base, `/${handle.toLowerCase()}/${LATEST_EDITION}`));
}
