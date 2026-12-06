import { describe, expect, it } from "vitest";
import { stepProgress } from "./progress";

describe("stepProgress", () => {
  it("advances by the share of the duration that has passed", () => {
    expect(stepProgress({ p: 0, dir: 1 }, 150, 1500).p).toBeCloseTo(0.1);
  });

  it("runs the same wave backwards when the direction flips, from wherever it had got to", () => {
    let s = { p: 0, dir: 1 as 1 | -1 };
    s = stepProgress(s, 600, 1500); // 0.4 of the way out
    expect(s.p).toBeCloseTo(0.4);
    s = stepProgress({ ...s, dir: -1 }, 300, 1500);
    expect(s.p).toBeCloseTo(0.2);
  });

  it("stops at either end and says so", () => {
    expect(stepProgress({ p: 0.95, dir: 1 }, 500, 1500)).toEqual({ p: 1, dir: 1, done: true });
    expect(stepProgress({ p: 0.05, dir: -1 }, 500, 1500)).toEqual({ p: 0, dir: -1, done: true });
    expect(stepProgress({ p: 0.5, dir: 1 }, 16, 1500).done).toBe(false);
  });

  it("never moves on a zero or negative time step", () => {
    expect(stepProgress({ p: 0.5, dir: 1 }, 0, 1500).p).toBe(0.5);
    expect(stepProgress({ p: 0.5, dir: -1 }, -20, 1500).p).toBe(0.5);
  });
});
