import {
  bucketViewport,
  buildSessions,
  countBy,
  formatDuration,
  sectionTime,
  type AudienceRow,
  type Count,
} from "@/lib/analytics/audience";
import styles from "./audience.module.css";
import shared from "./projects.module.css";

const LANGUAGE: Record<string, string> = { en: "English", ar: "Arabic" };
const DEVICE: Record<string, string> = { phone: "Phone", tablet: "Tablet", desktop: "Desktop", unknown: "Unknown" };

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.stat}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  const id = `audience-${title.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <section className={styles.panel} aria-labelledby={id}>
      <h2 id={id} className={styles.panelTitle}>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Ranked({ items, format }: { items: Count[]; format?: (count: number) => string }) {
  if (items.length === 0) return <p className={styles.empty}>Nothing yet.</p>;
  return (
    <ul className={styles.ranked}>
      {items.map((item) => (
        <li key={item.label} className={styles.rankedRow}>
          <span className={styles.rankedLabel}>{item.label}</span>
          <span className={styles.rankedCount}>{format ? format(item.count) : item.count}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The audience page's screen: who visited, in which language, from where, on
 * what screen, which sections held them, and the latest visitor timelines.
 *
 * It reads only `rows` (the `visitor_events` window) so the page stays a thin
 * data loader and the summaries are the tested pure helpers in
 * `lib/analytics/audience`.
 */
export function AudienceView({ rows }: { rows: AudienceRow[] }) {
  const pages = rows.filter((row) => !row.section);
  const languages = countBy(pages, (row) => LANGUAGE[row.lang] ?? null);
  const countries = countBy(pages, (row) => row.country);
  const screens = countBy(pages, (row) => DEVICE[bucketViewport(row.viewport_width)] ?? null);
  const sections = sectionTime(rows);
  const sessions = buildSessions(rows);
  const visitors = new Set(rows.map((row) => row.session_id).filter(Boolean)).size;

  return (
    <>
      <header className={shared.head}>
        <div>
          <h1 className={shared.title}>Audience</h1>
          <p className={shared.sub}>The last 30 days: who came, what they looked at, and how long.</p>
        </div>
      </header>

      {rows.length === 0 ? (
        <p className={styles.empty}>No visits in this window yet.</p>
      ) : (
        <>
          <dl className={styles.stats}>
            <Stat label="Visits" value={String(pages.length)} />
            <Stat label="Sessions" value={String(visitors)} />
            <Stat label="Countries" value={String(countries.length)} />
            <Stat label="Sections seen" value={String(sections.length)} />
          </dl>

          <div className={styles.columns}>
            <Panel title="Languages">
              <Ranked items={languages} />
            </Panel>
            <Panel title="Countries">
              <Ranked items={countries} />
            </Panel>
            <Panel title="Screen sizes">
              <Ranked items={screens} />
            </Panel>
          </div>

          <Panel title="Sections">
            <Ranked items={sections} format={formatDuration} />
          </Panel>

          <Panel title="Visitor sessions">
            {sessions.length === 0 ? (
              <p className={styles.empty}>Nothing yet.</p>
            ) : (
              <ol className={styles.sessions}>
                {sessions.map((session, index) => (
                  <li key={session.id} className={styles.session}>
                    <header className={styles.sessionHead}>
                      <span>Visitor {index + 1}</span>
                      <span className={styles.sessionMeta}>
                        {session.events.length} {session.events.length === 1 ? "event" : "events"}
                      </span>
                    </header>
                    <ol className={styles.timeline}>
                      {session.events.map((event, eventIndex) => (
                        <li key={eventIndex} className={styles.event}>
                          <time className={styles.eventTime}>{event.at.slice(11, 16)}</time>
                          <span>{event.label}</span>
                        </li>
                      ))}
                    </ol>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </>
      )}
    </>
  );
}
