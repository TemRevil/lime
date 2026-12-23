import { describe, expect, it } from "vitest";
import { parseHours } from "./availability";
import { dayInZone, freeSlots, overlaps, zonedTimeToUtc, type BookedRange } from "./slots";

const iso = (date: Date) => date.toISOString();

describe("zonedTimeToUtc", () => {
  it("reads a wall-clock time in UTC as itself", () => {
    expect(iso(zonedTimeToUtc("2026-12-23", "09:00", "UTC"))).toBe("2026-12-23T09:00:00.000Z");
  });

  it("handles a zone without DST in winter", () => {
    expect(iso(zonedTimeToUtc("2026-12-23", "09:00", "Europe/London"))).toBe("2026-12-23T09:00:00.000Z");
  });

  it("handles winter and summer time in a DST zone", () => {
    expect(iso(zonedTimeToUtc("2026-12-23", "09:00", "Europe/Paris"))).toBe("2026-12-23T08:00:00.000Z");
    expect(iso(zonedTimeToUtc("2026-07-01", "09:00", "Europe/Paris"))).toBe("2026-07-01T07:00:00.000Z");
  });
});

const at = (time: string) => new Date(`2026-12-23T${time}:00Z`);

describe("overlaps", () => {
  it("is true when the ranges share any moment", () => {
    expect(overlaps(at("09:00"), at("10:00"), at("09:30"), at("10:30"))).toBe(true);
    expect(overlaps(at("09:30"), at("10:30"), at("09:00"), at("10:00"))).toBe(true);
    expect(overlaps(at("09:15"), at("09:45"), at("09:00"), at("10:00"))).toBe(true);
  });

  it("is false when one only starts where the other ends", () => {
    expect(overlaps(at("09:00"), at("10:00"), at("10:00"), at("11:00"))).toBe(false);
    expect(overlaps(at("10:00"), at("11:00"), at("09:00"), at("10:00"))).toBe(false);
  });
});

describe("freeSlots", () => {
  const week = parseHours({ "3": { start: "09:00", end: "10:00" } }); // Wednesday only
  const params = {
    from: "2026-12-23", // a Wednesday
    days: 7,
    hours: week,
    daysOff: [] as string[],
    slotMinutes: 30,
    timezone: "UTC",
    bookings: [] as BookedRange[],
    now: new Date("2026-12-23T00:00:00Z"),
    limit: 12,
  };

  it("lists a working day's slots in order", () => {
    expect(freeSlots(params).map((slot) => slot.time)).toEqual(["09:00", "09:30"]);
    expect(freeSlots(params)[0]).toEqual({
      start: "2026-12-23T09:00:00.000Z",
      end: "2026-12-23T09:30:00.000Z",
      day: "2026-12-23",
      time: "09:00",
    });
  });

  it("drops the slots that are past and the days off", () => {
    expect(freeSlots({ ...params, now: new Date("2026-12-23T09:10:00Z") }).map((slot) => slot.time)).toEqual([
      "09:30",
    ]);
    expect(freeSlots({ ...params, daysOff: ["2026-12-23"] })).toEqual([]);
  });

  it("drops a slot a booking overlaps, but not a cancelled one", () => {
    const booking = { starts_at: "2026-12-23T09:30:00Z", ends_at: "2026-12-23T10:00:00Z", status: "pending" };
    expect(freeSlots({ ...params, bookings: [booking] }).map((slot) => slot.time)).toEqual(["09:00"]);
    expect(freeSlots({ ...params, bookings: [{ ...booking, status: "cancelled" }] }).map((slot) => slot.time)).toEqual([
      "09:00",
      "09:30",
    ]);
  });

  it("stops at the limit", () => {
    expect(freeSlots({ ...params, limit: 1 })).toHaveLength(1);
  });
});

describe("dayInZone", () => {
  it("reads an instant as a day in the zone", () => {
    expect(dayInZone("2026-12-23T23:30:00Z", "UTC")).toBe("2026-12-23");
    expect(dayInZone("2026-12-23T23:30:00Z", "Europe/Paris")).toBe("2026-12-24");
    expect(dayInZone("nope", "UTC")).toBe("");
  });
});
