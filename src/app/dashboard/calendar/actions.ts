"use server";

import { revalidatePath } from "next/cache";
import { hoursToRecord, normalizeAvailability, weekdayOf } from "@/lib/calendar/availability";
import { supabaseDashboard } from "@/lib/supabase/dashboard";

export type CalendarActionResult = { ok: true } | { ok: false; error: string };
export type DayOffResult = CalendarActionResult & { off?: boolean };

const MISSING_TABLE =
  "The availability table is missing. Apply supabase/migrations/20261223150000_availability.sql in Supabase, then try again.";

const MISSING_BOOKINGS =
  "The bookings table is missing. Apply supabase/migrations/20261223160000_bookings.sql in Supabase, then try again.";

/** Save the week's hours, the timezone and the slot length in the one availability row. */
export async function saveAvailability(input: unknown): Promise<CalendarActionResult> {
  try {
    const { timezone, slotMinutes, hours } = normalizeAvailability(input);
    const { error } = await supabaseDashboard()
      .from("availability")
      .upsert({ id: 1, timezone, slot_minutes: slotMinutes, hours: hoursToRecord(hours) }, { onConflict: "id" });
    if (error) {
      if (error.code === "42P01") return { ok: false, error: MISSING_TABLE };
      throw new Error(error.message);
    }
    revalidatePath("/dashboard/calendar");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save the hours" };
  }
}

/** Mark a day off, or open it again; the result says which way it went. */
export async function toggleDayOff(day: string): Promise<DayOffResult> {
  try {
    if (weekdayOf(day) < 0) return { ok: false, error: "That is not a real day." };
    const db = supabaseDashboard();
    const { data, error } = await db.from("availability").select("days_off").eq("id", 1).maybeSingle();
    if (error) {
      if (error.code === "42P01") return { ok: false, error: MISSING_TABLE };
      throw new Error(error.message);
    }
    const current = (data?.days_off as string[] | null) ?? [];
    const off = !current.includes(day);
    const next = off ? [...current, day].sort() : current.filter((entry) => entry !== day);
    const { error: writeError } = await db.from("availability").upsert({ id: 1, days_off: next }, { onConflict: "id" });
    if (writeError) {
      if (writeError.code === "42P01") return { ok: false, error: MISSING_TABLE };
      throw new Error(writeError.message);
    }
    revalidatePath("/dashboard/calendar");
    return { ok: true, off };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not change the day" };
  }
}

async function setBookingStatus(id: string, status: "confirmed" | "cancelled"): Promise<CalendarActionResult> {
  try {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, error: "Unknown booking." };
    const { error } = await supabaseDashboard().from("bookings").update({ status }).eq("id", id);
    if (error) {
      if (error.code === "42P01") return { ok: false, error: MISSING_BOOKINGS };
      throw new Error(error.message);
    }
    revalidatePath("/dashboard/calendar");
    revalidatePath("/book");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not change the booking" };
  }
}

/** Accept a booking request: its slot stays held and the visitor can be answered. */
export async function confirmBooking(id: string): Promise<CalendarActionResult> {
  return setBookingStatus(id, "confirmed");
}

/** Drop a booking: the slot becomes free on /book again. */
export async function cancelBooking(id: string): Promise<CalendarActionResult> {
  return setBookingStatus(id, "cancelled");
}
