"use client";

import { useEffect, useRef } from "react";

export type Parts = Record<string, SVGElement>;

/**
 * Drives a drawn figure. `tick(t, parts)` is handed the seconds since the figure appeared and every element marked
 * `data-p="name"`, and sets their transforms for that moment: a figure is a function of time, so it can be any shape of
 * motion. It runs only while the figure is on screen and the tab is visible; under reduced motion it is drawn once, at rest.
 * `tick` must be a stable (module-level) function.
 */
export function useFigure(tick: (t: number, parts: Parts) => void, rest = 0) {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const parts: Parts = {};
    svg.querySelectorAll<SVGElement>("[data-p]").forEach((el) => {
      parts[el.dataset.p!] = el;
    });
    tick(rest, parts);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let visible = true;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    io.observe(svg);
    const start = performance.now();
    let raf = requestAnimationFrame(function frame(now) {
      raf = requestAnimationFrame(frame);
      if (visible && !document.hidden) tick((now - start) / 1000, parts);
    });
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [tick, rest]);

  return ref;
}

/** Sets a part's transform to a translation (px) and a rotation (degrees about the part's own origin). */
export function place(el: SVGElement | undefined, x: number, y: number, deg = 0) {
  el?.setAttribute("transform", deg ? `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${deg.toFixed(2)})` : `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
}

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
export const smooth = (n: number) => {
  const t = clamp01(n);
  return t * t * (3 - 2 * t);
};
/** A cheap deterministic 0..1 hash of two integers. */
export function hash(a: number, b: number) {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
