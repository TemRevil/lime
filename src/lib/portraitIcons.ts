import type { DoodleName } from "@/components/doodle/doodles";

/** Centre of an icon in percent of the portrait picture: x along the reading direction, y from the top. */
export type Place = { x: number; y: number };

export type PortraitIcon = {
  name: DoodleName;
  /** Beside the whole figure on the stepped layout. */
  wide: Place;
  /** Around the head on the touch layout, where the picture fills the screen and its sides are cut off. */
  narrow: Place;
  /** How far the icon goes with the pointer, in px across the whole screen; negative goes the other way. */
  depth: number;
  /** Seconds for one rise and fall. */
  bob: number;
  /** Lean at the top of the rise, in degrees. */
  lean: number;
};

/** Hand-drawn icons around the portrait. The places keep clear of the person in both reading directions (tested). */
export const PORTRAIT_ICONS: readonly PortraitIcon[] = [
  { name: "code", wide: { x: 9, y: 9 }, narrow: { x: 21, y: 5.7 }, depth: 26, bob: 6.4, lean: -8 },
  { name: "bulb", wide: { x: 80, y: 5.5 }, narrow: { x: 74, y: 5.7 }, depth: -30, bob: 5.2, lean: 7 },
  { name: "database", wide: { x: -5, y: 32 }, narrow: { x: 18, y: 14.5 }, depth: 20, bob: 7, lean: 6 },
  { name: "bolt", wide: { x: 94, y: 21 }, narrow: { x: 81, y: 14 }, depth: -22, bob: 5.8, lean: -6 },
  { name: "laptop", wide: { x: -15, y: 78 }, narrow: { x: 21, y: 24 }, depth: 30, bob: 6.8, lean: 5 },
  { name: "chip", wide: { x: 100, y: 37.5 }, narrow: { x: 76, y: 24 }, depth: -14, bob: 5.5, lean: -9 },
];

/** Share of the remaining way covered each second, as a rate: about 7% a frame at 60 frames a second. */
const RATE = 4.35;

/** One step of an eased follow toward `target`, the same at any frame rate. */
export function follow(value: number, target: number, dt: number): number {
  return target + (value - target) * Math.exp(-RATE * dt);
}
