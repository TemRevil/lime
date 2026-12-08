"use client";

import { useEffect, useRef } from "react";
import { DROP, dropTarget, type Box } from "@/lib/drop";
import { springStep } from "@/lib/glow";
import styles from "./aside.module.css";

const SETTLED = { dist: 0.05, speed: 0.5 };

/**
 * The dashboard's floating aside: a rounded ink panel that looks like liquid. A drop hides inside it; as the pointer nears,
 * the drop is drawn out toward it and the goo filter fuses the two into one shape with a neck, then it is pulled back in.
 * `children` render above the filtered layer, so content is never blurred.
 */
export function Aside({ children }: { children?: React.ReactNode }) {
  const body = useRef<HTMLDivElement>(null);
  const drop = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bodyEl = body.current;
    const dropEl = drop.current;
    if (!bodyEl || !dropEl) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let pointer: { x: number; y: number } | null = null;
    let rect: Box = bodyEl.getBoundingClientRect();
    let sx = { x: 0, v: 0 };
    let sy = { x: 0, v: 0 };
    let raf = 0;
    let last = 0;

    // Everything below is in panel coordinates; the drop's resting place is the CSS position, and the transform is the offset.
    const rest = () => {
      const w = rect.right - rect.left;
      const h = rect.bottom - rect.top;
      return { x: w - DROP.radius - DROP.inset, y: h / 2 };
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      const home = rest();
      const to = pointer ? dropTarget(pointer, rect) : home;
      sx = springStep(sx, to.x, dt, 140);
      sy = springStep(sy, to.y, dt, 90);
      dropEl.style.transform = `translate(${(sx.x - home.x).toFixed(2)}px, ${(sy.x - home.y).toFixed(2)}px)`;
      const settled =
        Math.abs(sx.x - to.x) < SETTLED.dist &&
        Math.abs(sy.x - to.y) < SETTLED.dist &&
        Math.abs(sx.v) < SETTLED.speed &&
        Math.abs(sy.v) < SETTLED.speed;
      raf = settled ? 0 : requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    const home0 = rest();
    sx = { x: home0.x, v: 0 };
    sy = { x: home0.y, v: 0 };

    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      pointer = { x: e.clientX, y: e.clientY };
      rect = bodyEl.getBoundingClientRect();
      wake();
    };
    const leave = () => {
      pointer = null;
      wake();
    };
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <aside className={styles.aside} aria-label="Dashboard">
      <svg className={styles.filter} aria-hidden="true" focusable="false">
        <defs>
          <filter id="dashboard-goo" x="-20%" y="-5%" width="140%" height="110%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="10" result="blur" />
            <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -7" result="goo" />
            <feBlend in="SourceGraphic" in2="goo" />
          </filter>
        </defs>
      </svg>
      <div className={styles.goo} aria-hidden="true">
        <div ref={body} className={styles.body} />
        <div ref={drop} className={styles.drop} data-drop />
      </div>
      <div className={styles.content}>{children}</div>
    </aside>
  );
}
