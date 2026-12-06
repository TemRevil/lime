"use client";

import { useEffect, useRef, type RefObject } from "react";
import { glowAlpha, springStep } from "@/lib/glow";

/** How far past the icons the glow's canvas extends on each side (CSS px): a little wider than the dock. */
const MARGIN = 56;
const HEIGHT = 130;

function accentRgb(): [number, number, number] {
  const hex = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim().replace("#", "");
  const n = parseInt(hex.length === 3 ? hex.replace(/./g, "$&$&") : hex, 16);
  return Number.isNaN(n) ? [205, 255, 65] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * The glow under the dock, painted pixel by pixel from `glowAlpha`: a band on the bottom edge of the screen with a
 * rise under the current icon. Changing section pulls the rise back down into the band, moves it while it is low,
 * then pushes it up under the new icon (damped springs, no fade).
 */
export function DockGlow({ list, current, className }: { list: RefObject<HTMLUListElement | null>; current: number; className: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const target = useRef(current);
  const redraw = useRef<(() => void) | null>(null);

  useEffect(() => {
    target.current = current;
    redraw.current?.();
  }, [current]);

  useEffect(() => {
    const el = canvas.current;
    const ul = list.current;
    const ctx = el?.getContext("2d");
    if (!el || !ul || !ctx) return;

    const [r, g, b] = accentRgb();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let left = 0; // the canvas's left edge, in the list's coordinates
    let cx = 0; // where the rise currently stands
    let lift = { x: 1, v: 0 }; // how far it is pushed up
    let image: ImageData | null = null;
    let started = false;
    let frame = 0;
    let last = 0;

    const centreOf = (i: number) => {
      const li = ul.querySelectorAll<HTMLElement>("li:not([aria-hidden])")[i];
      if (!li) return width / 2;
      const a = li.getBoundingClientRect();
      const base = ul.getBoundingClientRect();
      return a.left - base.left + a.width / 2 - left;
    };

    const measure = () => {
      const w = Math.round(ul.getBoundingClientRect().width + MARGIN * 2);
      left = -MARGIN;
      if (w !== width) {
        width = w;
        el.width = width;
        el.height = HEIGHT;
        el.style.width = `${width}px`;
        el.style.height = `${HEIGHT}px`;
        el.style.marginLeft = `${-width / 2}px`;
        image = ctx.createImageData(width, HEIGHT);
      }
    };

    const paint = () => {
      if (!image) return;
      const data = image.data;
      for (let y = 0; y < HEIGHT; y++) {
        const d = HEIGHT - 1 - y + 0.5;
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          data[i] = r;
          data[i + 1] = g;
          data[i + 2] = b;
          data[i + 3] = glowAlpha(x + 0.5, d, width, cx, Math.max(0, Math.min(1, lift.x))) * 255;
        }
      }
      ctx.putImageData(image, 0, 0);
    };

    const tick = (now: number) => {
      frame = 0;
      const dt = last ? (now - last) / 1000 : 1 / 60;
      last = now;
      const to = centreOf(target.current);
      const moving = Math.abs(cx - to) > 0.5;
      // Pull back first (quickly); once the rise is down in the band, move it; then push it up.
      lift = springStep(lift, moving ? 0 : 1, dt, moving ? 420 : 170);
      if (moving && lift.x < 0.04) {
        cx = to;
        lift = { x: Math.max(lift.x, 0), v: 0 };
      }
      paint();
      const settled = !moving && Math.abs(1 - lift.x) < 0.003 && Math.abs(lift.v) < 0.02;
      if (!settled) frame = requestAnimationFrame(tick);
      else {
        lift = { x: 1, v: 0 };
        last = 0;
        paint();
      }
    };

    const run = () => {
      measure();
      const to = centreOf(target.current);
      if (reduced || !started) {
        started = true;
        cx = to;
        lift = { x: 1, v: 0 };
        paint();
      } else if (!frame) {
        frame = requestAnimationFrame(tick);
      }
    };
    redraw.current = run;
    run();

    const ro = new ResizeObserver(() => {
      started = false;
      run();
    });
    ro.observe(ul);
    return () => {
      redraw.current = null;
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, [list]);

  return <canvas ref={canvas} className={className} aria-hidden="true" />;
}
