"use client";

// "Challenge a friend" on the Wrapped card: opens a one-field form that goes
// straight to the head-to-head (/go?vs=<you>&u=<friend>).

import { useState } from "react";

export function ChallengeButton({ action, login }: { action: string; login: string }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" className="wr-btn" onClick={() => setOpen(true)}>
        Challenge a friend
      </button>
    );
  }
  return (
    <form className="wr-challenge-inline" method="get" action={action}>
      <input type="hidden" name="vs" value={login} />
      <label htmlFor="wr-challenge-u" className="wr-visually-hidden">
        Friend&apos;s GitHub username
      </label>
      <input id="wr-challenge-u" name="u" placeholder="Friend's username" autoComplete="off" autoCapitalize="none" spellCheck={false} required maxLength={100} autoFocus />
      <button type="submit" className="wr-btn wr-btn--primary">
        Compare
      </button>
    </form>
  );
}
