import { describe, expect, it } from "vitest";
import { nearestEdgeOrigin } from "./origin";

const W = 1280;
const H = 800;

describe("nearestEdgeOrigin", () => {
  it("projects a cursor near the left frame onto the left edge, keeping its height", () => {
    const o = nearestEdgeOrigin({ x: 90, y: 300 }, W, H);
    expect(o).toEqual({ x: 0, y: 300 / H, axis: "v" });
  });

  it("projects a cursor near the right frame onto the right edge", () => {
    const o = nearestEdgeOrigin({ x: W - 40, y: 500 }, W, H);
    expect(o).toEqual({ x: 1, y: 500 / H, axis: "v" });
  });

  it("projects a cursor near the top frame onto the top edge, keeping its x", () => {
    const o = nearestEdgeOrigin({ x: 700, y: 30 }, W, H);
    expect(o).toEqual({ x: 700 / W, y: 0, axis: "h" });
  });

  it("projects a cursor near the bottom frame onto the bottom edge", () => {
    const o = nearestEdgeOrigin({ x: 200, y: H - 10 }, W, H);
    expect(o).toEqual({ x: 200 / W, y: 1, axis: "h" });
  });

  it("picks the closest edge when the cursor is near a corner", () => {
    // 20 px from the left, 60 px from the top: left wins
    expect(nearestEdgeOrigin({ x: 20, y: 60 }, W, H).axis).toBe("v");
    // 60 px from the left, 20 px from the top: top wins
    expect(nearestEdgeOrigin({ x: 60, y: 20 }, W, H).axis).toBe("h");
  });

  it("keeps the origin inside the frame for a cursor outside it", () => {
    const o = nearestEdgeOrigin({ x: -50, y: 2000 }, W, H);
    expect(o.x).toBeGreaterThanOrEqual(0);
    expect(o.x).toBeLessThanOrEqual(1);
    expect(o.y).toBeGreaterThanOrEqual(0);
    expect(o.y).toBeLessThanOrEqual(1);
  });
});
