"use client";

// Share a wrap through explicit channels (including the X quote-post intent)
// or the optional native share sheet. Every shared link carries
// ?ref=<channel> so referred visits can be counted (daily totals only).

import { useState } from "react";

const WRAPPED_ANNOUNCEMENT_URL = "https://x.com/MojeebMotion/status/2127294527501140201";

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

  const share = () => setOpen((value) => !value);

  const shareNative = async () => {
    const nav = navigator as Navigator & { share?: (data: ShareData) => Promise<void> };
    if (!nav.share) return;
    try {
      const link = withRef(url, "native");
      await nav.share({ title, text: text.replace(url, link), url: link });
      track("native", tier);
    } catch {
      // User cancelled or the native share sheet is unavailable.
    }
  };

  const xText = text.replace(url, withRef(url, "x"));
  const xShareUrl = `https://x.com/intent/post?text=${encodeURIComponent(xText)}&url=${encodeURIComponent(WRAPPED_ANNOUNCEMENT_URL)}`;

  const links: [string, string, string][] = [
    ["x", "X", xShareUrl],
    ["linkedin", "LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(withRef(url, "linkedin"))}`],
    ["whatsapp", "WhatsApp", `https://wa.me/?text=${encodeURIComponent(text.replace(url, withRef(url, "whatsapp")))}`],
    ["telegram", "Telegram", `https://t.me/share/url?url=${encodeURIComponent(withRef(url, "telegram"))}&text=${encodeURIComponent(text.replace(` ${url}`, ""))}`],
  ];

  return (
    <div className="wr-share">
      <button type="button" className="wr-btn wr-btn--primary" onClick={share} aria-expanded={open}>
        Share
      </button>
      {open && (
        <div className="wr-share__menu" role="group" aria-label="Share on">
          {links.map(([channel, label, href]) => (
            <a key={channel} className="wr-btn" href={href} target="_blank" rel="noopener noreferrer" onClick={() => track(channel, tier)}>
              {label}
            </a>
          ))}
          {typeof navigator !== "undefined" && "share" in navigator && (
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
      )}
    </div>
  );
}
