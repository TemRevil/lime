import { describe, expect, it } from "vitest";
import { levelsOf, monthColumns, streakOf, yearShape } from "./activity";

const span = (from: string, counts: number[]) =>
  counts.map((count, i) => ({ date: new Date(Date.parse(from) + i * 86_400_000).toISOString().slice(0, 10), count }));

describe("streakOf", () => {
  const days = span("2026-12-28", [3, 0, 1, 5, 2, 4]); // up to 2 January

  it("counts back from today, across the new year, to the first day without work", () => {
    expect(streakOf(days, "2027-01-02")).toBe(4);
  });

  it("does not call a streak broken while today is not over", () => {
    expect(streakOf(days, "2027-01-03")).toBe(4);
  });

  it("is over after a whole day without work", () => {
    expect(streakOf(days, "2027-01-04")).toBe(0);
    expect(streakOf([], "2027-01-04")).toBe(0);
  });
});

describe("levelsOf", () => {
  it("shares the days with work out in quarters, so one exceptional day does not wash out the rest", () => {
    expect(levelsOf(span("2026-01-01", [0, 1, 2, 3, 4, 5, 6, 7, 400]))).toEqual([0, 1, 1, 1, 2, 2, 3, 3, 4]);
  });

  it("copes with a year of nothing, and with one day", () => {
    expect(levelsOf(span("2026-01-01", [0, 0]))).toEqual([0, 0]);
    expect(levelsOf(span("2026-01-01", [0, 9]))).toEqual([0, 1]);
  });
});

describe("the grid", () => {
  const year = span("2026-01-01", Array(365).fill(0)); // starts on a Thursday

  it("starts on its own weekday and has a column for every week", () => {
    expect(yearShape(year)).toEqual({ offset: 4, weeks: 53 });
  });

  it("puts each month over the week it starts in", () => {
    const months = monthColumns(year);
    expect(months).toHaveLength(12);
    expect(months[0]).toEqual({ date: "2026-01-01", week: 0 });
    expect(months[1]).toEqual({ date: "2026-02-01", week: 5 }); // a Sunday: the first row of its own column
  });
});
