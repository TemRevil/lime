import { callStrength } from "./drop";

/**
 * Does the pointer look headed for the fold button on the aside's edge? 0 = no, 1 = clearly. The nub is shown only while this
 * is above zero, so a pointer that is merely over the panel (reading the list, picking a section) never sees it.
 * Pure maths, no DOM.
 */
export const INTENT = {
  /** Outside the panel: how far from the frame the pointer starts to call the nub, px. */
  reach: 150,
  /** Over the panel: how far in from the right edge the pointer can still mean the button, px. */
  band: 56,
  /** Over the panel: speed toward the edge that counts as heading for it, px/s. */
  approach: 120,
  /** Over the panel: below this speed the pointer is resting, px/s. */
  dwellSpeed: 70,
  /** Over the panel: how long it must rest near the edge to mean the button, ms. */
  dwellMs: 200,
  /** Outside the panel: speed away from the frame that counts as leaving, px/s. */
  leaving: 300,
};

export type IntentInput = {
  /** Px past the panel's right edge; negative when the pointer is over the panel. */
  dx: number;
  /** Px above or below the panel (0 beside it). */
  dy: number;
  /** Pointer speed toward the edge, px/s (positive = closing in on it, from either side). */
  toward: number;
  /** Pointer speed, px/s. */
  speed: number;
  /** Ms since the pointer last moved faster than `dwellSpeed`. */
  still: number;
};

export function intent(i: IntentInput, p = INTENT): number {
  if (i.dx >= 0 || i.dy > 0) {
    // Outside the panel (beside it, or above or below it): closing in on the frame calls the nub, in proportion; leaving fast
    // does not.
    if (i.toward < -p.leaving) return 0;
    return callStrength(Math.max(0, i.dx), i.dy, p.reach);
  }
  // Over the panel: only the strip along the edge counts, and only when the pointer is going there or resting there.
  const depth = -i.dx;
  if (depth > p.band) return 0;
  const t = depth / p.band;
  const closeness = 1 - t * t * (3 - 2 * t);
  if (i.toward >= p.approach) return closeness;
  if (i.speed < p.dwellSpeed && i.still >= p.dwellMs) return closeness;
  return 0;
}
