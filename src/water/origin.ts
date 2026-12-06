/**
 * Where the water enters, as fractions of the viewport (y = 0 is the top edge). The source is a line along the
 * frame edge: `axis` is the direction that line runs in ("h" along the top or bottom edge).
 */
export type Origin = { x: number; y: number; axis: "h" | "v" };

/**
 * The edge is fixed by the scroll direction (down: bottom edge, up: top edge); only the position along that edge
 * follows the cursor's x. With no cursor seen yet the wave starts mid-edge.
 */
export function edgeOrigin(direction: 1 | -1, cursor: { x: number; y: number } | null, w: number): Origin {
  const x = cursor ? Math.min(1, Math.max(0, cursor.x / w)) : 0.5;
  return { x, y: direction === 1 ? 1 : 0, axis: "h" };
}
