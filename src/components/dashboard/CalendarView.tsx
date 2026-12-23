"use client";

import { useMemo, useState } from "react";
import { cancelBooking, confirmBooking, saveAvailability, toggleDayOff } from "@/app/dashboard/calendar/actions";
import {
  hoursToRecord,
  isWorkingDay,
  monthGrid,
  WEEKDAYS,
  WEEKDAY_NAMES,
  type Availability,
  type WeekHours,
} from "@/lib/calendar/availability";
import { dayInZone } from "@/lib/calendar/slots";
import styles from "./calendar.module.css";
import shared from "./projects.module.css";

/** What the grid and the bookings list need from a booking row. */
export type CalendarBooking = {
  id: string;
  name: string;
  email: string;
  starts_at: string;
  status: "pending" | "confirmed" | "cancelled";
};

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function longDay(day: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${day}T00:00:00Z`));
}

function zoneList(current: string): string[] {
  let zones = ["UTC"];
  try {
    const supported = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf;
    if (supported) zones = supported("timeZone");
  } catch {
    // keep UTC
  }
  return [...new Set([current || "UTC", ...zones])].sort((a, b) => a.localeCompare(b));
}

/**
 * The calendar dashboard: a month grid of working days and days off, and the
 * editor for the week's hours, the timezone and the slot length.
 *
 * Days are plain date keys; clicking a day marks it off (or opens it again)
 * through the server action, and the editor saves the whole week in one go.
 * Bookings join the same grid in the next step.
 */
export function CalendarView({
  initial,
  today,
  bookings: initialBookings = [],
}: {
  initial: Availability;
  today?: string;
  bookings?: CalendarBooking[];
}) {
  const now = today ?? new Date().toISOString().slice(0, 10);
  const [year, setYear] = useState(Number(now.slice(0, 4)));
  const [month, setMonth] = useState(Number(now.slice(5, 7)) - 1);
  const [week, setWeek] = useState(initial.hours);
  const [daysOff, setDaysOff] = useState(() => new Set(initial.daysOff));
  const [bookings, setBookings] = useState(initialBookings);
  const [timezone, setTimezone] = useState(initial.timezone);
  const [slot, setSlot] = useState(initial.slotMinutes);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const grid = useMemo(() => monthGrid(year, month), [year, month]);
  const zones = useMemo(() => zoneList(timezone), [timezone]);
  const shownBookings = bookings.filter((booking) => booking.status !== "cancelled");
  const bookedDays = useMemo(() => {
    const days = new Map<string, number>();
    for (const booking of bookings) {
      if (booking.status === "cancelled") continue;
      const day = dayInZone(booking.starts_at, timezone);
      days.set(day, (days.get(day) ?? 0) + 1);
    }
    return days;
  }, [bookings, timezone]);

  function when(iso: string): string {
    return new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: timezone,
    }).format(new Date(iso));
  }

  async function setStatus(id: string, status: "confirmed" | "cancelled") {
    const result = status === "confirmed" ? await confirmBooking(id) : await cancelBooking(id);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    setBookings((current) => current.map((booking) => (booking.id === id ? { ...booking, status } : booking)));
    setMessage("");
  }

  function shift(delta: number) {
    const next = new Date(Date.UTC(year, month + delta, 1));
    setYear(next.getUTCFullYear());
    setMonth(next.getUTCMonth());
  }

  async function toggle(day: string) {
    const result = await toggleDayOff(day);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    setDaysOff((current) => {
      const next = new Set(current);
      if (result.off) next.add(day);
      else next.delete(day);
      return next;
    });
    setMessage("");
  }

  async function save() {
    setBusy(true);
    const result = await saveAvailability({ timezone, slotMinutes: slot, hours: hoursToRecord(week) });
    setBusy(false);
    setMessage(result.ok ? "Hours saved." : result.error);
  }

  function updateDay(index: number, field: "start" | "end", value: string) {
    setWeek((current) =>
      current.map((hours, i) => {
        if (i !== index) return hours;
        const base = hours ?? { start: "09:00", end: "17:00" };
        return { ...base, [field]: value };
      }),
    );
  }

  const setDay = (index: number, hours: WeekHours[number]) =>
    setWeek((current) => current.map((day, i) => (i === index ? hours : day)));

  return (
    <>
      <header className={shared.head}>
        <div>
          <h1 className={shared.title}>Calendar</h1>
          <p className={shared.sub}>Your working hours, the days you are off, and the slots visitors will see.</p>
        </div>
      </header>

      <div className={styles.wrap}>
        <section className={styles.panel} aria-labelledby="calendar-month">
          <header className={styles.monthHead}>
            <button type="button" className={styles.navButton} aria-label="Previous month" onClick={() => shift(-1)}>
              ‹
            </button>
            <h2 id="calendar-month" className={styles.monthTitle}>
              {MONTHS[month]} {year}
            </h2>
            <button type="button" className={styles.navButton} aria-label="Next month" onClick={() => shift(1)}>
              ›
            </button>
          </header>

          <div className={styles.weekdays} aria-hidden="true">
            {WEEKDAYS.map((name) => (
              <span key={name}>{name}</span>
            ))}
          </div>

          <ol className={styles.grid}>
            {grid.map((day, cell) => (
              <li key={cell} className={styles.cell}>
                {day
                  ? (() => {
                      const off = daysOff.has(day);
                      const working = isWorkingDay(week, [...daysOff], day);
                      const booked = bookedDays.get(day) ?? 0;
                      return (
                        <button
                          type="button"
                          className={styles.day}
                          data-off={off}
                          data-working={working}
                          data-today={day === now}
                          aria-pressed={off}
                          aria-label={`${longDay(day)}${off ? ", day off" : working ? ", working day" : ""}${
                            booked > 0 ? `, ${booked} booking${booked === 1 ? "" : "s"}` : ""
                          }`}
                          onClick={() => void toggle(day)}
                        >
                          {Number(day.slice(8, 10))}
                          {booked > 0 ? <span className={styles.bookedDot} aria-hidden="true" /> : null}
                        </button>
                      );
                    })()
                  : null}
              </li>
            ))}
          </ol>
          <p className={styles.hint}>Click a day to mark it off, or click it again to open it.</p>
        </section>

        <section className={styles.panel} aria-labelledby="hours-title">
          <h2 id="hours-title" className={styles.monthTitle}>
            Working hours
          </h2>
          <div className={styles.week}>
            {WEEKDAY_NAMES.map((name, index) => (
              <div key={name} className={styles.hoursRow}>
                <span className={styles.hoursDay}>{name}</span>
                {week[index] ? (
                  <>
                    <input
                      type="time"
                      className={styles.time}
                      value={week[index]!.start}
                      aria-label={`${name} from`}
                      onChange={(event) => updateDay(index, "start", event.target.value)}
                    />
                    <span aria-hidden="true" className={styles.dash}>
                      -
                    </span>
                    <input
                      type="time"
                      className={styles.time}
                      value={week[index]!.end}
                      aria-label={`${name} to`}
                      onChange={(event) => updateDay(index, "end", event.target.value)}
                    />
                    <button type="button" className={styles.smallGhost} onClick={() => setDay(index, null)}>
                      Off
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className={styles.smallGhost}
                    onClick={() => setDay(index, { start: "09:00", end: "17:00" })}
                  >
                    Add hours
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className={styles.fields}>
            <label className={styles.field}>
              Timezone
              <select value={timezone} onChange={(event) => setTimezone(event.target.value)}>
                {zones.map((zone) => (
                  <option key={zone} value={zone}>
                    {zone}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.field}>
              Slot (minutes)
              <input
                type="number"
                min={10}
                max={240}
                step={5}
                value={slot}
                onChange={(event) => setSlot(Number(event.target.value))}
              />
            </label>
          </div>

          <button type="button" className={shared.primary} onClick={() => void save()} disabled={busy}>
            {busy ? "Saving..." : "Save hours"}
          </button>
          {message ? (
            <p role="status" className={styles.message}>
              {message}
            </p>
          ) : null}
        </section>
      </div>

      <section className={`${styles.panel} ${styles.bookings}`} aria-labelledby="bookings-title">
        <h2 id="bookings-title" className={styles.monthTitle}>
          Bookings
        </h2>
        {shownBookings.length === 0 ? (
          <p className={styles.hint}>
            No bookings yet. Visitors ask for a time on <code>/book</code> and they show up here.
          </p>
        ) : (
          <ul className={styles.bookingList}>
            {shownBookings.map((booking) => (
              <li key={booking.id} className={styles.booking}>
                <span className={styles.bookingWho}>
                  <span className={styles.bookingName}>{booking.name}</span>
                  <a href={`mailto:${booking.email}`} className={styles.bookingMail}>
                    {booking.email}
                  </a>
                </span>
                <span className={styles.bookingWhen}>{when(booking.starts_at)}</span>
                <span className={styles.bookingStatus} data-status={booking.status}>
                  {booking.status}
                </span>
                <span className={styles.bookingActions}>
                  {booking.status === "pending" ? (
                    <button
                      type="button"
                      className={styles.smallGhost}
                      aria-label={`Confirm booking from ${booking.name}`}
                      onClick={() => void setStatus(booking.id, "confirmed")}
                    >
                      Confirm
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={styles.smallGhost}
                    aria-label={`Cancel booking from ${booking.name}`}
                    onClick={() => void setStatus(booking.id, "cancelled")}
                  >
                    Cancel
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
