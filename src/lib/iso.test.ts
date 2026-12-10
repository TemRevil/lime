import { describe, expect, it } from "vitest";
import { box, iso, planeMatrix, poly } from "./iso";

describe("iso", () => {
  it("projects the three axes the way an isometric drawing does", () => {
    const c = Math.cos(Math.PI / 6);
    expect(iso(1, 0, 0)).toEqual([c, 0.5]); // x runs right and down
    expect(iso(0, 1, 0)).toEqual([-c, 0.5]); // y runs left and down
    expect(iso(0, 0, 1)).toEqual([0, -1]); // z runs straight up
    expect(iso(1, 1, 0)[0]).toBeCloseTo(0, 12);
  });

  it("scales", () => {
    expect(iso(0, 0, 2, 10)).toEqual([0, -20]);
  });

  it("a box has three visible faces of four corners, the top above the sides", () => {
    const b = box(0, 0, 0, 4, 2, 3, 1);
    for (const face of [b.top, b.left, b.right]) expect(face.trim().split(" ").length).toBe(4);
    const topYs = b.top.split(" ").map((p) => parseFloat(p.split(",")[1]));
    const rightYs = b.right.split(" ").map((p) => parseFloat(p.split(",")[1]));
    expect(Math.min(...topYs)).toBeLessThan(Math.min(...rightYs));
  });

  it("a plane matrix maps a face's own axes onto the screen", () => {
    // The face along x and z: its u axis is the x axis on screen, its v axis points up.
    const [a, b, c, d] = planeMatrix("xz", 1);
    expect([a, b]).toEqual(iso(1, 0, 0));
    expect([c, d]).toEqual([0, -1]);
  });

  it("joins points into an SVG points string", () => {
    expect(poly([[1, 2], [3.456, 4]])).toBe("1,2 3.46,4");
  });
});
