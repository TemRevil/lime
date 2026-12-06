import { describe, expect, it } from "vitest";
import { edgeOrigin } from "./origin";

const W = 1280;

describe("edgeOrigin", () => {
  it("scrolling down enters from the bottom edge, at the cursor's x", () => {
    expect(edgeOrigin(1, { x: 320, y: 100 }, W)).toEqual({ x: 320 / W, y: 1, axis: "h" });
  });

  it("scrolling up enters from the top edge, at the cursor's x", () => {
    expect(edgeOrigin(-1, { x: 960, y: 700 }, W)).toEqual({ x: 960 / W, y: 0, axis: "h" });
  });

  it("ignores how close the cursor is to the left or right frame", () => {
    expect(edgeOrigin(1, { x: 5, y: 400 }, W).axis).toBe("h");
    expect(edgeOrigin(-1, { x: W - 5, y: 400 }, W).axis).toBe("h");
  });

  it("keeps the origin inside the frame for a cursor outside it", () => {
    expect(edgeOrigin(1, { x: -50, y: 2000 }, W).x).toBe(0);
    expect(edgeOrigin(-1, { x: 5000, y: -10 }, W).x).toBe(1);
  });

  it("falls back to the middle of the edge when the cursor was never seen", () => {
    expect(edgeOrigin(1, null, W)).toEqual({ x: 0.5, y: 1, axis: "h" });
    expect(edgeOrigin(-1, null, W)).toEqual({ x: 0.5, y: 0, axis: "h" });
  });
});
