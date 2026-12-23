import "server-only";
import { supabaseDashboard } from "@/lib/supabase/dashboard";
import { parseHours, type Availability } from "./availability";

/** The seeded first week (Monday to Friday, 09:00-17:00), also used when the row cannot be read. */
export const DEFAULT_AVAILABILITY: Availability = {
  timezone: "UTC",
  slotMinutes: 30,
  hours: parseHours({
    1: { start: "09:00", end: "17:00" },
    2: { start: "09:00", end: "17:00" },
    3: { start: "09:00", end: "17:00" },
    4: { start: "09:00", end: "17:00" },
    5: { start: "09:00", end: "17:00" },
  }),
  daysOff: [],
};

type AvailabilityRow = {
  timezone: string | null;
  slot_minutes: number | null;
  hours: unknown;
  days_off: string[] | null;
};

/**
 * The one availability row, parsed for the calendar.
 *
 * `availability` has no policy for the public keys, so this read needs the
 * server-only secret key; the public site never sees it (until the booking page
 * gets its own narrow access).
 */
export async function getAvailability(): Promise<Availability> {
  const { data, error } = await supabaseDashboard()
    .from("availability")
    .select("timezone, slot_minutes, hours, days_off")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return DEFAULT_AVAILABILITY;
  const row = data as AvailabilityRow;
  return {
    timezone: row.timezone || "UTC",
    slotMinutes: row.slot_minutes || 30,
    hours: parseHours(row.hours),
    daysOff: (row.days_off ?? []).filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day)),
  };
}
