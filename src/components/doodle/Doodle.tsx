"use client";

import { useEffect, useRef, useSyncExternalStore, type CSSProperties } from "react";
import { DOODLES, type DoodleName } from "./doodles";
import styles from "./doodle.module.css";

const BOIL = "doodle-boil";
const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/**
 * The filter that makes every doodle line shiver a little, like pencil redrawn each frame: noise displaces the strokes
 * and its seed steps six times a second. Rendered once per screen. Under reduced motion the seed holds still, and it
 * rests while its section is fading out or is not the one shown: every step redraws the filtered lines, which slowed
 * the change of section on a computer without a graphics card.
 */
export function DoodleFilter({
  id = BOIL,
  area = { x: -8, y: -8, width: 64, height: 64 },
}: {
  id?: string;
  /** The drawing's own area plus some room for the shiver; ink outside it is cut off. */
  area?: { x: number; y: number; width: number; height: number };
}) {
  const still = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = svg.current;
    const section = el?.closest<HTMLElement>("section[data-active]");
    if (!el || !section) return;
    const apply = () => {
      if (section.dataset.active === "false" || section.dataset.leaving) el.pauseAnimations();
      else el.unpauseAnimations();
    };
    apply();
    const watch = new MutationObserver(apply);
    watch.observe(section, { attributes: true, attributeFilter: ["data-active", "data-leaving"] });
    return () => watch.disconnect();
  }, []);

  return (
    <svg ref={svg} width="0" height="0" className={styles.defs} aria-hidden="true" focusable="false">
      <filter id={id} filterUnits="userSpaceOnUse" {...area}>
        <feTurbulence type="fractalNoise" baseFrequency="0.055" numOctaves="2" seed="1" result="noise">
          {still ? null : (
            <animate attributeName="seed" values="1;2;3;4;5;6" dur="0.86s" repeatCount="indefinite" calcMode="discrete" />
          )}
        </feTurbulence>
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.6" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}

/**
 * A hand-drawn icon that draws itself stroke by stroke, then keeps its pencil shiver. The draw-in is a CSS animation that
 * only hides the ink at its first frame (`fill-mode: backwards`), so an icon whose animation never runs is simply drawn.
 */
export function Doodle({ name, className, delay = 0 }: { name: DoodleName; className?: string; delay?: number }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={[styles.doodle, className].filter(Boolean).join(" ")}
      style={{ "--d": `${delay}s` } as CSSProperties}
      aria-hidden="true"
      focusable="false"
      data-doodle={name}
    >
      <g filter={`url(#${BOIL})`}>
        {DOODLES[name].map((d, k) => (
          <path key={k} d={d} pathLength={1} style={{ "--k": k } as CSSProperties} />
        ))}
      </g>
    </svg>
  );
}
