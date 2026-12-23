import "server-only";
import type { AudienceRow } from "@/lib/analytics/audience";
import { supabaseDashboard } from "@/lib/supabase/dashboard";

/** The first day still inside a `days`-day window ending today, as `YYYY-MM-DD`. */
function since(days: number, today: Date): string {
  // UTC arithmetic, the same day keys the charts use (see lib/analytics/visits).
  const end = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return new Date(end - (days - 1) * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Raw visit rows for the last `days` days, one per page opened.
 *
 * `visitor_events` has no policy for the public keys, so this read needs the
 * server-only secret key; the public site never sees these numbers.
 */
export async function getVisitDayRows(
  days: number,
  today: Date = new Date(),
): Promise<{ viewed_on: string }[]> {
  const { data, error } = await supabaseDashboard()
    .from("visitor_events")
    .select("viewed_on")
    .gte("viewed_on", since(days, today))
    .order("viewed_on", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as { viewed_on: string }[];
}

/** Project views per day per project for the last `days` days, for the overview and analytics. */
export async function getProjectViewRows(
  days: number,
  today: Date = new Date(),
): Promise<{ project_id: string; viewed_on: string; count: number | string }[]> {
  const { data, error } = await supabaseDashboard()
    .from("project_views")
    .select("project_id, viewed_on, count")
    .gte("viewed_on", since(days, today))
    .order("viewed_on", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as { project_id: string; viewed_on: string; count: number | string }[];
}

const AUDIENCE_COLUMNS =
  "path, lang, country, viewport_width, viewport_height, section, dwell_ms, session_id, created_at";

/** The visitor_events rows of the last `days` days, oldest first, for the audience page. */
export async function getAudienceRows(days: number, today: Date = new Date()): Promise<AudienceRow[]> {
  const { data, error } = await supabaseDashboard()
    .from("visitor_events")
    .select(AUDIENCE_COLUMNS)
    .gte("viewed_on", since(days, today))
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as AudienceRow[];
}

/**
 * Fold raw events older than `keepDays` into `visitor_daily` and delete them
 * (the SQL function in 20261223140000_visitor_sessions.sql).
 */
export async function rollupVisits(keepDays = 90): Promise<void> {
  const { error } = await supabaseDashboard().rpc("rollup_visits", { keep_days: keepDays });
  if (error) throw new Error(error.message);
}
