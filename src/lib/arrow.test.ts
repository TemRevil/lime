import { describe, expect, it } from "vitest";
import { loopArrow } from "./arrow";

const numbers = (d: string) => d.match(/-?\d+(\.\d+)?/g)!.map(Number);
/** The last two points of the shaft: where it comes from, and the tip. */
const landing = (d: string) => {
  const n = numbers(d);
  return { from: { x: n.at(-4)!, y: n.at(-3)! }, tip: { x: n.at(-2)!, y: n.at(-1)! } };
};

describe("the arrow from the job title", () => {
  it("across: ends at the far edge of its box, heading that way, whatever the distance", () => {
    for (const w of [90, 330, 700]) {
      const arrow = loopArrow("across", w, 90)!;
      const { from, tip } = landing(arrow.shaft);
      expect(tip.x).toBeCloseTo(w, 0);
      expect(tip.x - from.x).toBeGreaterThan(Math.abs(tip.y - from.y));
    }
  });

  it("across: lands at the height it is given, even far below the title", () => {
    for (const land of [30, 80, 190]) expect(landing(loopArrow("across", 500, 90, land)!.shaft).tip.y).toBeCloseTo(land, 0);
  });

  it("up: ends at the top of its box, heading up and back over the title", () => {
    const { from, tip } = landing(loopArrow("up", 100, 110)!.shaft);
    expect(tip.y).toBeLessThan(12);
    expect(tip.y).toBeLessThan(from.y);
    expect(tip.x).toBeLessThan(from.x);
  });

  it("puts the head on the tip, its two barbs behind it", () => {
    const arrow = loopArrow("across", 330, 90)!;
    const { tip } = landing(arrow.shaft);
    const [ax, , tx, ty, bx] = numbers(arrow.head);
    expect([tx, ty]).toEqual([tip.x, tip.y]);
    expect(ax).toBeLessThan(tx);
    expect(bx).toBeLessThan(tx);
  });

  it("is left out where there is no room for it", () => {
    expect(loopArrow("across", 50, 90)).toBeNull();
    expect(loopArrow("up", 100, 20)).toBeNull();
  });
});
