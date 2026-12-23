import { describe, expect, it } from "vitest";
import {
  hoursToRecord,
  isWorkingDay,
  monthGrid,
  normalizeAvailability,
  parseHours,
  slotsForDay,
  weekdayOf,
} from "./availability";

describe("parseHours", () => {
  it("reads the stored week, missing days off", () => {
    const week = parseHours({ "1": { start: "09:00", end: "17:00" }, "5": { start: "10:00", end: "12:00" } });
    expect(week).toHaveLength(7);
    expect(week[1]).toEqual({ start: "09:00", end: "17:00" });
    expect(week[5]).toEqual({ start: "10:00", end: "12:00" });
    expect(week[0]).toBeNull();
  });

  it("drops days with an impossible time", () => {
    expect(parseHours({ "2": { start: "17:00", end: "09:00" } })[2]).toBeNull();
    expect(parseHours({ "2": { start: "9am", end: "5pm" } })[2]).toBeNull();
    expect(parseHours(null)).toEqual(Array(7).fill(null));
  });
});

describe("hoursToRecord", () => {
  it("round-trips through parseHours, leaving empty days out", () => {
    const week = parseHours({ "1": { start: "09:00", end: "17:00" } });
    expect(hoursToRecord(week)).toEqual({ "1": { start: "09:00", end: "17:00" } });
    expect(parseHours(hoursToRecord(week))).toEqual(week);
  });
});

describe("slotsForDay", () => {
  it("steps through the day by the slot length", () => {
    expect(slotsForDay({ start: "09:00", end: "10:00" }, 30)).toEqual(["09:00", "09:30"]);
    expect(slotsForDay({ start: "09:00", end: "10:00" }, 45)).toEqual(["09:00"]);
  });

  it("is empty for a day off or a nonsensical slot", () => {
    expect(slotsForDay(null, 30)).toEqual([]);
    expect(slotsForDay({ start: "09:00", end: "10:00" }, 0)).toEqual([]);
  });
});

describe("monthGrid", () => {
  it("starts on Sunday, pads with empty cells and always has six weeks", () => {
    const grid = monthGrid(2026, 11); // December 2026
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBeNull();
    expect(grid[1]).toBeNull();
    expect(grid[2]).toBe("2026-12-01");
    expect(grid[32]).toBe("2026-12-31");
  });
});

describe("weekdayOf", () => {
  it("counts from Sunday", () => {
    expect(weekdayOf("2026-12-23")).toBe(3); // Wednesday
    expect(weekdayOf("2026-12-20")).toBe(0); // Sunday
    expect(weekdayOf("nope")).toBe(-1);
  });
});

describe("isWorkingDay", () => {
  const week = parseHours({ "3": { start: "09:00", end: "17:00" } });

  it("is true only on a day with hours and no day off", () => {
    expect(isWorkingDay(week, [], "2026-12-23")).toBe(true);
    expect(isWorkingDay(week, ["2026-12-23"], "2026-12-23")).toBe(false);
    expect(isWorkingDay(week, [], "2026-12-22")).toBe(false);
    expect(isWorkingDay(week, [], "nope")).toBe(false);
  });
});

describe("normalizeAvailability", () => {
  it("clamps the slot and trims the timezone", () => {
    expect(normalizeAvailability({ timezone: "  Africa/Casablanca ", slotMinutes: 5, hours: {} })).toEqual({
      timezone: "Africa/Casablanca",
      slotMinutes: 10,
      hours: Array(7).fill(null),
    });
  });

  it("falls back to sane defaults for junk", () => {
    expect(normalizeAvailability({ timezone: 42, slotMinutes: "fast" }).timezone).toBe("UTC");
    expect(normalizeAvailability(null).slotMinutes).toBe(30);
  });
});
