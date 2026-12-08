import { describe, expect, it } from "vitest";
import { DROP, callStrength, dropTarget } from "./drop";

const panel = { left: 24, right: 284, top: 24, bottom: 776 }; // 260 wide, 752 tall
const W = panel.right - panel.left;
const H = panel.bottom - panel.top;

describe("callStrength", () => {
  it("is full on and beside the panel, and zero beyond reach", () => {
    expect(callStrength(-40, 0, DROP.reach)).toBe(1);
    expect(callStrength(0, 0, DROP.reach)).toBe(1);
    expect(callStrength(DROP.reach, 0, DROP.reach)).toBe(0);
    expect(callStrength(DROP.reach * 2, 0, DROP.reach)).toBe(0);
  });

  it("fades smoothly with distance, sideways and above or below", () => {
    const side = [10, 50, 90, 130].map((dx) => callStrength(dx, 0, DROP.reach));
    for (let i = 1; i < side.length; i++) expect(side[i]).toBeLessThan(side[i - 1]);
    expect(callStrength(0, 80, DROP.reach)).toBeLessThan(callStrength(0, 20, DROP.reach));
    expect(callStrength(0, 80, DROP.reach)).toBeCloseTo(callStrength(80, 0, DROP.reach), 6);
  });
});

describe("dropTarget", () => {
  it("rests as a nub poking out of the panel's edge, at mid height, when the pointer is far away", () => {
    const t = dropTarget({ x: 1200, y: 100 }, panel, DROP);
    expect(t.x - DROP.radius).toBeLessThan(W); // fused with the panel
    expect(t.x + DROP.radius).toBeGreaterThan(W + 10); // and visible
    expect(t.y).toBeCloseTo(H / 2, 6);
  });

  it("puts the drop's centre past the edge when the pointer touches the panel, so it pokes out", () => {
    const t = dropTarget({ x: panel.right - 10, y: 400 }, panel, DROP);
    expect(t.x).toBeGreaterThanOrEqual(W);
  });

  it("emerges gradually as the pointer approaches", () => {
    const xs = [140, 90, 40, 0].map((gap) => dropTarget({ x: panel.right + gap, y: 400 }, panel, DROP).x);
    for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeGreaterThan(xs[i - 1]);
  });

  it("follows the pointer's height when it is called, but never leaves the panel's rounded body", () => {
    expect(dropTarget({ x: panel.right, y: 24 + 300 }, panel, DROP).y).toBeCloseTo(300, 6);
    const half = dropTarget({ x: panel.right + 85, y: 24 + 100 }, panel, DROP).y; // half called: between rest and pointer
    expect(half).toBeGreaterThan(100);
    expect(half).toBeLessThan(H / 2);
    const top = dropTarget({ x: panel.right, y: -500 }, panel, DROP).y;
    const bottom = dropTarget({ x: panel.right, y: 5000 }, panel, DROP).y;
    expect(top).toBeGreaterThanOrEqual(DROP.radius);
    expect(bottom).toBeLessThanOrEqual(H - DROP.radius);
  });
});
