import type { Metadata } from "next";

import { WRAPPED_CANONICAL_ORIGIN } from "@/lib/wrapped/routing";

import "@/components/wrapped/wrapped.css";
import "./wrapped-site.css";

// Outship Wrapped's own layout (wrapped.outship.dev, see src/lib/wrapped/routing.ts).
// Like Word, it doesn't use SiteShell: outship's navigation stays on outship.dev.
export const metadata: Metadata = {
  metadataBase: new URL(WRAPPED_CANONICAL_ORIGIN),
  title: { default: "Outship Wrapped 2026: your year, your code, your rank", template: "%s · Outship" },
  description:
    "Your 2026 on GitHub, wrapped: contributions, streaks, what you shipped, your 2026 Score and where you rank among builders on Outship. Public data only, no sign-up.",
};

export default function WrappedLayout({ children }: LayoutProps<"/wrapped">) {
  return children;
}
