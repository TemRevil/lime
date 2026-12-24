/**
 * The audience numbers, from the raw `visitor_events` rows.
 *
 * A row is a page view (`section` null) or a section dwell (`section` and
 * `dwell_ms` set). Everything here is pure, so the numbers are
 * worked out the same way in the tests and in the MCP tools.
 */

/** The visitor_events columns the audience numbers read. */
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

type Device = "phone" | "tablet" | "desktop" | "unknown";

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
