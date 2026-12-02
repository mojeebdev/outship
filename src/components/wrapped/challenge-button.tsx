"use client";

// "Challenge a friend" on the Wrapped card: opens a one-field form that goes
// straight to the head-to-head, then offers a ready-to-share challenge message.

import { useState } from "react";

export function ChallengeButton({ action, login }: { action: string; login: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!open) {
    return (
      <button type="button" className="wr-btn" onClick={() => setOpen(true)}>
        Challenge a friend
      </button>
    );
  }

  const versusUrl = `${action}?vs=${encodeURIComponent(login)}&u=`;
  const challengeText = `I outshipped you in 2026. Prove me wrong: ${versusUrl}YOUR_USERNAME #OutshipWrapped`;

  return (
    <div className="wr-challenge-inline" style={{ flexDirection: "column", gap: "8px", alignItems: "stretch" }}>
      <form method="get" action={action} style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
        <input type="hidden" name="vs" value={login} />
        <label htmlFor="wr-challenge-u" className="wr-visually-hidden">
          Friend's GitHub username
        </label>
        <input id="wr-challenge-u" name="u" placeholder="Friend's username" autoComplete="off" autoCapitalize="none" spellCheck={false} required maxLength={100} autoFocus />
        <button type="submit" className="wr-btn wr-btn--primary">
          Compare
        </button>
      </form>
      <button
        type="button"
        className="wr-btn"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(challengeText);
            setCopied(true);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? "Challenge message copied" : "Copy challenge message"}
      </button>
    </div>
  );
}
