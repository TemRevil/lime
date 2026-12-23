/** One row of the private `project_views` table (see the project_views migration). */
export type ProjectViewRow = { project_id: string; count: number | string };

/**
 * Total views per project id, from the per-day rows.
 *
 * `count` is a Postgres bigint, which arrives as a JSON number; strings are
 * accepted too so a driver change cannot silently drop counts.
 */
export function sumViewTotals(rows: readonly ProjectViewRow[]): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const row of rows) {
    const count = Number(row.count);
    if (!Number.isFinite(count) || count <= 0) continue;
    totals[row.project_id] = (totals[row.project_id] ?? 0) + count;
  }
  return totals;
}

/** "1,234": one pinned locale, so the dashboard reads the same everywhere. */
export function formatViews(count: number): string {
  return new Intl.NumberFormat("en-US").format(count);
}
