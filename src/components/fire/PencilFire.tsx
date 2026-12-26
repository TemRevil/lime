"use client";

import { useEffect, useRef } from "react";
import { drawFire, FIRE_BOX, FIRE_DRAWINGS, FIRE_FPS, type PencilStroke } from "@/lib/pencilFire";

/** Drawn at up to this many pixels a CSS pixel. */
const MAX_RATIO = 2;
const GRAIN = 256;

/**
 * The tooth of the paper: pencil catches on its high spots and skips the rest. It belongs to the paper, so it stays still
 * while the drawings change.
 */
function paperGrain(): HTMLCanvasElement {
  const tile = document.createElement("canvas");
  tile.width = tile.height = GRAIN;
  const ctx = tile.getContext("2d")!;
  const image = ctx.createImageData(GRAIN, GRAIN);
  let seed = 9;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rough = Float32Array.from({ length: GRAIN * GRAIN }, next);
  const at = (x: number, y: number) => rough[((y + GRAIN) % GRAIN) * GRAIN + ((x + GRAIN) % GRAIN)];
  for (let y = 0; y < GRAIN; y++) {
    for (let x = 0; x < GRAIN; x++) {
      const v = at(x, y) * 0.5 + (at(x + 1, y) + at(x, y + 1) + at(x - 1, y) + at(x, y - 1)) * 0.125;
      image.data[(y * GRAIN + x) * 4 + 3] = Math.min(255, Math.max(0, (v - 0.47) * 1500));
    }
  }
  ctx.putImageData(image, 0, 0);
  return tile;
}

/** Pressed in the middle, lifted at both ends. */
function pull(ctx: CanvasRenderingContext2D, { points, width, dark }: PencilStroke) {
  const last = points.length - 1;
  for (let i = 0; i < last; i++) {
    const t = (i + 0.5) / last;
    const press = Math.min(1, 0.35 + 2.6 * t * (1 - t) + 0.15 * (1 - t));
    const [a, b] = [points[i], points[i + 1]];
    const [before, after] = [points[Math.max(0, i - 1)], points[Math.min(last, i + 2)]];
    ctx.globalAlpha = dark * press;
    ctx.lineWidth = width * (0.6 + 0.4 * press);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.bezierCurveTo(a[0] + (b[0] - before[0]) / 6, a[1] + (b[1] - before[1]) / 6, b[0] - (after[0] - a[0]) / 6, b[1] - (after[1] - a[1]) / 6, b[0], b[1]);
    ctx.stroke();
  }
}

/**
 * The flame of a streak, drawn in pencil fifteen times a second (`lib/pencilFire.ts`). It burns only while its section is
 * the one shown and on screen; `lit={false}` and reduced motion leave one still drawing.
 */
export function PencilFire({ lit = true, className }: { lit?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = ref.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const section = el.closest<HTMLElement>("[data-active]");
    const grain = ctx.createPattern(paperGrain(), "repeat")!;
    const ink = getComputedStyle(el).color;
    let onScreen = true;
    let frame = 0;
    let shown = -1;

    const draw = (n: number) => {
      const ratio = Math.min(window.devicePixelRatio || 1, MAX_RATIO);
      const [w, h] = [Math.round(el.clientWidth * ratio), Math.round(el.clientHeight * ratio)];
      if (!w || !h) return;
      if (el.width !== w || el.height !== h) [el.width, el.height] = [w, h];
      const scale = Math.min(w / FIRE_BOX.width, h / FIRE_BOX.height);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, w, h);
      ctx.setTransform(scale, 0, 0, scale, (w - FIRE_BOX.width * scale) / 2, h - FIRE_BOX.height * scale);
      ctx.strokeStyle = ink;
      ctx.lineCap = "butt";
      for (const stroke of drawFire(n)) pull(ctx, stroke);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = 0.62;
      ctx.fillStyle = grain;
      ctx.fillRect(0, 0, w, h);
      shown = n;
      el.dataset.drawing = String(n);
    };

    const burning = () => lit && !calm.matches && onScreen && section?.dataset.active !== "false" && !document.hidden;
    const tick = (now: number) => {
      const n = Math.floor((now / 1000) * FIRE_FPS) % FIRE_DRAWINGS;
      if (n !== shown) draw(n);
      frame = burning() ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => {
      if (!frame && burning()) frame = requestAnimationFrame(tick);
    };

    draw(0);
    wake();
    const seen = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      wake();
    });
    seen.observe(el);
    const sized = new ResizeObserver(() => draw(Math.max(0, shown)));
    sized.observe(el);
    const watched = new MutationObserver(wake);
    if (section) watched.observe(section, { attributes: true, attributeFilter: ["data-active"] });
    calm.addEventListener("change", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      sized.disconnect();
      watched.disconnect();
      calm.removeEventListener("change", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [lit]);

  return <canvas ref={ref} className={className} data-fire={lit ? "lit" : "out"} aria-hidden="true" />;
}
