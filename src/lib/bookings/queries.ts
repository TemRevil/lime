import "server-only";
import { supabaseDashboard } from "@/lib/supabase/dashboard";

/** A booking request (see 20261223160000_bookings.sql). */
export type Booking = {
  id: string;
  name: string;
  email: string;
  note: string;
  starts_at: string;
  ends_at: string;
  status: "pending" | "confirmed" | "cancelled";
  created_at: string;
};

const COLUMNS = "id, name, email, note, starts_at, ends_at, status, created_at";

/**
 * Bookings from `from` on, soonest first, for the dashboard list.
 *
 * `bookings` has no policy for the public keys, so this read needs the
 * server-only secret key; names and emails never reach the public site.
 */
export async function getBookings(from: string): Promise<Booking[]> {
  const { data, error } = await supabaseDashboard()
    .from("bookings")
    .select(COLUMNS)
    .gte("starts_at", from)
    .order("starts_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as Booking[];
}

/** The bookings that still hold a slot (pending or confirmed), for the slot math. */
export async function getActiveBookings(from: string): Promise<Booking[]> {
  const { data, error } = await supabaseDashboard()
    .from("bookings")
    .select(COLUMNS)
    .gte("starts_at", from)
    .neq("status", "cancelled")
    .order("starts_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as Booking[];
}
