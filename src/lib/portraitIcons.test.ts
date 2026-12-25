import { describe, expect, it } from "vitest";
import { PORTRAIT_ICONS, follow } from "./portraitIcons";

/** The person in `public/portrait.webp`: at each height (share of the picture), where they start and end across it. */
const SILHOUETTE: readonly [y: number, from: number, to: number][] = [
  [0.03, 0.36, 0.56],
  [0.07, 0.34, 0.58],
  [0.15, 0.3, 0.6],
  [0.22, 0.32, 0.57],
  [0.29, 0.31, 0.62],
  [0.36, 0.18, 0.81],
  [0.44, 0.08, 0.89],
  [0.51, 0.07, 0.91],
  [0.58, 0.06, 0.94],
  [0.65, 0.06, 0.96],
  [0.73, 0.06, 0.93],
  [0.8, 0.05, 0.9],
  [0.87, 0.07, 0.86],
];
const RATIO = 817 / 1379;

/** Whether a square icon `size` (share of the width) centred at x, y (percent) touches the person. */
function touches(x: number, y: number, size: number, mirrored: boolean) {
  const cx = (mirrored ? 100 - x : x) / 100;
  const half = size / 2;
  const [top, bottom] = [y / 100 - half * RATIO, y / 100 + half * RATIO];
  return SILHOUETTE.some(([sy, from, to]) => sy >= top - 0.035 && sy <= bottom + 0.035 && cx + half > from && cx - half < to);
}

describe("the icons around the portrait", () => {
  it("never sit on the person, in either reading direction, on a wide screen or a phone", () => {
    for (const icon of PORTRAIT_ICONS) {
      for (const mirrored of [false, true]) {
        expect(touches(icon.wide.x, icon.wide.y, 0.12, mirrored), `${icon.name} wide, mirrored ${mirrored}`).toBe(false);
        expect(touches(icon.narrow.x, icon.narrow.y, 0.09, mirrored), `${icon.name} phone, mirrored ${mirrored}`).toBe(false);
      }
    }
  });

  it("stay on the screen on a phone, where the picture is wider than the screen", () => {
    for (const { name, narrow } of PORTRAIT_ICONS) {
      expect(narrow.x, name).toBeGreaterThanOrEqual(17);
      expect(narrow.x, name).toBeLessThanOrEqual(83);
    }
  });

  it("are all different, and each keeps its own rhythm", () => {
    expect(new Set(PORTRAIT_ICONS.map((i) => i.name)).size).toBe(PORTRAIT_ICONS.length);
    expect(new Set(PORTRAIT_ICONS.map((i) => i.bob)).size).toBe(PORTRAIT_ICONS.length);
  });
});

describe("following the pointer", () => {
  it("closes in on the target without passing it", () => {
    let v = 0;
    for (let i = 0; i < 30; i++) {
      const next = follow(v, 1, 1 / 60);
      expect(next).toBeGreaterThan(v);
      expect(next).toBeLessThanOrEqual(1);
      v = next;
    }
    expect(v).toBeGreaterThan(0.8);
  });

  it("moves the same distance in the same time at any frame rate", () => {
    let slow = 0;
    let fast = 0;
    for (let i = 0; i < 15; i++) slow = follow(slow, 1, 1 / 30);
    for (let i = 0; i < 60; i++) fast = follow(fast, 1, 1 / 120);
    expect(slow).toBeCloseTo(fast, 5);
  });
});
