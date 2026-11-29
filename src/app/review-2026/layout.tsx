import type { Metadata } from "next";

import "@/components/wrapped/wrapped.css";
import "./review.css";

// The Wrapped Stage 3 design review (DECISIONS.md). Not part of outship's
// navigation, never indexed, and removed once the design is approved.
export const metadata: Metadata = {
  title: "Outship Wrapped 2026 · design review",
  robots: { index: false, follow: false },
};

export default function ReviewLayout({ children }: LayoutProps<"/review-2026">) {
  return children;
}
