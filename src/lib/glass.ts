/**
 * The outline of the dashboard aside: a rounded panel smoothly fused with a round blob on its right edge (a smooth union of
 * two distance fields, so a liquid neck forms where they meet). It is returned as a polygon in panel coordinates (origin at the
 * top-left) and used as the `clip-path` of the glass, so the blur, the rim and the shadow all follow the same liquid shape.
 * Pure maths, no DOM.
 */
export type Blob = { x: number; y: number; r: number };
export type Point = [number, number];

const CORNER_STEPS = 10;
const ROW_STEP = 1.5;

/** Signed distance to a rounded box occupying (0,0)-(w,h). */
function boxDistance(px: number, py: number, w: number, h: number, r: number) {
  const qx = Math.abs(px - w / 2) - (w / 2 - r);
  const qy = Math.abs(py - h / 2) - (h / 2 - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

/** Polynomial smooth minimum: the union of two fields with a fillet of size `k` where they meet. */
function smoothMin(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
}

function corner(cx: number, cy: number, r: number, from: number, to: number, out: Point[]) {
  for (let i = 0; i <= CORNER_STEPS; i++) {
    const a = from + ((to - from) * i) / CORNER_STEPS;
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
}

export function glassOutline(w: number, h: number, r: number, blob: Blob | null, smooth: number): Point[] {
  const half = Math.PI / 2;
  const reach = blob ? blob.r + smooth : 0;
  // Rows the blob can touch. The panel's own right corners count: a blob level with one must fuse with the arc, not stop at it.
  const touched = (y: number) => !!blob && Math.abs(y - blob.y) <= reach + 2 * ROW_STEP;

  const top: Point[] = [];
  const bottom: Point[] = [];
  corner(w - r, r, r, -half, 0, top);
  corner(w - r, h - r, r, 0, half, bottom);

  // The right side, top to bottom: the corner arcs and straight run as they are, except on the rows the blob reaches,
  // where each row is the field's own boundary (bisected), whatever part of the panel it falls on.
  const right: Point[] = [...top, ...bottom].filter((p) => !touched(p[1]));
  if (blob) {
    for (let y = ROW_STEP; y < h; y += ROW_STEP) {
      if (!touched(y)) continue;
      const field = (x: number) =>
        smoothMin(boxDistance(x, y, w, h, r), Math.hypot(x - blob.x, y - blob.y) - blob.r, smooth);
      let lo = w / 2;
      if (field(lo) >= 0) continue; // outside the union on this row (the very top and bottom edge)
      let hi = Math.max(w, blob.x) + reach + 1;
      for (let i = 0; i < 22; i++) {
        const mid = (lo + hi) / 2;
        if (field(mid) < 0) lo = mid;
        else hi = mid;
      }
      right.push([lo, y]);
    }
  }
  right.sort((a, b) => a[1] - b[1]);

  const pts: Point[] = right;
  corner(r, h - r, r, half, Math.PI, pts); // bottom-left
  corner(r, r, r, Math.PI, Math.PI * 1.5, pts); // top-left
  return pts;
}
