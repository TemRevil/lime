import { describe, expect, it } from "vitest";
import { GLOW, glowAlpha, springStep } from "./glow";

const W = 400;

describe("glowAlpha", () => {
  it("is zero at both ends, so the glow never reaches the sides of its canvas", () => {
    for (const d of [0, 5, 20]) {
      expect(glowAlpha(0, d, W, 200)).toBeLessThan(0.001);
      expect(glowAlpha(W, d, W, 200)).toBeLessThan(0.001);
    }
  });

  it("is brightest on the bottom edge and fades with height", () => {
    const a = [20, 40, 70, 100].map((d) => glowAlpha(200, d, W, 200));
    for (let i = 1; i < a.length; i++) expect(a[i]).toBeLessThan(a[i - 1]);
    expect(glowAlpha(200, 0, W, 200)).toBeGreaterThan(0.9);
  });

  it("rises under the selected icon: higher there than the same distance away, at a height only the rise reaches", () => {
    const d = GLOW.base + 10; // above the resting glow
    expect(glowAlpha(120, d, W, 120)).toBeGreaterThan(0.1);
    expect(glowAlpha(280, d, W, 120)).toBeLessThan(0.001);
  });

  it("never exceeds 1", () => {
    for (let x = 0; x <= W; x += 10) for (let d = 0; d < 100; d += 7) expect(glowAlpha(x, d, W, x)).toBeLessThanOrEqual(1);
  });
});

describe("glowAlpha lift", () => {
  it("with no lift the rise is gone and only the resting band is left", () => {
    const d = GLOW.base + 10;
    expect(glowAlpha(120, d, W, 120, 0)).toBeLessThan(0.001);
    expect(glowAlpha(120, 4, W, 120, 0)).toBeCloseTo(glowAlpha(280, 4, W, 120, 0), 1);
  });

  it("a partial lift reaches less high than a full one, and grows monotonically", () => {
    const at = (lift: number) => glowAlpha(120, GLOW.base + 30, W, 120, lift);
    expect(at(0.4)).toBeLessThan(at(0.7));
    expect(at(0.7)).toBeLessThan(at(1));
  });
});

describe("springStep", () => {
  it("settles on the target without overshooting", () => {
    let s = { x: 0, v: 0 };
    let max = 0;
    for (let i = 0; i < 400; i++) {
      s = springStep(s, 100, 1 / 60);
      max = Math.max(max, s.x);
    }
    expect(s.x).toBeCloseTo(100, 1);
    expect(max).toBeLessThanOrEqual(100.5);
  });
});
