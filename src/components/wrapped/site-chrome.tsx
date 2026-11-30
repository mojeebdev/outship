// Header and footer for Outship Wrapped's own pages (landing, boards,
// head-to-head, how ranking works). The privacy-choices control is in the
// footer, as on outship.dev and Word.

import { LogoMark } from "@/components/icons";
import { PrivacyChoicesLink } from "@/components/privacy-choices-link";
import { type WrappedBasePath, wrappedHref } from "@/lib/wrapped/routing";

export function WrappedHeader({ base }: { base: WrappedBasePath }) {
  return (
    <header className="wrw-top">
      <a href={wrappedHref(base, "/")} className="wrw-brand">
        <LogoMark className="wr-mark wrw-brand__mark" aria-hidden="true" />
        <span>Outship Wrapped</span>
      </a>
      <nav className="wrw-nav" aria-label="Outship Wrapped">
        <a href={wrappedHref(base, "/leaderboard")}>Leaderboard</a>
        <a href={wrappedHref(base, "/how-ranking-works")}>How ranking works</a>
        <a href={wrappedHref(base, "/faq")}>FAQ</a>
      </nav>
    </header>
  );
}

export function WrappedFooter() {
  return (
    <footer className="wrw-foot">
      <span>
        An <a href="https://outship.dev">Outship</a> product by BlindspotLab Limited
      </span>
      <span>
        <a href="https://outship.dev/privacy">Privacy</a>
        {" · "}
        <PrivacyChoicesLink className="wrw-footbtn" />
      </span>
    </footer>
  );
}
