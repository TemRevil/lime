"use client";

import { useEffect } from "react";

const BLUR_PX = 14;
const RISE_PX = 18;
/** A component is fully shown once it has come up past the bottom edge by this share of its height, and at least this share of the screen. */
const ENTRY = 0.75;
const MIN_TRAVEL = 0.25;

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function clear(t: HTMLElement) {
  t.style.opacity = "";
  t.style.filter = "";
  t.style.transform = "";
}

/**
 * Touch layout: each `[data-reveal]` blurs and rises in as it scrolls into view, tied to its scroll position.
 * The state is a function of where the element is, so it can never be shown and then hidden to start over, and a
 * component already on screen is simply shown. Inline styles are cleared once fully shown (and on cleanup), so
 * with no script the content is plain and visible.
 */
export function useScrollReveal(root: React.RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const el = root.current;
    if (!enabled || !el || reducedMotion()) return;

    let frame = 0;
    const touched = new Set<HTMLElement>();

    const update = () => {
      frame = 0;
      const vh = window.innerHeight;
      for (const t of el.querySelectorAll<HTMLElement>("[data-reveal]")) {
        const r = t.getBoundingClientRect();
        const p = Math.min(1, Math.max(0, (vh - r.top) / Math.max(1, r.height * ENTRY, vh * MIN_TRAVEL)));
        if (p >= 1) {
          if (touched.delete(t)) clear(t);
          continue;
        }
        touched.add(t);
        t.style.opacity = String(p);
        t.style.filter = `blur(${(1 - p) * BLUR_PX}px)`;
        t.style.transform = `translateY(${(1 - p) * RISE_PX}px)`;
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update(); // before the first paint after this effect, so nothing is ever drawn shown and then hidden
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    // Components that arrive later (the commit graph) are picked up too.
    const mo = new MutationObserver(schedule);
    mo.observe(el, { childList: true, subtree: true });

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      mo.disconnect();
      touched.forEach(clear);
    };
  }, [root, enabled]);
}
