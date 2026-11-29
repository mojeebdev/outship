"use client";

// Motion for the Wrapped slides: a count-up and a "reveal when visible" flag
// that CSS animations key off. Transforms and opacity only. Reduced motion
// shows the final state at once.

import { useEffect, useRef, useState, type ReactNode } from "react";

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function useInView<T extends Element>(): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, inView];
}

/** Marks its subtree `data-visible="true"` the first time it scrolls into view. */
export function Reveal({ className, children }: { className?: string; children: ReactNode }) {
  const [ref, inView] = useInView<HTMLDivElement>();
  return (
    <div ref={ref} className={className} data-visible={inView ? "true" : "false"}>
      {children}
    </div>
  );
}

/** Counts from 0 to `value` once visible. The real number is always in the accessible text. */
export function CountUp({ value, duration = 1400, suffix = "" }: { value: number; duration?: number; suffix?: string }) {
  const [ref, inView] = useInView<HTMLSpanElement>();
  const digits = useRef<HTMLSpanElement>(null);
  const final = `${value.toLocaleString("en-US")}${suffix}`;
  // The server renders the real number, so it's right without JavaScript.
  // Once visible, the digits are rewritten frame by frame (no React state),
  // ending on the same real number.
  useEffect(() => {
    const node = digits.current;
    if (!inView || !node || prefersReducedMotion() || value <= 0) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      node.textContent = `${Math.round(value * eased).toLocaleString("en-US")}${suffix}`;
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      node.textContent = final;
    };
  }, [inView, value, duration, suffix, final]);
  return (
    <span ref={ref} aria-label={final}>
      <span ref={digits} aria-hidden="true">
        {final}
      </span>
    </span>
  );
}
