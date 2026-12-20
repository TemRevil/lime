/**
 * Whether the page is still enough to snapshot a section for the water: no entrance or exit is running.
 * Ambient loops (the stack's floating logos) never finish, so they are left out; counting them would hold the
 * snapshot warm-up back forever and push every snapshot into the moment a step starts.
 */
export function pageIsQuiet(animations: readonly Animation[]): boolean {
  return animations.every((a) => a.effect?.getTiming().iterations === Infinity);
}
