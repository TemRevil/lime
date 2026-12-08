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
  const pts: Point[] = [];
  const half = Math.PI / 2;
  corner(w - r, r, r, -half, 0, pts); // top-right (the top edge runs straight into it from the first corner)

  // Right edge, top to bottom: straight, except where the blob's field reaches it.
  const reach = blob ? blob.r + smooth : 0;
  for (let y = r + ROW_STEP; y < h - r; y += ROW_STEP) {
    if (!blob || Math.abs(y - blob.y) > reach) {
      // Only the ends of a straight run are needed; the polygon is straight in between.
      const prev = pts[pts.length - 1];
      const nearBlob = blob && Math.abs(y + ROW_STEP - blob.y) <= reach;
      const afterBlob = blob && Math.abs(prev[1] - blob.y) <= reach;
      if (nearBlob || afterBlob) pts.push([w, y]);
      continue;
    }
    // Bisect for the outline's rightmost point on this row.
    let lo = w - 1;
    let hi = Math.max(w, blob.x) + reach + 1;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      const d = smoothMin(boxDistance(mid, y, w, h, r), Math.hypot(mid - blob.x, y - blob.y) - blob.r, smooth);
      if (d < 0) lo = mid;
      else hi = mid;
    }
    pts.push([Math.max(w, lo), y]);
  }

  corner(w - r, h - r, r, 0, half, pts); // bottom-right
  corner(r, h - r, r, half, Math.PI, pts); // bottom-left
  corner(r, r, r, Math.PI, Math.PI * 1.5, pts); // top-left
  return pts;
}
