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

/** How much a range moved against the one before it, in percent; null when there is nothing to compare. */
export function percentChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

/** An SVG path through the values, the biggest at the top; a flat line at the bottom when all are zero. */
export function sparkPath(values: readonly number[], width: number, height: number): string {
  if (values.length === 0) return "";
  const max = Math.max(1, ...values);
  const step = values.length === 1 ? 0 : width / (values.length - 1);
  return values
    .map((value, index) => {
      const x = Math.round(index * step * 100) / 100;
      const y = Math.round((height - (value / max) * height) * 100) / 100;
      return `${index === 0 ? "M" : "L"}${x},${y}`;
    })
    .join(" ");
}
