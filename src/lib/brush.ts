/**
 * Brush strokes as SVG path data, for marking words and building the error pages. Each stroke is a wobbling polyline that the
 * caller draws with a round cap and a thick stroke; a dry-brush filter then breaks its edges up. Pure maths, no DOM, and
 * seeded, so the same mark comes out the same on the server and in the browser.
 */
export const BRUSH_KINDS = ["swipe", "underline", "strike", "ring", "frame", "daub", "cut", "arcs"] as const;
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
      // A wide marker dragged left to right, gone over three times so its edges stagger.
      return [
        { d: line(-0.04 * w, 0.56 * h, 1.03 * w, 0.52 * h, h * 0.04, r), width: h * 0.62 },
        { d: line(-0.02 * w, 0.66 * h, 1.02 * w, 0.62 * h, h * 0.04, r), width: h * 0.46 },
        { d: line(0.01 * w, 0.5 * h, 0.98 * w, 0.56 * h, h * 0.04, r), width: h * 0.4 },
      ];
    }
    case "underline": {
      return [
        { d: line(-0.02 * w, h * 1.0, 1.02 * w, h * 0.97, 2.4, r), width: Math.max(6, h * 0.1) },
        { d: line(0.02 * w, h * 1.06, 0.97 * w, h * 1.03, 2, r), width: Math.max(3.5, h * 0.055) },
      ];
    }
    case "strike": {
      return [
        { d: line(-0.03 * w, 0.6 * h, 1.03 * w, 0.44 * h, h * 0.03, r), width: Math.max(8, h * 0.15) },
        { d: line(0.0 * w, 0.66 * h, 1.0 * w, 0.5 * h, h * 0.03, r), width: Math.max(4, h * 0.08) },
      ];
    }
    case "ring": {
      const pad = Math.max(10, Math.min(w, h) * 0.06);
      const rx = w / 2 + pad;
      const ry = h / 2 + pad;
      return [
        { d: loop(w / 2, h / 2, rx, ry, 1.1, -1.9, r), width: Math.max(6, Math.min(w, h) * 0.022) },
        { d: loop(w / 2, h / 2, rx * 0.985, ry * 0.985, 0.7, -0.6, r), width: Math.max(3, Math.min(w, h) * 0.012) },
      ];
    }
    case "frame": {
      const o = Math.max(8, Math.min(w, h) * 0.05);
      const wd = Math.max(7, Math.min(w, h) * 0.03);
      return [
        { d: line(-o, 0, w + o, o * 0.2, 2.5, r), width: wd },
        { d: line(w, -o, w - o * 0.2, h + o, 2.5, r), width: wd },
        { d: line(w + o, h, -o, h - o * 0.2, 2.5, r), width: wd },
        { d: line(0, h + o, o * 0.2, -o, 2.5, r), width: wd },
      ];
    }
    case "daub": {
      return [
        { d: line(0.05 * w, 0.6 * h, 0.95 * w, 0.56 * h, h * 0.05, r), width: h * 0.78 },
        { d: line(0.1 * w, 0.52 * h, 0.82 * w, 0.58 * h, h * 0.05, r), width: h * 0.5 },
      ];
    }
    case "cut": {
      // A long line with a piece missing: the connection that dropped.
      const y = h / 2;
      return [
        { d: line(0, y, w * 0.46, y + h * 0.1, h * 0.12, r), width: Math.max(5, h * 0.5) },
        { d: line(w * 0.62, y + h * 0.1, w, y, h * 0.12, r), width: Math.max(5, h * 0.5) },
      ];
    }
    case "arcs": {
      // Three waves going out from the left edge, the way a dish sends its signal.
      return [0, 1, 2].map((i) => {
        const rad = h * (0.2 + 0.2 * i);
        const a0 = -0.62 + rand0(r) * 0.04;
        const steps = 30;
        let d = "";
        for (let s = 0; s <= steps; s++) {
          const a = a0 + (1.24 * s) / steps;
          d += `${s === 0 ? "M" : "L"}${f(Math.cos(a) * rad)} ${f(h / 2 + Math.sin(a) * rad)} `;
        }
        return { d: d.trim(), width: Math.max(5, h * 0.035) };
      });
    }
  }
}

function rand0(r: () => number) {
  return r() - 0.5;
}
