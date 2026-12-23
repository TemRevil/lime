import { describe, expect, it } from "vitest";
import { formatViews, percentChange, sparkPath, sumViewTotals } from "./views";

describe("sumViewTotals", () => {
  it("adds a project's days together", () => {
    expect(
      sumViewTotals([
        { project_id: "a", count: 2 },
        { project_id: "b", count: 5 },
        { project_id: "a", count: 3 },
      ]),
    ).toEqual({ a: 5, b: 5 });
  });

  it("is empty without rows", () => {
    expect(sumViewTotals([])).toEqual({});
  });

  it("reads bigint counts that arrive as strings", () => {
    expect(sumViewTotals([{ project_id: "a", count: "12" }])).toEqual({ a: 12 });
  });

  it("ignores counts that are not usable numbers", () => {
    expect(sumViewTotals([{ project_id: "a", count: "nope" }])).toEqual({});
  });
});

describe("formatViews", () => {
  it("groups thousands", () => {
    expect(formatViews(1234)).toBe("1,234");
  });
});

describe("percentChange", () => {
  it("compares with the previous range, rounded", () => {
    expect(percentChange(12, 10)).toBe(20);
    expect(percentChange(5, 10)).toBe(-50);
    expect(percentChange(7, 9)).toBe(-22);
  });

  it("has nothing to say without a previous range", () => {
    expect(percentChange(5, 0)).toBeNull();
  });
});

describe("sparkPath", () => {
  it("draws a flat line at the bottom for no views", () => {
    expect(sparkPath([0, 0, 0], 100, 20)).toBe("M0,20 L50,20 L100,20");
  });

  it("scales the biggest day to the top", () => {
    expect(sparkPath([0, 10], 100, 20)).toBe("M0,20 L100,0");
  });

  it("is empty without values", () => {
    expect(sparkPath([], 100, 20)).toBe("");
  });
});
