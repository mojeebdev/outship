"use client";

// Share a wrap. On mobile the primary button opens the native share sheet
// immediately. The custom menu is a fixed bottom sheet so it can never be
// clipped by the slide's overflow:hidden. Every shared link carries
// ?ref=<channel> so referred visits can be counted (daily totals only).

import { useEffect, useRef, useState } from "react";

function track(channel: string, tier: string) {
  try {
    void fetch("/api/wrapped/event", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ event: "share", channel, tier }),
      keepalive: true,
    });
  } catch {
    // Counting never gets in the way of sharing.
  }
}

const withRef = (url: string, ref: string) => `${url}${url.includes("?") ? "&" : "?"}ref=${ref}`;

export function ShareButton({ url, text, title, tier, readme }: { url: string; text: string; title: string; tier: string; readme?: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedReadme, setCopiedReadme] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const canNative = typeof navigator !== "undefined" && "share" in navigator;

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const shareNative = async () => {
    if (!canNative) return false;
    try {
      const link = withRef(url, "native");
      await navigator.share({ title, text: text.replace(url, link), url: link });
      track("native", tier);
      setOpen(false);
      return true;
    } catch {
      // User cancelled or native share is unavailable.
      return false;
    }
  };

  const onShareClick = async () => {
    // Prefer the native sheet on mobile. Fall back to the menu.
    if (canNative) {
      const ok = await shareNative();
      if (ok) return;
    }
    setOpen((value) => !value);
  };

  // Clean X post of the user's own card (no forced quote of the announcement).
  const xText = text.replace(url, withRef(url, "x"));
  const xShareUrl = `https://x.com/intent/post?text=${encodeURIComponent(xText)}`;

  const links: [string, string, string][] = [
    ["x", "X", xShareUrl],
    ["linkedin", "LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(withRef(url, "linkedin"))}`],
    ["whatsapp", "WhatsApp", `https://wa.me/?text=${encodeURIComponent(text.replace(url, withRef(url, "whatsapp")))}`],
    ["telegram", "Telegram", `https://t.me/share/url?url=${encodeURIComponent(withRef(url, "telegram"))}&text=${encodeURIComponent(text.replace(` ${url}`, ""))}`],
  ];

  return (
    <div className="wr-share">
      <button type="button" className="wr-btn wr-btn--primary" onClick={onShareClick} aria-expanded={open} aria-haspopup="true">
        Share
      </button>
      {open && (
        <>
          <div className="wr-share__backdrop" onClick={() => setOpen(false)} aria-hidden="true" />
          <div className="wr-share__menu" ref={menuRef} role="dialog" aria-label="Share on">
            <div className="wr-share__handle" aria-hidden="true" />
            {links.map(([channel, label, href]) => (
              <a key={channel} className="wr-btn" href={href} target="_blank" rel="noopener noreferrer" onClick={() => track(channel, tier)}>
                {label}
              </a>
            ))}
            {canNative && (
              <button type="button" className="wr-btn" onClick={shareNative}>
                More sharing options
              </button>
            )}
            <button
              type="button"
              className="wr-btn"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(withRef(url, "copy"));
                  setCopied(true);
                  track("copy", tier);
                } catch {
                  setCopied(false);
                }
              }}
            >
              {copied ? "Link copied" : "Copy link"}
            </button>
            {readme && (
              <button
                type="button"
                className="wr-btn"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(readme);
                    setCopiedReadme(true);
                    track("readme", tier);
                  } catch {
                    setCopiedReadme(false);
                  }
                }}
              >
                {copiedReadme ? "README card copied" : "Copy README card"}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
