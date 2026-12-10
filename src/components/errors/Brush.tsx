"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { brushStrokes, type BrushKind } from "@/lib/brush";
import styles from "./brush.module.css";

/**
 * The two brushes. "paint" is a loaded brush: mostly solid, a few streaks, a frayed edge (for the accent, which needs body to read
 * on the page colour). "wet" is the same for ink: ragged strokes with scratches in them. Defined once per screen.
 */
export function BrushFilters() {
  // userSpaceOnUse: a flat stroke has almost no height of its own, and a filter sized to its outline would clip it to a hair.
  const region = { filterUnits: "userSpaceOnUse" as const, x: -400, y: -400, width: 6000, height: 3000, colorInterpolationFilters: "sRGB" as const };
  return (
    <svg width="0" height="0" className={styles.defs} aria-hidden="true" focusable="false">
      <filter id="brush-paint" {...region}>
        <feTurbulence type="fractalNoise" baseFrequency="0.004 0.75" numOctaves="2" seed="7" result="streaks" />
        <feColorMatrix in="streaks" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  7.5 0 0 0 -2.7" result="bristles" />
        <feComposite in="SourceGraphic" in2="bristles" operator="in" result="paint" />
        <feTurbulence type="turbulence" baseFrequency="0.07" numOctaves="3" seed="3" result="fray" />
        <feDisplacementMap in="paint" in2="fray" scale="11" xChannelSelector="R" yChannelSelector="G" />
      </filter>
      <filter id="brush-wet" {...region}>
        <feTurbulence type="fractalNoise" baseFrequency="0.01 0.85" numOctaves="2" seed="2" result="streaks" />
        <feColorMatrix in="streaks" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  7 0 0 0 -2.4" result="bristles" />
        <feComposite in="SourceGraphic" in2="bristles" operator="in" result="scratched" />
        <feTurbulence type="turbulence" baseFrequency="0.06" numOctaves="3" seed="5" result="fray" />
        <feDisplacementMap in="scratched" in2="fray" scale="9" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}

type Size = { w: number; h: number };

/**
 * A brush stroke over the box it sits in (its nearest positioned parent): measured, drawn as strokes, and painted in by a
 * CSS animation that hides the ink only at its first frame, so one that never runs is simply painted. Without script there
 * is nothing, and the page reads the same without it.
 */
export function Brush({
  kind,
  brush = "paint",
  color = "var(--ink)",
  seed = 1,
  delay = 0,
  duration,
  className,
}: {
  kind: BrushKind;
  brush?: "paint" | "wet";
  color?: string;
  seed?: number;
  delay?: number;
  /** Seconds to paint in; the default is quick, a long drag can be slow. */
  duration?: number;
  className?: string;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState<Size | null>(null);

  useEffect(() => {
    const parent = ref.current?.parentElement;
    if (!parent) return;
    const measure = () => setSize({ w: parent.offsetWidth, h: parent.offsetHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(parent);
    return () => ro.disconnect();
  }, []);

  const strokes = size && size.w > 0 && size.h > 0 ? brushStrokes(kind, size.w, size.h, seed) : [];

  return (
    <svg
      ref={ref}
      className={[styles.brush, className].filter(Boolean).join(" ")}
      width={size?.w ?? 0}
      height={size?.h ?? 0}
      viewBox={size ? `0 0 ${size.w} ${size.h}` : undefined}
      style={{ "--delay": `${delay}s`, ...(duration ? { "--dur": `${duration}s` } : null) } as CSSProperties}
      aria-hidden="true"
      focusable="false"
      data-brush={kind}
    >
      <g filter={`url(#brush-${brush})`}>
        {strokes.map((s, i) => (
          <path
            key={i}
            d={s.d}
            pathLength={1}
            stroke={color}
            strokeWidth={s.width}
            style={{ "--i": i } as CSSProperties}
          />
        ))}
      </g>
    </svg>
  );
}

/** Words with a brush stroke on them. */
export function Marked({ kind, brush, color, seed, delay, duration, children }: React.ComponentProps<typeof Brush> & { children: ReactNode }) {
  return (
    <span className={styles.marked}>
      <span className={styles.words}>{children}</span>
      <Brush kind={kind} brush={brush} color={color} seed={seed} delay={delay} duration={duration} />
    </span>
  );
}
