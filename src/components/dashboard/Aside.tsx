"use client";

import { useEffect, useRef, useState } from "react";
import { DROP, dropTarget, type Box } from "@/lib/drop";
import { springStep } from "@/lib/glow";
import { icons } from "./AsideIcons";
import styles from "./aside.module.css";

const SETTLED = { dist: 0.05, speed: 0.5 };

const NAV = [
  { id: "sections", label: "Sections", icon: icons.sections },
  { id: "projects", label: "Projects", icon: icons.projects },
  { id: "tags", label: "Tags", icon: icons.tags },
  { id: "calendar", label: "Calendar", icon: icons.calendar },
  { id: "settings", label: "Settings", icon: icons.settings },
] as const;

/**
 * The dashboard's floating aside: a rounded white panel that looks like liquid. A drop hides inside it; as the pointer nears,
 * the drop is drawn out toward it and the goo filter fuses the two into one shape with a neck, then it is pulled back in.
 * The button at the top folds the panel to an icon rail and opens it again. Navigation sits above the goo layer, never blurred.
 */
export function Aside() {
  const [open, setOpen] = useState(true);
  const [current, setCurrent] = useState<(typeof NAV)[number]["id"]>("sections");
  const body = useRef<HTMLDivElement>(null);
  const drop = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bodyEl = body.current;
    const dropEl = drop.current;
    if (!bodyEl || !dropEl) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let pointer: { x: number; y: number } | null = null;
    let rect: Box = bodyEl.getBoundingClientRect();
    // The drop's offset from its resting place (the CSS position), so a panel that changes width carries it along.
    let sx = { x: 0, v: 0 };
    let sy = { x: 0, v: 0 };
    let raf = 0;
    let last = 0;

    const home = () => ({ x: rect.right - rect.left - DROP.radius - DROP.inset, y: (rect.bottom - rect.top) / 2 });

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      rect = bodyEl.getBoundingClientRect();
      const h = home();
      const to = pointer ? dropTarget(pointer, rect) : h;
      sx = springStep(sx, to.x - h.x, dt, 140);
      sy = springStep(sy, to.y - h.y, dt, 90);
      dropEl.style.transform = `translate(${sx.x.toFixed(2)}px, ${sy.x.toFixed(2)}px)`;
      const settled =
        Math.abs(sx.x - (to.x - h.x)) < SETTLED.dist &&
        Math.abs(sy.x - (to.y - h.y)) < SETTLED.dist &&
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

    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      pointer = { x: e.clientX, y: e.clientY };
      wake();
    };
    const leave = () => {
      pointer = null;
      wake();
    };
    // The panel folding or opening changes its width: keep the drop's offset right while the width animates.
    const resize = new ResizeObserver(wake);
    resize.observe(bodyEl);
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      resize.disconnect();
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <aside className={styles.aside} data-open={open} aria-label="Dashboard">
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
      <div className={styles.content}>
        <button
          type="button"
          className={`${styles.item} ${styles.toggle}`}
          aria-label={open ? "Hide the aside" : "Open the aside"}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <span className={styles.icon}>{icons.panel}</span>
        </button>
        <nav aria-label="Dashboard sections" className={styles.nav}>
          {NAV.map((n) => (
            <button
              key={n.id}
              type="button"
              className={styles.item}
              aria-label={n.label}
              aria-current={current === n.id ? "page" : undefined}
              onClick={() => setCurrent(n.id)}
            >
              <span className={styles.icon}>{n.icon}</span>
              <span className={styles.label}>{n.label}</span>
            </button>
          ))}
        </nav>
        <button type="button" className={`${styles.item} ${styles.logout}`} aria-label="Log out">
          <span className={styles.icon}>{icons.logout}</span>
          <span className={styles.label}>Log out</span>
        </button>
      </div>
    </aside>
  );
}
