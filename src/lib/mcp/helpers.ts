import { emptyProjectInput, slugify, type ProjectInput } from "@/lib/projects/schema";
import type { Booking } from "@/lib/bookings/queries";

/**
 * Pure helpers for the MCP server (`/api/mcp`): token checks, client grouping
 * and project create/patch shaping. Kept free of `server-only` and Supabase so
 * they are unit-tested like the rest of `lib/`; the server that uses them
 * lives in `src/lib/mcp/server.ts`.
 */

/** The env var a deployment sets to lock the MCP endpoint. Long random string. */
export const MCP_TOKEN_ENV = "MCP_TOKEN";

/** The token a request presents: `Authorization: Bearer …`, else `x-mcp-token`. */
export function mcpTokenFromHeaders(headers: Headers): string {
  const authorization = headers.get("authorization") ?? "";
  const bearer = /^Bearer\s+(.+)$/i.exec(authorization.trim());
  if (bearer?.[1]) return bearer[1].trim();
  return (headers.get("x-mcp-token") ?? "").trim();
}

/** Constant-time-ish equality: same length, then every character compared. */
export function tokensMatch(presented: string, expected: string | undefined): boolean {
  if (!expected || !presented || presented.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < presented.length; i++) diff |= presented.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

/** One client: every booking made with the same email, however they spelled the name. */
export type ClientSummary = {
  email: string;
  name: string;
  total: number;
  pending: number;
  confirmed: number;
  cancelled: number;
  last_booking_at: string;
  next_booking: { id: string; starts_at: string; ends_at: string; status: Booking["status"] } | null;
  bookings: Booking[];
};

/**
 * Fold booking rows into clients (grouped by email, case-insensitive).
 * The newest spelling of the name wins, `next_booking` is the soonest
 * not-cancelled booking still in the future. Sorted by last activity first.
 */
export function groupClients(bookings: readonly Booking[], now: Date = new Date()): ClientSummary[] {
  const byEmail = new Map<string, Booking[]>();
  for (const booking of bookings) {
    const key = booking.email.trim().toLowerCase();
    if (!key) continue;
    const rows = byEmail.get(key);
    if (rows) rows.push(booking);
    else byEmail.set(key, [booking]);
  }
  const clients: ClientSummary[] = [];
  for (const [email, rows] of byEmail) {
    const sorted = [...rows].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    const upcoming = sorted.find(
      (row) => row.status !== "cancelled" && Date.parse(row.starts_at) >= now.getTime(),
    );
    clients.push({
      email,
      name: sorted[sorted.length - 1]?.name ?? "",
      total: sorted.length,
      pending: sorted.filter((row) => row.status === "pending").length,
      confirmed: sorted.filter((row) => row.status === "confirmed").length,
      cancelled: sorted.filter((row) => row.status === "cancelled").length,
      last_booking_at: sorted[sorted.length - 1]?.starts_at ?? "",
      next_booking: upcoming
        ? { id: upcoming.id, starts_at: upcoming.starts_at, ends_at: upcoming.ends_at, status: upcoming.status }
        : null,
      bookings: sorted,
    });
  }
  return clients.sort((a, b) => b.last_booking_at.localeCompare(a.last_booking_at));
}

/** The patchable project fields an MCP caller may send (everything but id/timestamps). */
export type ProjectPatch = Partial<ProjectInput>;

/**
 * A create means "only the fields worth typing": title/tagline/tech are the
 * caller's job, the slug is derived from the title when it is not given, and
 * the rest falls back to the dashboard form's empty values. The result is a
 * full `ProjectInput`, ready for the same schema the dashboard validates with.
 */
export function projectInputFromCreate(patch: ProjectPatch & { title: string }): ProjectInput {
  const merged: ProjectInput = { ...emptyProjectInput, ...stripUndefined(patch) };
  if (!merged.slug?.trim()) merged.slug = slugify(merged.title);
  return merged;
}

/** Apply an edit on top of what is stored, so Claude only sends what changed. */
export function projectInputFromPatch(current: ProjectInput, patch: ProjectPatch): ProjectInput {
  return { ...current, ...stripUndefined(patch) };
}

function stripUndefined<T extends Record<string, unknown>>(value: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (entry !== undefined) (out as Record<string, unknown>)[key] = entry;
  }
  return out;
}
