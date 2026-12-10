/**
 * Brush strokes as SVG path data, for marking words and building the error pages. Each stroke is a wobbling polyline that the
 * caller draws with a round cap and a thick stroke; a dry-brush filter then breaks its edges up. Pure maths, no DOM, and
 * seeded, so the same mark comes out the same on the server and in the browser.
 */
export const BRUSH_KINDS = ["swipe", "ring"] as const;
export type BrushKind = (typeof BRUSH_KINDS)[number];

export type Stroke = { d: string; width: number };

function rng(seed: number) {
  let a = seed * 2654435761 + 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n: number) => Math.round(n * 10) / 10;

/** A hand-drawn line: straight from a to b, pushed sideways by two slow sine waves of random phase. */
function line(x0: number, y0: number, x1: number, y1: number, wobble: number, rand: () => number, steps = 28): string {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const p1 = rand() * 6.28;
  const p2 = rand() * 6.28;
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const w = wobble * (0.65 * Math.sin(t * 5 + p1) + 0.35 * Math.sin(t * 11 + p2));
    d += `${i === 0 ? "M" : "L"}${f(x0 + dx * t + nx * w)} ${f(y0 + dy * t + ny * w)} `;
  }
  return d.trim();
}

/** An elliptical loop that overshoots where it started, like a pen that goes round once and a bit. */
function loop(cx: number, cy: number, rx: number, ry: number, turns: number, start: number, rand: () => number): string {
  const steps = 64;
  const p = rand() * 6.28;
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const a = start + (turns * 6.2832 * i) / steps;
    const k = 1 + 0.025 * Math.sin(a * 3 + p) + (0.035 * i) / steps; // drifts outward as it goes round
    d += `${i === 0 ? "M" : "L"}${f(cx + Math.cos(a) * rx * k)} ${f(cy + Math.sin(a) * ry * k)} `;
  }
  return d.trim();
}

export function brushStrokes(kind: BrushKind, w: number, h: number, seed: number): Stroke[] {
  const r = rng(seed);
  switch (kind) {
    case "swipe": {
      // Six strokes, each its own pull of the brush: they stagger in length and width and lean a little this way and that,
      // so the edges stay ragged and the gaps between them show as scratches.
      const rows = [0.22, 0.34, 0.46, 0.58, 0.7, 0.82];
      const widths = [0.17, 0.21, 0.24, 0.19, 0.23, 0.16];
      return rows.map((y, i) => {
        const lean = (i % 2 === 0 ? 1 : -1) * h * (0.05 + r() * 0.07);
        const x0 = (-0.06 + r() * 0.14) * w;
        const x1 = (0.86 + r() * 0.2) * w;
        return { d: line(x0, y * h - lean, x1, y * h + lean, h * 0.05, r), width: h * widths[i] };
      });
    }
    case "ring": {
      // Three goes round, not quite the same size, each overshooting where it began.
      const pad = Math.max(10, Math.min(w, h) * 0.07);
      const rx = w / 2 + pad;
      const ry = h / 2 + pad;
      const base = Math.max(2.5, Math.min(w, h) * 0.013);
      return [
        { d: loop(w / 2, h / 2, rx, ry, 1.12, -1.9, r), width: base * 1.5 },
        { d: loop(w / 2, h / 2, rx * 0.965, ry * 0.94, 1.05, -2.6, r), width: base },
        { d: loop(w / 2, h / 2, rx * 1.03, ry * 1.08, 0.8, -0.9, r), width: base * 0.8 },
      ];
    }
  }
}
