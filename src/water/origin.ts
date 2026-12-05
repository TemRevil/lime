/**
 * Where the water enters, as fractions of the viewport (y = 0 is the top edge). The source is a line along the
 * frame edge: `axis` is the direction that line runs in ("h" along the top or bottom edge, "v" along the left or right).
 */
export type Origin = { x: number; y: number; axis: "h" | "v" };

/** The point on the viewport's nearest edge to the cursor: the waves start at the frame, not at the cursor. */
export function nearestEdgeOrigin(cursor: { x: number; y: number }, w: number, h: number): Origin {
  const x = Math.min(w, Math.max(0, cursor.x));
  const y = Math.min(h, Math.max(0, cursor.y));
  const edges = [
    { d: x, origin: { x: 0, y: y / h, axis: "v" } as Origin },
    { d: w - x, origin: { x: 1, y: y / h, axis: "v" } as Origin },
    { d: y, origin: { x: x / w, y: 0, axis: "h" } as Origin },
    { d: h - y, origin: { x: x / w, y: 1, axis: "h" } as Origin },
  ];
  return edges.reduce((best, e) => (e.d < best.d ? e : best)).origin;
}
