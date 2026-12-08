import { describe, expect, it } from "vitest";
import { INTENT, intent } from "./intent";

// dx: px past the panel's right edge (negative = inside it). toward: px/s toward the edge. still: ms since the pointer last moved.
const at = (dx: number, o: Partial<{ dy: number; toward: number; speed: number; still: number }> = {}) =>
  intent({ dx, dy: 0, toward: 0, speed: 0, still: 0, ...o });

describe("outside the panel", () => {
  it("is 0 far away and grows as the pointer closes in on the frame", () => {
    expect(at(INTENT.reach + 40)).toBe(0);
    const v = [140, 100, 60, 20, 0].map((dx) => at(dx));
    for (let i = 1; i < v.length; i++) expect(v[i]).toBeGreaterThan(v[i - 1]);
    expect(at(0)).toBeGreaterThan(0.95);
  });

  it("counts distance above and below the panel too", () => {
    expect(at(10, { dy: 140 })).toBeLessThan(at(10, { dy: 20 }));
  });

  it("is 0 when the pointer is leaving fast", () => {
    expect(at(30, { toward: -(INTENT.leaving + 50), speed: 500 })).toBe(0);
    expect(at(30, { toward: -100, speed: 100 })).toBeGreaterThan(0.5); // a slow drift away is not leaving
  });
});

describe("above or below the panel", () => {
  it("counts as outside even over the edge band's columns, so resting there shows nothing", () => {
    expect(at(-8, { dy: 400, speed: 0, still: 5000 })).toBe(0);
    expect(at(-8, { dy: 30, speed: 0, still: 5000 })).toBeGreaterThan(0.5); // just above the frame: closing in
  });
});

describe("over the panel", () => {
  it("is 0 away from the edge band, whatever the pointer does", () => {
    expect(at(-(INTENT.band + 10), { toward: 900, speed: 900 })).toBe(0);
    expect(at(-(INTENT.band + 10), { speed: 0, still: 5000 })).toBe(0);
  });

  it("shows when the pointer heads for the edge, more the closer it is", () => {
    const far = at(-45, { toward: 600, speed: 600 });
    const near = at(-8, { toward: 600, speed: 600 });
    expect(far).toBeGreaterThan(0);
    expect(near).toBeGreaterThan(far);
    expect(near).toBeGreaterThan(0.6);
  });

  it("stays hidden when the pointer moves away from the edge or across the list", () => {
    expect(at(-8, { toward: -600, speed: 600 })).toBe(0);
    expect(at(-8, { toward: 20, speed: 500 })).toBe(0); // fast, but along the edge (up or down the nav)
  });

  it("shows when the pointer rests near the edge, but not before it has rested a moment", () => {
    expect(at(-8, { speed: 10, still: INTENT.dwellMs - 50 })).toBe(0);
    expect(at(-8, { speed: 10, still: INTENT.dwellMs + 50 })).toBeGreaterThan(0.6);
  });

  it("does not treat a slow crossing of the list as a rest", () => {
    expect(at(-8, { toward: 0, speed: INTENT.dwellSpeed + 40, still: 0 })).toBe(0);
  });
});
