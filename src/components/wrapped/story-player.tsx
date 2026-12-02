"use client";

// The full-screen Wrapped story: one slide at a time, auto-advancing with a
// progress bar per slide. Tap the right of the screen (or swipe left, or press
// →) for the next slide, the left (or swipe right, or ←) for the previous one.
// Space or the button pauses. With reduced motion nothing advances by itself.
// Links, buttons and the challenge form inside a slide work as normal.

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

export type StorySlide = { id: string; label: string; seconds: number | null; node: ReactNode };

const REDUCED = "(prefers-reduced-motion: reduce)";
function subscribeReduced(onChange: () => void) {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

const INTERACTIVE = "a, button, input, textarea, select, label, form";

/** Counts a funnel step once per page view (daily totals only, nothing about who). */
function useFunnel(enabled: boolean, slideId: string, isLast: boolean, tier: string) {
  const sent = useRef(new Set<string>());
  useEffect(() => {
    if (!enabled) return;
    const event = slideId === "score" ? "rank_reached" : isLast ? "story_complete" : null;
    if (!event || sent.current.has(event)) return;
    sent.current.add(event);
    try {
      void fetch("/api/wrapped/event", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ event, tier }),
        keepalive: true,
      });
    } catch {
      // Counting never gets in the way.
    }
  }, [enabled, slideId, isLast, tier]);
}

export function StoryPlayer({
  slides,
  closeHref,
  closeLabel = "Close",
  title,
  track = false,
  tier = "",
  updatedAt = null,
  final = false,
}: {
  slides: StorySlide[];
  closeHref: string;
  closeLabel?: string;
  title: string;
  /** Count rank-reached and story-completed (public wraps only). */
  track?: boolean;
  tier?: string;
  updatedAt?: Date | null;
  final?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const reduced = useSyncExternalStore(subscribeReduced, () => window.matchMedia(REDUCED).matches, () => false);

  // Do not burn through a builder's story while they switch apps or tabs.
  useEffect(() => {
    const syncVisibility = () => setPageVisible(!document.hidden);
    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);
    return () => document.removeEventListener("visibilitychange", syncVisibility);
  }, []);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const last = slides.length - 1;
  const current = slides[index];
  const running = !reduced && pageVisible && !paused && current.seconds !== null;
  useFunnel(track, current.id, index === last, tier);

  const go = useCallback((next: number) => setIndex(Math.max(0, Math.min(last, next))), [last]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement | null)?.closest("input, textarea, select")) return;
      if (event.key === "ArrowRight") go(index + 1);
      else if (event.key === "ArrowLeft") go(index - 1);
      else if (event.key === "Home") go(0);
      else if (event.key === "End") go(last);
      else if (event.key === " ") {
        event.preventDefault();
        setPaused((value) => !value);
      } else return;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index, last]);

  const onPointerDown = (event: React.PointerEvent) => {
    pointer.current = { x: event.clientX, y: event.clientY };
  };
  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = pointer.current;
    pointer.current = null;
    if (!start || (event.target as HTMLElement).closest(INTERACTIVE)) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
      go(index + (dx < 0 ? 1 : -1));
      return;
    }
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) {
      const box = event.currentTarget.getBoundingClientRect();
      go(index + (event.clientX - box.left < box.width * 0.3 ? -1 : 1));
    }
  };

  return (
    <div className="wr wr-story" data-theme="paper" role="region" aria-roledescription="carousel" aria-label={title}>
      <div className="wr-story__bar">
        <ol className="wr-progress" aria-hidden="true">
          {slides.map((slide, i) => (
            <li key={slide.id}>
              <span
                key={i === index ? `run-${index}` : slide.id}
                className="wr-progress__fill"
                data-state={i < index ? "done" : i > index ? "todo" : running ? "running" : "held"}
                style={{ animationDuration: `${slide.seconds ?? 0}s`, animationPlayState: running ? "running" : "paused" }}
                onAnimationEnd={() => {
                  if (i === index && index < last) go(index + 1);
                }}
              />
            </li>
          ))}
        </ol>
        <div className="wr-story__controls">
          <span className="wr-story__count">
            {index + 1} / {slides.length}
          </span>
          {updatedAt && (
            <span className="wr-story__freshness" data-state={final ? "final" : "live"}>
              {final ? "Final" : "Live"} · updated {updatedAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}
            </span>
          )}
          {current.seconds !== null && !reduced && (
            <button type="button" className="wr-story__btn" onClick={() => setPaused((value) => !value)} aria-pressed={paused}>
              {paused ? "Play" : "Pause"}
            </button>
          )}
          <button type="button" className="wr-story__btn" onClick={() => go(index - 1)} disabled={index === 0}>
            Back
          </button>
          <button type="button" className="wr-story__btn" onClick={() => go(index + 1)} disabled={index === last}>
            Next
          </button>
          {index < last && (
            <button type="button" className="wr-story__btn" onClick={() => go(last)}>
              Skip to card
            </button>
          )}
          <a className="wr-story__btn" href={closeHref}>
            {closeLabel}
          </a>
        </div>
      </div>
      <p className="wr-visually-hidden" aria-live="polite">
        Slide {index + 1} of {slides.length}: {current.label}
      </p>
      <div className="wr-story__stage" onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
        {slides.map((slide, i) => (
          <div
            key={slide.id}
            className="wr-frame wr-story__slide"
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${slides.length}: ${slide.label}`}
            hidden={i !== index}
          >
            {slide.node}
          </div>
        ))}
      </div>
    </div>
  );
}
