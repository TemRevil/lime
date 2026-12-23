/**
 * Bookable slots: wall-clock hours in the owner's timezone, turned into real
 * instants, minus what is already booked.
 *
 * Everything here is pure. The booking page and the request action both work
 * from `freeSlots`, so what a visitor sees and what the action accepts can
 * never drift apart.
 */

import { slotsForDay, type WeekHours } from "./availability";

const DAY_MS = 86_400_000;

/** The zone's offset from UTC at one instant, in ms (from the runtime's tz data). */
function offsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const part = (type: string) => Number(parts.find((entry) => entry.type === type)?.value);
  const asUtc = Date.UTC(part("year"), part("month") - 1, part("day"), part("hour"), part("minute"), part("second"));
  return asUtc - instant.getTime();
}

/**
 * The instant at which `day` at `time` happens in `timeZone`.
 *
 * A wall-clock time can be ambiguous or skipped around a DST change; this picks
 * the offset in force at the guess, then re-checks it once at the result, which
 * is right for every ordinary time and settles at the shifted hour for the
 * skipped ones.
 */
export function zonedTimeToUtc(day: string, time: string, timeZone: string): Date {
  const [hours, minutes] = time.split(":").map(Number);
  const guess = Date.UTC(
    Number(day.slice(0, 4)),
    Number(day.slice(5, 7)) - 1,
    Number(day.slice(8, 10)),
    hours,
    minutes,
  );
  let instant = guess - offsetMs(new Date(guess), timeZone);
  instant = guess - offsetMs(new Date(instant), timeZone);
  return new Date(instant);
}

/** Whether two half-open ranges share any moment (touching ends do not overlap). */
export function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/** A booking as the slot math cares about it. */
export type BookedRange = { starts_at: string; ends_at: string; status?: string };

/** One free slot, ready to list and to book. */
export type Slot = { start: string; end: string; day: string; time: string };

/** How far ahead the booking page offers slots. */
export const BOOKING_DAYS = 14;

export type FreeSlotsParams = {
  /** First day to look at, `YYYY-MM-DD` in the owner's timezone. */
  from: string;
  /** How many days to look at. */
  days: number;
  hours: WeekHours;
  daysOff: readonly string[];
  slotMinutes: number;
  timezone: string;
  bookings: readonly BookedRange[];
  now: Date;
  /** At most this many slots; the page lists them, more would be noise. */
  limit?: number;
};

/**
 * The next free slots: working days only, no day offs, nothing in the past,
 * nothing that overlaps a booking that is not cancelled, at most `limit`.
 */
export function freeSlots(params: FreeSlotsParams): Slot[] {
  const limit = params.limit ?? 12;
  const booked = params.bookings
    .filter((booking) => booking.status !== "cancelled")
    .map((booking) => ({ start: new Date(booking.starts_at), end: new Date(booking.ends_at) }))
    .filter((range) => !Number.isNaN(range.start.getTime()) && !Number.isNaN(range.end.getTime()));

  const slots: Slot[] = [];
  const first = Date.parse(`${params.from}T00:00:00Z`);
  for (let offset = 0; offset < params.days && slots.length < limit; offset++) {
    const day = new Date(first + offset * DAY_MS).toISOString().slice(0, 10);
    const hours = params.hours[new Date(`${day}T00:00:00Z`).getUTCDay()];
    if (!hours || params.daysOff.includes(day)) continue;
    for (const time of slotsForDay(hours, params.slotMinutes)) {
      const start = zonedTimeToUtc(day, time, params.timezone);
      const end = new Date(start.getTime() + params.slotMinutes * 60_000);
      if (start <= params.now) continue;
      if (booked.some((range) => overlaps(start, end, range.start, range.end))) continue;
      slots.push({ start: start.toISOString(), end: end.toISOString(), day, time });
      if (slots.length >= limit) break;
    }
  }
  return slots;
}

/** The calendar day of an instant, in a zone (`YYYY-MM-DD`, en-CA gives that shape). */
export function dayInZone(iso: string, timeZone: string): string {
  const instant = new Date(iso);
  if (Number.isNaN(instant.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}
