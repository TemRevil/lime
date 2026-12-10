/** Isometric drawing helpers for the error pages' figures. x runs right and down, y left and down, z straight up. Pure maths. */
export type Pt = [number, number];

const COS = Math.cos(Math.PI / 6);

export function iso(x: number, y: number, z: number, s = 1): Pt {
  return [(x - y) * COS * s, (x + y) * 0.5 * s - z * s];
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Points as an SVG `points` string. */
export function poly(points: Pt[]): string {
  return points.map(([x, y]) => `${r2(x)},${r2(y)}`).join(" ");
}

/** The three faces you can see of a box at (x, y, z) with size w (along x), d (along y) and h (up). */
export function box(x: number, y: number, z: number, w: number, d: number, h: number, s = 1) {
  const p = (dx: number, dy: number, dz: number) => iso(x + dx, y + dy, z + dz, s);
  return {
    top: poly([p(0, 0, h), p(w, 0, h), p(w, d, h), p(0, d, h)]),
    left: poly([p(0, d, h), p(w, d, h), p(w, d, 0), p(0, d, 0)]), // the face along x, towards the viewer on the left
    right: poly([p(w, 0, h), p(w, d, h), p(w, d, 0), p(w, 0, 0)]), // the face along y, towards the viewer on the right
  };
}

/**
 * The SVG matrix that lays a flat drawing on one of the box's planes: draw in the plane's own units, then
 * `transform="matrix(...)"`. "xz" is the face along x (its u axis follows x, v points up); "yz" along y; "xy" the floor.
 */
export function planeMatrix(plane: "xz" | "yz" | "xy", s = 1): [number, number, number, number] {
  const ux = iso(1, 0, 0, s);
  const uy = iso(0, 1, 0, s);
  const uz = iso(0, 0, 1, s);
  if (plane === "xz") return [ux[0], ux[1], uz[0], uz[1]];
  if (plane === "yz") return [uy[0], uy[1], uz[0], uz[1]];
  return [ux[0], ux[1], uy[0], uy[1]];
}
