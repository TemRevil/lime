"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * The hero shot's scroll tilt, in the reference page's measure: as the shot
 * rises through the viewport (`--tilt` 14deg, 6deg on a phone) it flattens
 * and grows from scale .94 to 1, over the top 90% of the window height.
 * Driven by `--tilt`/`--sc` custom properties the CSS applies; under reduced
 * motion it sets them flat once and never listens. The scroll listener is
 * rAF-throttled, and the properties are set on the element itself so React
 * re-renders never fight the scroll loop.
 */
export function HeroShot({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window.matchMedia !== "function") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    // The 720px tilt breakpoint mirrors the small-screen block in
    // project-page.module.css; change them together.
    const small = window.matchMedia("(max-width: 720px)");
    let frame = 0;

    const update = () => {
      frame = 0;
      if (reduced.matches) {
        el.style.setProperty("--tilt", "0deg");
        el.style.setProperty("--sc", "1");
        return;
      }
      const progress = Math.max(
        0,
        Math.min(1, (window.innerHeight - el.getBoundingClientRect().top) / (window.innerHeight * 0.9)),
      );
      const max = small.matches ? 6 : 14;
      el.style.setProperty("--tilt", `${(max * (1 - progress)).toFixed(2)}deg`);
      el.style.setProperty("--sc", (0.94 + 0.06 * progress).toFixed(3));
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    // Flipping the OS reduced-motion setting (or resizing past the small
    // breakpoint) re-tilts at once, not just on the next scroll.
    reduced.addEventListener("change", schedule);
    small.addEventListener("change", schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      reduced.removeEventListener("change", schedule);
      small.removeEventListener("change", schedule);
    };
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
