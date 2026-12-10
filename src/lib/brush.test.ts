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

  it("is built of many separate strokes, the way a scratchy brush goes over a word", () => {
    expect(brushStrokes("swipe", 300, 100, 1).length).toBeGreaterThanOrEqual(5);
    expect(brushStrokes("ring", 300, 80, 1).length).toBeGreaterThanOrEqual(3);
    // each stroke is its own: the widths are not all alike
    const widths = new Set(brushStrokes("swipe", 300, 100, 1).map((s) => Math.round(s.width)));
    expect(widths.size).toBeGreaterThan(2);
  });

  it("a swipe sits behind the words, spanning them with a little to spare", () => {
    const pts = brushStrokes("swipe", 300, 100, 2).flatMap((s) => nums(s.d));
    const xs = pts.filter((_, i) => i % 2 === 0);
    const ys = pts.filter((_, i) => i % 2 === 1);
    expect(Math.min(...xs)).toBeLessThan(0);
    expect(Math.max(...xs)).toBeGreaterThan(300);
    expect(ys.reduce((a, b) => a + b, 0) / ys.length).toBeGreaterThan(40);
    expect(ys.reduce((a, b) => a + b, 0) / ys.length).toBeLessThan(75);
  });

  it("a ring goes round the box and overshoots where it began", () => {
    const [outer] = brushStrokes("ring", 300, 80, 2);
    const v = nums(outer.d);
    const xs = v.filter((_, i) => i % 2 === 0);
    const ys = v.filter((_, i) => i % 2 === 1);
    expect(Math.min(...xs)).toBeLessThan(0);
    expect(Math.max(...xs)).toBeGreaterThan(300);
    expect(Math.min(...ys)).toBeLessThan(0);
    expect(Math.max(...ys)).toBeGreaterThan(80);
  });
});
