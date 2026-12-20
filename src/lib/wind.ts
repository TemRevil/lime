/**
 * The air moving the palm's shadow on the stack section. Pure and seeded by time alone, so it is tested here and the
 * shader (`components/sections/palmShader.ts`) only bends the picture by the numbers it is handed.
 */
export const WIND = {
  /** How far the tips (the far end from the corner the fronds hang from) turn at full strength, in radians. */
  maxAngle: 0.032,
  /** How long a gust takes to run from the base of the fronds to their tips, in seconds. */
  lag: 0.55,
  /** The air rises from still over this long, so the first frame is the still picture it replaces. */
  easeIn: 2.5,
};

const smoothstep = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/**
 * The breeze's strength at `t` seconds, -1..1: mostly leaning one way, a slow swell, a quicker sway on top and gusts
 * that come and go. Frequencies are unrelated, so the pattern does not visibly repeat.
 */
export function windSway(t: number): number {
  if (t <= 0) return 0;
  const lean = 0.32;
  const swell = 0.3 * Math.sin(0.52 * t);
  const sway = 0.2 * Math.sin(1.31 * t + 1.7);
  const gusts = 0.12 * Math.sin(0.21 * t + 0.6) * Math.sin(0.83 * t);
  const shiver = 0.06 * Math.sin(2.3 * t + 0.4);
  const s = (lean + swell + sway + gusts + shiver) * smoothstep(t / WIND.easeIn);
  return Math.min(1, Math.max(-1, s));
}
