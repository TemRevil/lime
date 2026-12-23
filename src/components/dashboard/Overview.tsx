import Link from "next/link";
import type { DayCount } from "@/lib/analytics/visits";
import { timeAgo, topProjects } from "@/lib/dashboard/summary";
import type { ProjectCategory } from "@/lib/projects/schema";
import { formatViews } from "@/lib/projects/views";
import { ProjectIcon } from "./ProjectIcon";
import styles from "./overview.module.css";
import shared from "./projects.module.css";

/** What the overview needs from a project row; a full Project satisfies it. */
export type OverviewProject = {
  id: string;
  title: string;
  slug: string;
  category: ProjectCategory;
  published: boolean;
  updated_at: string;
};

type Props = {
  projects: OverviewProject[];
  /** Total views per project id (the private `project_views` totals). */
  views: Record<string, number>;
  /** Project views per day, oldest first. */
  viewSeries: DayCount[];
  /** Page visits per day, oldest first. */
  visitSeries: DayCount[];
  tagCount: number;
  /** False when `visitor_events` could not be read (its migration is not applied yet). */
  visitsAvailable: boolean;
  /** Fixed "now" for tests; the request time otherwise. */
  now?: Date;
};

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className={styles.stat}>
      <dt>{label}</dt>
      <dd>
        {value}
        {hint ? <small>{hint}</small> : null}
      </dd>
    </div>
  );
}

/**
 * The dashboard home: the numbers that matter at a glance - project views,
 * visits, published/draft split - a 30-day visits chart, the most-viewed
 * projects and the latest edits. Reads only props, so it renders on the server.
 */
export function Overview({ projects, views, viewSeries, visitSeries, tagCount, visitsAvailable, now }: Props) {
  const at = now ?? new Date();
  const totalViews = Object.values(views).reduce((sum, count) => sum + count, 0);
  const weekViews = viewSeries.slice(-7).reduce((sum, day) => sum + day.count, 0);
  const weekVisits = visitSeries.slice(-7).reduce((sum, day) => sum + day.count, 0);
  const published = projects.filter((project) => project.published).length;
  const recent = [...projects].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 5);
  const top = topProjects(projects, views, 5);

  const visitTotal = visitSeries.reduce((sum, day) => sum + day.count, 0);
  const peak = Math.max(1, ...visitSeries.map((day) => day.count));

  return (
    <>
      <header className={shared.head}>
        <div>
          <h1 className={shared.title}>Dashboard</h1>
          <p className={shared.sub}>Everything on the site, at a glance.</p>
        </div>
        <p className={shared.headActions}>
          <Link href="/dashboard/projects" className={shared.primary}>
            New project
          </Link>
          <Link href="/dashboard/tags" className={shared.ghost}>
            Manage tags
          </Link>
          <Link href="/dashboard/settings" className={shared.ghost}>
            Settings
          </Link>
        </p>
      </header>

      <dl className={styles.stats}>
        <Stat label="Project views" value={formatViews(totalViews)} hint={`${formatViews(weekViews)} in the last 7 days`} />
        <Stat label="Visits · last 7 days" value={formatViews(weekVisits)} />
        <Stat label="Published" value={formatViews(published)} />
        <Stat label="Drafts" value={formatViews(projects.length - published)} />
        <Stat label="Tags" value={formatViews(tagCount)} />
      </dl>

      <section className={styles.panel} aria-labelledby="visits-title">
        <header className={styles.panelHead}>
          <h2 id="visits-title" className={styles.panelTitle}>
            Visits
          </h2>
          <span className={styles.panelMeta}>last 30 days · {formatViews(visitTotal)}</span>
        </header>
        {!visitsAvailable ? (
          <p className={styles.empty}>
            Visits need the <code>visitor_events</code> migration.
          </p>
        ) : visitTotal === 0 ? (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>No visits yet</p>
            <p>It fills in as people open the site.</p>
          </div>
        ) : (
          <div
            className={styles.chart}
            role="img"
            aria-label={`Visits per day over the last 30 days, ${formatViews(visitTotal)} in total`}
          >
            {visitSeries.map((day) => (
              <span
                key={day.day}
                className={styles.bar}
                style={{ height: `${Math.max(2, Math.round((day.count / peak) * 100))}%` }}
                title={`${day.day}: ${day.count}`}
              />
            ))}
          </div>
        )}
      </section>

      <div className={styles.columns}>
        <section className={styles.panel} aria-labelledby="top-title">
          <header className={styles.panelHead}>
            <h2 id="top-title" className={styles.panelTitle}>
              Top projects
            </h2>
            <Link href="/dashboard/projects" className={styles.panelLink}>
              All projects
            </Link>
          </header>
          {top.length === 0 ? (
            <p className={styles.empty}>No projects yet.</p>
          ) : (
            <ol className={styles.topList} aria-label="Top projects">
              {top.map((project, index) => (
                <li key={project.id} className={styles.topItem}>
                  <span className={styles.rank}>{String(index + 1).padStart(2, "0")}</span>
                  <ProjectIcon category={project.category} className={styles.topIcon} />
                  <span className={styles.topTitle}>{project.title}</span>
                  {project.published ? null : <span className={styles.badge}>Draft</span>}
                  <span className={styles.topViews}>{formatViews(views[project.id] ?? 0)}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className={styles.panel} aria-labelledby="recent-title">
          <header className={styles.panelHead}>
            <h2 id="recent-title" className={styles.panelTitle}>
              Recent activity
            </h2>
          </header>
          {recent.length === 0 ? (
            <p className={styles.empty}>Nothing edited yet.</p>
          ) : (
            <ul className={styles.recentList} aria-label="Recent activity">
              {recent.map((project) => (
                <li key={project.id} className={styles.recentItem}>
                  <span className={styles.recentTitle}>{project.title}</span>
                  <span className={styles.recentAge}>{timeAgo(project.updated_at, at)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
