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
 * rise that glides (a damped spring, no fade) to whichever icon is current.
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
    let state: { x: number; v: number } | null = null;
    let image: ImageData | null = null;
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

    const paint = (cx: number) => {
      if (!image) return;
      const data = image.data;
      for (let y = 0; y < HEIGHT; y++) {
        const d = HEIGHT - 1 - y + 0.5;
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          data[i] = r;
          data[i + 1] = g;
          data[i + 2] = b;
          data[i + 3] = glowAlpha(x + 0.5, d, width, cx) * 255;
        }
      }
      ctx.putImageData(image, 0, 0);
    };

    const tick = (now: number) => {
      frame = 0;
      const to = centreOf(target.current);
      state = springStep(state ?? { x: to, v: 0 }, to, last ? (now - last) / 1000 : 1 / 60);
      last = now;
      paint(state.x);
      if (Math.abs(to - state.x) > 0.05 || Math.abs(state.v) > 0.5) frame = requestAnimationFrame(tick);
      else last = 0;
    };

    const run = () => {
      measure();
      const to = centreOf(target.current);
      if (reduced || !state) {
        state = { x: to, v: 0 };
        paint(to);
      } else if (!frame) {
        frame = requestAnimationFrame(tick);
      }
    };
    redraw.current = run;
    run();

    const ro = new ResizeObserver(() => {
      state = null;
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
