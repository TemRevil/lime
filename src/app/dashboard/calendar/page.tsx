import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DashboardGate } from "@/components/dashboard/SetupNotice";
import { CalendarView } from "@/components/dashboard/CalendarView";
import { getBookings, type Booking } from "@/lib/bookings/queries";
import type { Availability } from "@/lib/calendar/availability";
import { DEFAULT_AVAILABILITY, getAvailability } from "@/lib/calendar/queries";
import styles from "@/components/dashboard/projects.module.css";

export const metadata: Metadata = {
  title: "Calendar · Dashboard",
  robots: { index: false, follow: false },
};

async function CalendarPage() {
  // The grid is anchored on today, so the page is request-time only.
  await connection();
  let initial: Availability;
  let missing = false;
  try {
    initial = await getAvailability();
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!message.includes("does not exist")) throw error;
    initial = DEFAULT_AVAILABILITY;
    missing = true;
  }

  let bookings: Booking[] = [];
  try {
    // From yesterday on, so today's earlier slots still show.
    const from = new Date();
    from.setUTCDate(from.getUTCDate() - 1);
    bookings = await getBookings(from.toISOString());
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!message.includes("does not exist")) throw error;
  }

  return (
    <div className={styles.shell}>
      {missing ? (
        <p className={styles.notice}>
          The availability table is missing. Apply{" "}
          <code>supabase/migrations/20261223150000_availability.sql</code> in Supabase.
        </p>
      ) : null}
      <CalendarView initial={initial} bookings={bookings} />
    </div>
  );
}

// Blank on --bg until the content streams in (see AGENTS.md: nothing typed before the loader pattern).
export default function Page() {
  return (
    <Suspense fallback={<main style={{ minHeight: "100dvh" }} />}>
      <DashboardGate>
        <CalendarPage />
      </DashboardGate>
    </Suspense>
  );
}
