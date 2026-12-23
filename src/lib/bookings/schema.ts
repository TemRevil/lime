/**
 * What a booking request must be before it may touch the database.
 *
 * The public form sends it, so nothing is trusted: lengths are capped, the
 * email must look like one, the slot must be a real instant in the future, and
 * the hidden honeypot field must stay empty. Whether the slot is actually free
 * is checked by the action against `freeSlots`.
 */

export type BookingRequest = {
  starts_at: string;
  ends_at: string;
  name: string;
  email: string;
  note: string;
};

export type BookingValidation =
  | { ok: true; value: BookingRequest }
  | { ok: false; error: string; issues?: Record<string, string> };

const NAME_MAX = 80;
const EMAIL_MAX = 200;
const NOTE_MAX = 2000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates the form body and shapes the booking row.
 *
 * `slotMinutes` comes from the saved availability, so the end of the booking
 * is the slot's own length, never something the browser chose.
 */
export function normalizeBookingRequest(
  input: unknown,
  slotMinutes: number,
  now: Date,
): BookingValidation {
  if (!input || typeof input !== "object") return { ok: false, error: "Fill in the form first." };
  const body = input as Record<string, unknown>;

  // A bot fills every field it finds; a person never sees this one.
  if (typeof body.website === "string" && body.website.trim()) {
    return { ok: false, error: "Could not send the request." };
  }

  const issues: Record<string, string> = {};

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) issues.name = "Tell us your name";
  else if (name.length > NAME_MAX) issues.name = `Keep the name under ${NAME_MAX} characters`;

  const email = typeof body.email === "string" ? body.email.trim() : "";
  if (!email) issues.email = "Add an email so the reply can reach you";
  else if (email.length > EMAIL_MAX || !EMAIL.test(email)) issues.email = "That does not look like an email";

  const slot = typeof body.slot === "string" ? body.slot : "";
  const starts = new Date(slot);
  if (!slot || Number.isNaN(starts.getTime())) issues.slot = "Pick one of the times";
  else if (starts <= now) issues.slot = "That time has passed - pick another";

  if (Object.keys(issues).length > 0) return { ok: false, error: "Check the highlighted fields", issues };

  const note = typeof body.note === "string" ? body.note.trim().slice(0, NOTE_MAX) : "";
  return {
    ok: true,
    value: {
      starts_at: starts.toISOString(),
      ends_at: new Date(starts.getTime() + slotMinutes * 60_000).toISOString(),
      name,
      email,
      note,
    },
  };
}
