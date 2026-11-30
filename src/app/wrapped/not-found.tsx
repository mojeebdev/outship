import Link from "next/link";

import { LogoMark } from "@/components/icons";

export default function WrappedNotFound() {
  return (
    <main className="wr wrw-notice" data-theme="paper">
      <LogoMark className="wr-mark wrw-intro__mark" aria-hidden="true" />
      <div className="wrw-notice__box" role="status">
        <p>There&apos;s nothing at this address. Wraps live at /@username/2026.</p>
      </div>
      <Link className="wrw-link" href="/">
        Wrap your 2026
      </Link>
    </main>
  );
}
