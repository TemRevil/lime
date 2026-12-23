/**
 * What the audience page shows, from the raw `visitor_events` rows.
 *
 * A row is a page view (`section` null) or a section dwell (`section` and
 * `dwell_ms` set). Everything here is pure, so the numbers on the dashboard are
 * worked out the same way in the tests and in the page.
 */

/** The visitor_events columns the audience page reads. */
export type AudienceRow = {
  path: string;
  lang: string;
  country: string | null;
  viewport_width: number | null;
  viewport_height: number | null;
  section: string | null;
  dwell_ms: number | null;
  session_id: string | null;
  created_at: string;
};

/** One named total, ready to list. */
export type Count = { label: string; count: number };

export type Device = "phone" | "tablet" | "desktop" | "unknown";

/** A screen width as a device bucket. Width is what decides; unknown stays honest. */
export function bucketViewport(width: number | null): Device {
  if (width === null || !Number.isFinite(width) || width <= 0) return "unknown";
  if (width < 640) return "phone";
  if (width < 1024) return "tablet";
  return "desktop";
}

/** Groups rows by a key, drops empty keys, and sorts the largest group first (ties by label). */
export function countBy<T>(rows: readonly T[], key: (row: T) => string | null): Count[] {
  const groups = new Map<string, number>();
  for (const row of rows) {
    const label = key(row);
    if (!label) continue;
    groups.set(label, (groups.get(label) ?? 0) + 1);
  }
  return [...groups]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

/** Total dwell time per section, the section that holds people longest first. */
export function sectionTime(rows: readonly AudienceRow[]): Count[] {
  const groups = new Map<string, number>();
  for (const row of rows) {
    if (!row.section) continue;
    const ms = typeof row.dwell_ms === "number" && row.dwell_ms > 0 ? row.dwell_ms : 0;
    groups.set(row.section, (groups.get(row.section) ?? 0) + ms);
  }
  return [...groups]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

/** "45 s", "1 m 5 s", "1 h 0 m": a duration as short as it can be while staying readable. */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  if (total < 60) return `${total} s`;
  const minutes = Math.floor(total / 60);
  if (minutes < 60) return `${minutes} m ${total % 60} s`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} m`;
}

/** One thing a visitor did, in the timeline. */
export type SessionEvent = { at: string; label: string };

/** One visitor's events, tied together by the tab-session id. */
export type Session = { id: string; last: string; events: SessionEvent[] };

function toEvent(row: AudienceRow): SessionEvent {
  if (row.section) {
    const time = typeof row.dwell_ms === "number" ? formatDuration(row.dwell_ms) : "no time";
    return { at: row.created_at, label: `${row.section} · ${time}` };
  }
  return { at: row.created_at, label: `Opened ${row.path}` };
}

/** The latest visitor sessions, newest first, each with its events in order. */
export function buildSessions(rows: readonly AudienceRow[], limit = 6): Session[] {
  const byId = new Map<string, AudienceRow[]>();
  for (const row of rows) {
    if (!row.session_id) continue;
    const events = byId.get(row.session_id) ?? [];
    events.push(row);
    byId.set(row.session_id, events);
  }
  const sessions: Session[] = [];
  for (const [id, events] of byId) {
    events.sort((a, b) => a.created_at.localeCompare(b.created_at));
    sessions.push({ id, last: events[events.length - 1].created_at, events: events.map(toEvent) });
  }
  return sessions.sort((a, b) => b.last.localeCompare(a.last)).slice(0, limit);
}
