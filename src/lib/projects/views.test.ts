import { describe, expect, it } from "vitest";
import { formatViews, sumViewTotals } from "./views";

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
