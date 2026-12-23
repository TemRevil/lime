"use server";

import { revalidatePath } from "next/cache";
import { getActiveBookings } from "@/lib/bookings/queries";
import { normalizeBookingRequest } from "@/lib/bookings/schema";
import { getAvailability } from "@/lib/calendar/queries";
import { BOOKING_DAYS, dayInZone, freeSlots } from "@/lib/calendar/slots";
import { supabaseDashboard } from "@/lib/supabase/dashboard";

export type BookingResult = { ok: true } | { ok: false; error: string; issues?: Record<string, string> };

/** How many requests one email may have waiting at once. */
const MAX_WAITING_PER_EMAIL = 3;

/**
 * A visitor asks for a slot.
 *
 * Public and unauthenticated, so it trusts nothing: the form is validated
 * (`normalizeBookingRequest`, honeypot included), and the slot must be one of
 * the free slots the page would show right now - recomputed here, so a stale or
 * forged time is refused. The booking lands as `pending`; the dashboard
 * confirms it.
 */
export async function requestBooking(input: unknown): Promise<BookingResult> {
  try {
    const now = new Date();
    const availability = await getAvailability();
    const request = normalizeBookingRequest(input, availability.slotMinutes, now);
    if (!request.ok) return request;

    const bookings = await getActiveBookings(now.toISOString());
    const free = freeSlots({
      from: dayInZone(now.toISOString(), availability.timezone),
      days: BOOKING_DAYS,
      hours: availability.hours,
      daysOff: availability.daysOff,
      slotMinutes: availability.slotMinutes,
      timezone: availability.timezone,
      bookings,
      now,
      limit: 1000,
    });
    if (!free.some((slot) => slot.start === request.value.starts_at)) {
      return { ok: false, error: "That time is no longer free - pick another.", issues: { slot: "Taken" } };
    }

    const db = supabaseDashboard();
    const since = new Date(now.getTime() - 86_400_000).toISOString();
    const { count } = await db
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("email", request.value.email)
      .neq("status", "cancelled")
      .gte("created_at", since);
    if ((count ?? 0) >= MAX_WAITING_PER_EMAIL) {
      return { ok: false, error: "You already have requests waiting - give it a day." };
    }

    const { error } = await db.from("bookings").insert({ ...request.value, status: "pending" });
    if (error) {
      if (error.code === "23505") {
        return { ok: false, error: "Someone just took that time - pick another.", issues: { slot: "Taken" } };
      }
      throw new Error(error.message);
    }

    revalidatePath("/book");
    revalidatePath("/dashboard/calendar");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not send the request" };
  }
}
