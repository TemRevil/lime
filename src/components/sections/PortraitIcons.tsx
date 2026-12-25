"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { Doodle, DoodleFilter } from "@/components/doodle/Doodle";
import { PORTRAIT_ICONS, follow } from "@/lib/portraitIcons";
import styles from "./portraitIcons.module.css";

const FOLLOWS = "(pointer: fine) and (prefers-reduced-motion: no-preference)";

/**
 * Hand-drawn icons floating around the portrait: each draws itself, then rises and falls at its own pace and goes a
 * little with the pointer, some with it and some against it, which gives them depth. The box matches the picture as it
 * is drawn, not its frame, so the places in `lib/portraitIcons.ts` hold at every screen size.
 */
export function PortraitIcons({ draw }: { /** False behind the loader; the icons draw themselves once it leaves. */ draw: boolean }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    const media = window.matchMedia(FOLLOWS);
    if (!el) return;
    let frame = 0;
    let last = 0;
    const at = { x: 0, y: 0 };
    const to = { x: 0, y: 0 };

    const place = () => {
      el.style.setProperty("--px", at.x.toFixed(4));
      el.style.setProperty("--py", at.y.toFixed(4));
    };
    // Runs only while the icons are still on their way.
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      at.x = follow(at.x, to.x, dt);
      at.y = follow(at.y, to.y, dt);
      const there = Math.abs(to.x - at.x) + Math.abs(to.y - at.y) < 0.001;
      if (there) Object.assign(at, to);
      place();
      frame = there ? 0 : requestAnimationFrame(step);
    };
    const go = (x: number, y: number) => {
      to.x = x;
      to.y = y;
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    };
    const onMove = (e: PointerEvent) => {
      if (!media.matches || e.pointerType === "touch" || el.closest("[inert]")) return;
      go(e.clientX / window.innerWidth - 0.5, e.clientY / window.innerHeight - 0.5);
    };
    const onChange = () => {
      if (!media.matches) go(0, 0);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    media.addEventListener("change", onChange);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      media.removeEventListener("change", onChange);
    };
  }, []);

  return (
    <div ref={box} className={styles.around} data-portrait-icons data-draw={draw} aria-hidden="true">
      <DoodleFilter />
      {PORTRAIT_ICONS.map((icon, i) => (
        <span
          key={icon.name}
          className={styles.place}
          style={
            {
              "--x": `${icon.wide.x}%`,
              "--y": `${icon.wide.y}%`,
              "--nx": `${icon.narrow.x}%`,
              "--ny": `${icon.narrow.y}%`,
              "--depth": `${icon.depth}px`,
              "--bob": `${icon.bob}s`,
              "--lean": `${icon.lean}deg`,
            } as CSSProperties
          }
        >
          <span className={styles.bob}>
            <Doodle name={icon.name} delay={0.5 + i * 0.15} />
          </span>
        </span>
      ))}
    </div>
  );
}
