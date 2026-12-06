/**
 * The dock's glow, as a shape: a soft lime band that hugs the bottom edge of the screen, fullest in the middle and
 * thinning to nothing at its ends, with a rise under the selected icon that reaches up toward it.
 * All sizes are in CSS pixels; `d` is the distance up from the bottom edge, `x` the distance from the canvas's left.
 */
export const GLOW = {
  /** How far up the resting band reaches. */
  base: 38,
  /** How far up the rise under the selected icon reaches. */
  reach: 112,
  /** Half-width of the rise. */
  sigma: 42,
  /** How far in from each end the rise is faded out, so it never touches the sides. */
  edge: 26,
} as const;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smoothstep = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
/** 1 at the bottom edge, easing to 0 at `height`. */
const falloff = (d: number, height: number) => {
  const t = d / height;
  return t >= 1 ? 0 : Math.pow(1 - t, 1.5);
};

/**
 * Opacity (0-1) of the glow at (x, d) on a canvas `w` wide, with the rise centred at `cx`.
 * `lift` is how far the rise is pushed up (0 = drawn back into the band, 1 = reaching its icon).
 */
export function glowAlpha(x: number, d: number, w: number, cx: number, lift = 1, p = GLOW): number {
  const envelope = Math.pow(Math.sin(Math.PI * clamp01(x / w)), 1.4);
  const dx = (x - cx) / p.sigma;
  const rise = Math.exp(-dx * dx) * smoothstep(Math.min(x, w - x) / p.edge);
  const height = p.reach * lift;
  const pushed = height > 0 ? rise * lift * falloff(d, height) : 0;
  return Math.min(1, 1.05 * envelope * falloff(d, p.base) + 0.85 * pushed);
}

/** One step of a critically damped spring: eases toward `target` and never overshoots. */
export function springStep(s: { x: number; v: number }, target: number, dt: number, stiffness = 70) {
  const damping = 2 * Math.sqrt(stiffness);
  const dtc = Math.min(dt, 1 / 30);
  const v = s.v + (stiffness * (target - s.x) - damping * s.v) * dtc;
  return { x: s.x + v * dtc, v };
}
