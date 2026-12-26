import { describe, expect, it } from "vitest";
import { drawFire, FIRE_BOX, FIRE_DRAWINGS, FIRE_FPS } from "./pencilFire";

const all = Array.from({ length: FIRE_DRAWINGS }, (_, i) => drawFire(i));

describe("the pencil fire", () => {
  it("is drawn on fifteens, and goes round for a few seconds before a drawing comes back", () => {
    expect(FIRE_FPS).toBe(15);
    expect(FIRE_DRAWINGS / FIRE_FPS).toBeGreaterThan(3);
    expect(new Set(all.map((d) => JSON.stringify(d[0]))).size).toBe(FIRE_DRAWINGS);
  });

  it("is made of many scratches, all of them on the paper", () => {
    expect(Math.min(...all.map((d) => d.length))).toBeGreaterThan(120);
    const strokes = all.flat();
    expect(strokes.every((s) => s.points.length > 1 && s.dark > 0 && s.dark <= 1)).toBe(true);
    const points = strokes.flatMap((s) => s.points);
    const off = points.filter(([x, y]) => x < -5 || x > FIRE_BOX.width + 5 || y < -5 || y > FIRE_BOX.height + 5);
    expect(off).toEqual([]);
  });

  it("lets no scratch kink sideways where a tongue of fire splits off", () => {
    // Between two points of a scratch, how much further it goes across than up. The scratches are what is drawn first.
    const across = all.flatMap((d) =>
      d.slice(0, 80).flatMap(({ points }) => points.slice(1).map((p, i) => Math.abs(p[0] - points[i][0]) - Math.abs(p[1] - points[i][1]))),
    );
    expect(Math.max(...across)).toBeLessThan(45);
  });

  it("makes the same drawing for the same number", () => {
    expect(drawFire(5)).toBe(drawFire(5 + FIRE_DRAWINGS));
  });
});
