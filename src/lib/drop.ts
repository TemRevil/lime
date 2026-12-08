/**
 * The drop on the dashboard aside: a blob that sits on the panel's edge as a nub (it is the fold button) and is drawn out
 * toward the pointer. Run through the goo filter, the panel and the blob fuse into one liquid shape with a neck between them.
 * Pure shape maths, no DOM.
 */
export const DROP = {
  /** Blob radius, px. */
  radius: 26,
  /** How far from the panel the pointer still calls the drop, px. */
  reach: 170,
  /** How far past the panel's edge the blob's centre goes when the pointer is on the panel, px. */
  bulge: 18,
  /** How far past the panel's edge the blob's centre rests, px. */
  peek: 4,
  /** Keeps the blob off the panel's rounded corners, px. */
  margin: 8,
};

/** 1 on or beside the panel, easing to 0 at `reach`. `dx` is the gap past the panel's right edge, `dy` above or below it. */
export function callStrength(dx: number, dy: number, reach: number): number {
  const d = Math.hypot(Math.max(0, dx), Math.max(0, dy));
  const t = Math.min(1, d / reach);
  return 1 - t * t * (3 - 2 * t);
}

export type Box = { left: number; right: number; top: number; bottom: number };

/** Where the blob's centre should be, in panel coordinates (origin at the panel's top-left). */
export function dropTarget(pointer: { x: number; y: number }, panel: Box, p = DROP): { x: number; y: number } {
  const width = panel.right - panel.left;
  const height = panel.bottom - panel.top;
  const dy = Math.max(0, panel.top - pointer.y, pointer.y - panel.bottom);
  const s = callStrength(pointer.x - panel.right, dy, p.reach);
  const rest = width + p.peek;
  const lo = p.radius + p.margin;
  const hi = height - p.radius - p.margin;
  const mid = height / 2;
  const follow = Math.min(hi, Math.max(lo, pointer.y - panel.top));
  return {
    x: rest + s * (width + p.bulge - rest),
    y: mid + s * (follow - mid),
  };
}
