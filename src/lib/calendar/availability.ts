/**
 * Working hours and day offs, as pure calendar math.
 *
 * A week is seven entries, index 0 = Sunday, each `{ start, end }` ("HH:MM") or
 * null for a day off. Days are plain `YYYY-MM-DD` strings, counted in UTC so
 * the server and the tests always agree.
 */

export type DayHours = { start: string; end: string } | null;
export type WeekHours = DayHours[];

/** The calendar's saved settings, as the MCP tools and the booking page use them. */
export type Availability = {
  timezone: string;
  slotMinutes: number;
  hours: WeekHours;
  daysOff: string[];
};

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function dayHours(value: unknown): DayHours {
  if (!value || typeof value !== "object") return null;
  const { start, end } = value as { start?: unknown; end?: unknown };
  if (typeof start !== "string" || typeof end !== "string") return null;
  if (!TIME.test(start) || !TIME.test(end) || end <= start) return null;
  return { start, end };
}

/** A stored week (`{ "1": { start, end } }`) as seven entries; anything unusable is a day off. */
export function parseHours(value: unknown): WeekHours {
  const week: WeekHours = Array.from({ length: 7 }, () => null);
  if (!value || typeof value !== "object") return week;
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    const day = Number(key);
    if (!Number.isInteger(day) || day < 0 || day > 6) continue;
    week[day] = dayHours(raw);
  }
  return week;
}

/** The week as it is stored: only the days that have hours. */
export function hoursToRecord(week: WeekHours): Record<string, { start: string; end: string }> {
  const record: Record<string, { start: string; end: string }> = {};
  week.forEach((hours, day) => {
    if (hours) record[String(day)] = hours;
  });
  return record;
}

function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function toTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** The slot start times of one day, e.g. ["09:00", "09:30"]; empty for a day off. */
export function slotsForDay(hours: DayHours, slotMinutes: number): string[] {
  if (!hours || !Number.isInteger(slotMinutes) || slotMinutes <= 0) return [];
  const end = toMinutes(hours.end);
  const slots: string[] = [];
  for (let at = toMinutes(hours.start); at + slotMinutes <= end; at += slotMinutes) slots.push(toTime(at));
  return slots;
}

/** 0 (Sunday) to 6 for a `YYYY-MM-DD` day; -1 when it is not one. */
export function weekdayOf(day: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return -1;
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? -1 : date.getUTCDay();
}

export type AvailabilityInput = { timezone: string; slotMinutes: number; hours: WeekHours };

/** Validates the hours sent in: a real timezone name, a slot 10-240 minutes, a parsed week. */
export function normalizeAvailability(input: unknown): AvailabilityInput {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const timezone =
    typeof raw.timezone === "string" && raw.timezone.trim() ? raw.timezone.trim().slice(0, 64) : "UTC";
  const slot = typeof raw.slotMinutes === "number" ? Math.round(raw.slotMinutes) : Number.NaN;
  return {
    timezone,
    slotMinutes: Number.isFinite(slot) ? Math.min(240, Math.max(10, slot)) : 30,
    hours: parseHours(raw.hours),
  };
}
