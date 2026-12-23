import Link from "next/link";
import { formatViews, percentChange, sparkPath } from "@/lib/projects/views";
import styles from "./analytics.module.css";
import shared from "./projects.module.css";

export type AnalyticsProject = { id: string; title: string; published: boolean };

/** One project's line: views in the range, in the range before, and the daily shape. */
export type AnalyticsRow = {
  project: AnalyticsProject;
  current: number;
  previous: number;
  series: number[];
};

const RANGES = [7, 30, 90] as const;

function changeLabel(current: number, previous: number): string {
  if (previous <= 0) return current > 0 ? "new" : "-";
  const change = percentChange(current, previous) ?? 0;
  return `${change > 0 ? "+" : ""}${change}%`;
}

/**
 * The analytics screen: each project with its views in the chosen range, the
 * daily sparkline and the change against the range before it. Most viewed
 * first; the range is a link, so the page stays a server component.
 */
export function AnalyticsView({ days, rows }: { days: number; rows: AnalyticsRow[] }) {
  const ranked = [...rows].sort(
    (a, b) => b.current - a.current || a.project.title.localeCompare(b.project.title),
  );

  return (
    <>
      <header className={shared.head}>
        <div>
          <h1 className={shared.title}>Analytics</h1>
          <p className={shared.sub}>Project page views, and how the range compares with the one before it.</p>
        </div>
        <nav className={styles.ranges} aria-label="Range">
          {RANGES.map((range) => (
            <Link
              key={range}
              href={`/dashboard/analytics?days=${range}`}
              className={styles.range}
              aria-current={range === days ? "true" : undefined}
            >
              {range} days
            </Link>
          ))}
        </nav>
      </header>

      {ranked.length === 0 ? (
        <p className={styles.empty}>No views in this range yet.</p>
      ) : (
        <ul className={styles.list} aria-label="Projects by views">
          {ranked.map(({ project, current, previous, series }) => (
            <li key={project.id} className={styles.item}>
              <span className={styles.name}>
                {project.title}
                {project.published ? null : <span className={styles.badge}>Draft</span>}
              </span>
              <svg className={styles.spark} viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">
                <path d={sparkPath(series, 100, 24)} />
              </svg>
              <span className={styles.views}>{formatViews(current)}</span>
              <span className={styles.change} data-trend={current === previous ? "same" : current > previous ? "up" : "down"}>
                {changeLabel(current, previous)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
