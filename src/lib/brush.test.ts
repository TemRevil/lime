import { describe, expect, it } from "vitest";
import { BRUSH_KINDS, brushStrokes } from "./brush";

const nums = (d: string) => [...d.matchAll(/-?\d+(\.\d+)?/g)].map((m) => parseFloat(m[0]));

describe("brushStrokes", () => {
  it("gives every kind at least one stroke with a visible width", () => {
    for (const kind of BRUSH_KINDS) {
      const s = brushStrokes(kind, 300, 80, 1);
      expect(s.length, kind).toBeGreaterThan(0);
      for (const st of s) {
        expect(st.d.startsWith("M"), kind).toBe(true);
        expect(st.width, kind).toBeGreaterThan(1);
      }
    }
  });

  it("is the same every time for the same seed, and different for another", () => {
    const a = brushStrokes("swipe", 300, 80, 7);
    expect(brushStrokes("swipe", 300, 80, 7)).toEqual(a);
    expect(brushStrokes("swipe", 300, 80, 8)).not.toEqual(a);
  });

  it("keeps the ink near the box it marks (a little past it, never off the page)", () => {
    for (const kind of BRUSH_KINDS) {
      for (const st of brushStrokes(kind, 300, 80, 3)) {
        const v = nums(st.d);
        for (let i = 0; i < v.length; i += 2) {
          expect(v[i], `${kind} x`).toBeGreaterThan(-60);
          expect(v[i], `${kind} x`).toBeLessThan(360);
          expect(v[i + 1], `${kind} y`).toBeGreaterThan(-90);
          expect(v[i + 1], `${kind} y`).toBeLessThan(180);
        }
      }
    }
  });

  it("an underline sits at the bottom, a strike through the middle, a swipe behind the words", () => {
    const meanY = (k: Parameters<typeof brushStrokes>[0]) => {
      const ys = brushStrokes(k, 300, 100, 2).flatMap((s) => nums(s.d).filter((_, i) => i % 2 === 1));
      return ys.reduce((a, b) => a + b, 0) / ys.length;
    };
    expect(meanY("underline")).toBeGreaterThan(88);
    expect(meanY("strike")).toBeGreaterThan(35);
    expect(meanY("strike")).toBeLessThan(65);
    expect(meanY("swipe")).toBeGreaterThan(40);
    expect(meanY("swipe")).toBeLessThan(75);
  });

  it("a cut line is two pieces with a gap between them, and arcs are three rings", () => {
    const cut = brushStrokes("cut", 400, 20, 1);
    const xs = cut.map((s) => nums(s.d).filter((_, i) => i % 2 === 0));
    const firstEnd = Math.max(...xs[0]);
    const secondStart = Math.min(...xs[1]);
    expect(secondStart - firstEnd).toBeGreaterThan(20);
    expect(brushStrokes("arcs", 200, 200, 1).length).toBe(3);
  });
});
