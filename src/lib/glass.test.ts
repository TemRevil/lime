import { describe, expect, it } from "vitest";
import { glassOutline } from "./glass";

const W = 260;
const H = 700;
const R = 28; // panel corner radius
const BLOB = 26;
const SMOOTH = 24;

const xs = (pts: [number, number][]) => pts.map((p) => p[0]);
const ys = (pts: [number, number][]) => pts.map((p) => p[1]);

describe("glassOutline", () => {
  it("is the rounded panel when the blob is far away", () => {
    const pts = glassOutline(W, H, R, { x: W + 300, y: 350, r: BLOB }, SMOOTH);
    expect(Math.max(...xs(pts))).toBeCloseTo(W, 6);
    expect(Math.min(...xs(pts))).toBeCloseTo(0, 6);
    expect(Math.min(...ys(pts))).toBeCloseTo(0, 6);
    expect(Math.max(...ys(pts))).toBeCloseTo(H, 6);
    // the corners are really cut: no point sits in the very corner
    expect(pts.some((p) => p[0] > W - 1 && p[1] < 1)).toBe(false);
  });

  it("grows a nub where the blob touches the edge, reaching at least the blob's far side", () => {
    const pts = glassOutline(W, H, R, { x: W + 4, y: 350, r: BLOB }, SMOOTH);
    expect(Math.max(...xs(pts))).toBeGreaterThanOrEqual(W + 4 + BLOB - 0.5);
    const top = pts.filter((p) => p[0] > W + 0.5);
    // the tip of the nub is level with the blob's centre
    const tip = pts.reduce((a, p) => (p[0] > a[0] ? p : a));
    expect(Math.abs(tip[1] - 350)).toBeLessThan(3);
    expect(top.length).toBeGreaterThan(10);
  });

  it("joins the nub to the edge with a neck wider than the blob itself", () => {
    const pts = glassOutline(W, H, R, { x: W + 4, y: 350, r: BLOB }, SMOOTH);
    const out = pts.filter((p) => p[0] > W + 0.3 && p[1] > 100 && p[1] < 600).map((p) => p[1]);
    const span = Math.max(...out) - Math.min(...out);
    expect(span).toBeGreaterThan(2 * BLOB + 8);
  });

  it("keeps the whole nub when the blob sits by a corner (no flat cut-off above it)", () => {
    for (const blob of [
      { x: W + 4, y: 34, r: BLOB },
      { x: W + 4, y: H - 34, r: BLOB },
    ]) {
      const pts = glassOutline(W, H, R, blob, SMOOTH);
      const nub = pts.filter((p) => p[0] > W + 8);
      // the blob's far side is round all the way to its top and bottom, not sheared off at the panel's corner arc
      expect(Math.min(...nub.map((p) => p[1]))).toBeLessThan(blob.y - 14);
      expect(Math.max(...nub.map((p) => p[1]))).toBeGreaterThan(blob.y + 14);
    }
  });

  it("stays a closed outline inside the box padded by the nub", () => {
    const pts = glassOutline(W, H, R, { x: W + 18, y: 120, r: BLOB }, SMOOTH);
    for (const [x, y] of pts) {
      expect(x).toBeGreaterThanOrEqual(-0.001);
      expect(x).toBeLessThanOrEqual(W + 18 + BLOB + SMOOTH);
      expect(y).toBeGreaterThanOrEqual(-0.001);
      expect(y).toBeLessThanOrEqual(H + 0.001);
    }
  });

  it("without a blob it is just the rounded panel", () => {
    const pts = glassOutline(W, H, R, null, SMOOTH);
    expect(Math.max(...xs(pts))).toBeCloseTo(W, 6);
  });
});
