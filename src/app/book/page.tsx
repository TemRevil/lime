import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { BookingForm } from "@/components/bookings/BookingForm";
import { getActiveBookings } from "@/lib/bookings/queries";
import { getAvailability } from "@/lib/calendar/queries";
import { BOOKING_DAYS, dayInZone, freeSlots, type Slot } from "@/lib/calendar/slots";
import styles from "@/components/bookings/bookings.module.css";

export const metadata: Metadata = {
  title: "Book a call | Mohand's Portfolio",
  robots: { index: false, follow: false },
};

/** The portfolio's booking page: the free slots of the next two weeks, from the dashboard's calendar. */
async function BookPage() {
  // Free slots start from now, so the page is request-time only.
  await connection();
  let slots: Slot[] = [];
  let timezone = "UTC";
  let open = true;
  try {
    const availability = await getAvailability();
    timezone = availability.timezone;
    const now = new Date();
    const bookings = await getActiveBookings(now.toISOString());
    slots = freeSlots({
      from: dayInZone(now.toISOString(), timezone),
      days: BOOKING_DAYS,
      hours: availability.hours,
      daysOff: availability.daysOff,
      slotMinutes: availability.slotMinutes,
      timezone,
      bookings,
      now,
      limit: 24,
    });
  } catch {
    // Not set up, or the database is away: no slots, a calm sentence.
    open = false;
  }

  return (
    <main id="main" className={styles.page}>
      <header className={styles.head}>
        <Link href="/" className={styles.back}>
          ← Back to the portfolio
        </Link>
        <h1 className={styles.title}>Book a call</h1>
        <p className={styles.sub}>Pick a free time, leave a note, and I will confirm it by email.</p>
      </header>
      {open ? (
        <BookingForm slots={slots} timezone={timezone} />
      ) : (
        <p className={styles.empty}>Booking is not open right now. Check back soon.</p>
      )}
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <BookPage />
    </Suspense>
  );
}
