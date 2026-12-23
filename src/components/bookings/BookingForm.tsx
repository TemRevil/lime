"use client";

import { useState, type FormEvent } from "react";
import { requestBooking } from "@/app/book/actions";
import type { Slot } from "@/lib/calendar/slots";
import styles from "./bookings.module.css";

function dayLabel(day: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${day}T00:00:00Z`));
}

function groupByDay(slots: Slot[]): Array<[string, Slot[]]> {
  const groups = new Map<string, Slot[]>();
  for (const slot of slots) {
    const list = groups.get(slot.day) ?? [];
    list.push(slot);
    groups.set(slot.day, list);
  }
  return [...groups];
}

/**
 * The public booking form: pick one of the free slots, leave a name, an email
 * and an optional note. The hidden `website` field is a honeypot - a person
 * never sees it, a bot fills it in - and the action refuses it.
 */
export function BookingForm({ slots, timezone }: { slots: Slot[]; timezone: string }) {
  const [slot, setSlot] = useState(slots[0]?.start ?? "");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [issues, setIssues] = useState<Record<string, string>>({});

  if (slots.length === 0) {
    return (
      <p className={styles.empty}>
        No free times in the next two weeks. Check back soon - the calendar fills in as times open.
      </p>
    );
  }

  if (done) {
    return (
      <p className={styles.done} role="status">
        Request sent. You will get a reply at {email} to confirm the time.
      </p>
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const result = await requestBooking({ slot, name, email, note, website });
    setBusy(false);
    if (result.ok) {
      setDone(true);
      return;
    }
    setError(result.error);
    setIssues(result.issues ?? {});
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <fieldset className={styles.slots}>
        <legend className={styles.legend}>Pick a time ({timezone})</legend>
        {groupByDay(slots).map(([day, daySlots]) => (
          <div key={day} className={styles.dayGroup}>
            <p className={styles.dayLabel}>{dayLabel(day)}</p>
            <div className={styles.chips}>
              {daySlots.map((entry) => (
                <label key={entry.start} className={styles.chip} data-picked={slot === entry.start}>
                  <input
                    type="radio"
                    name="slot"
                    value={entry.start}
                    checked={slot === entry.start}
                    onChange={() => setSlot(entry.start)}
                  />
                  {entry.time}
                </label>
              ))}
            </div>
          </div>
        ))}
        {issues.slot ? <p className={styles.issue}>{issues.slot}</p> : null}
      </fieldset>

      <label className={styles.field}>
        Name
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoComplete="name"
          aria-invalid={Boolean(issues.name)}
        />
        {issues.name ? <span className={styles.issue}>{issues.name}</span> : null}
      </label>

      <label className={styles.field}>
        Email
        <input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          aria-invalid={Boolean(issues.email)}
        />
        {issues.email ? <span className={styles.issue}>{issues.email}</span> : null}
      </label>

      <label className={styles.field}>
        What is it about? (optional)
        <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={4} maxLength={2000} />
      </label>

      {/* Honeypot: hidden from people, irresistible to bots. */}
      <div className={styles.honeypot} aria-hidden="true">
        <label>
          Website
          <input tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
        </label>
      </div>

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}

      <button type="submit" className={styles.submit} disabled={busy || !slot}>
        {busy ? "Sending..." : "Request this time"}
      </button>
    </form>
  );
}
