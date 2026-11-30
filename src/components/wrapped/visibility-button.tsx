"use client";

// Hide or show your own wrap. Shown only to the signed-in owner.

import { useState } from "react";

export function VisibilityButton({ hidden }: { hidden: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const toggle = async () => {
    if (!hidden && !window.confirm("Hide your wrap? It disappears from your page, cards and leaderboards. You can show it again any time.")) return;
    setBusy(true);
    setError(false);
    try {
      const response = await fetch("/api/wrapped/visibility", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ hidden: !hidden }),
      });
      if (!response.ok) throw new Error(String(response.status));
      window.location.reload();
    } catch {
      setError(true);
      setBusy(false);
    }
  };
  return (
    <>
      <button type="button" className="wr-btn" onClick={toggle} disabled={busy}>
        {hidden ? "Show my wrap again" : "Hide my wrap"}
      </button>
      {error && <span role="alert">That didn&apos;t work. Try again.</span>}
    </>
  );
}

/** Remove (or bring back) your country from country ranks and boards. */
export function CountryButton({ country, optedOut }: { country: string | null; optedOut: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  if (!country && !optedOut) return null;
  const toggle = async () => {
    setBusy(true);
    setError(false);
    try {
      const response = await fetch("/api/wrapped/visibility", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ country: optedOut }),
      });
      if (!response.ok) throw new Error(String(response.status));
      window.location.reload();
    } catch {
      setError(true);
      setBusy(false);
    }
  };
  return (
    <>
      <button type="button" className="wr-btn" onClick={toggle} disabled={busy}>
        {optedOut ? "Show my country again" : `Remove my country (${country})`}
      </button>
      {error && <span role="alert">That didn&apos;t work. Try again.</span>}
    </>
  );
}
