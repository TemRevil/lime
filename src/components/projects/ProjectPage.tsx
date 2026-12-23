import Link from "next/link";
import { ViewTransition, type ReactNode } from "react";
import { UI, type Locale } from "@/lib/i18n";
import { renderMarkdown } from "@/lib/projects/markdown";
import type { ProjectNeighbor, ProjectPageModel } from "@/lib/projects/portfolio";
import styles from "./project-page.module.css";

const pad = (index: number) => String(index + 1).padStart(2, "0");

/**
 * The page's chrome: the way back to the projects and the switch to the other
 * language. Static (it only needs the locale), so the loading skeleton can show
 * the same bar and nothing jumps when the project arrives.
 */
export function ProjectMasthead({ locale, languageHref }: { locale: Locale; languageHref?: string }) {
  const t = UI[locale];
  const home = locale === "ar" ? "/ar" : "/";
  const otherHome = locale === "ar" ? "/" : "/ar";
  return (
    <header className={styles.masthead}>
      <Link className={styles.back} href={`${home}#projects`}>
        <span aria-hidden="true">←</span> {t.projects.details.allProjects}
      </Link>
      <Link
        className={styles.lang}
        href={languageHref ?? otherHome}
        lang={locale === "ar" ? "en" : "ar"}
        aria-label={locale === "ar" ? "English" : "العربية"}
        title={locale === "ar" ? "English" : "العربية"}
      >
        {locale === "ar" ? "en" : "ع"}
      </Link>
    </header>
  );
}

/** The page's shape while its project streams in: the masthead, a hero, a cover. */
export function ProjectPageSkeleton({ locale = "en" }: { locale?: Locale }) {
  return (
    <div className={styles.page} data-locale={locale} aria-busy="true">
      <ProjectMasthead locale={locale} />
      <main id="main" className={styles.main}>
        <div className={styles.hero} aria-hidden="true">
          <span className={styles.skeletonLine} data-width="short" />
          <span className={styles.skeletonTitle} />
          <span className={styles.skeletonLine} />
        </div>
        {/* Same name as the card's cover, so the morph lands here even while the project streams in. */}
        <ViewTransition name="project-cover" share="morph" default="none">
          <div className={styles.skeletonCover} aria-hidden="true" />
        </ViewTransition>
      </main>
    </div>
  );
}

/**
 * One project's page: hero, cover, the case study in numbered blocks with a
 * facts rail, gallery, previous/next and the way back.
 *
 * Shared by the English route (database rows) and the Arabic one (hand-written
 * copy), so every section renders only when its field has something in it: the
 * Arabic page today is the hero, the facts it has, and the way back, and fills in
 * as Arabic case-study copy is written.
 */
export function ProjectPage({
  project,
  locale,
  previous = null,
  next = null,
  languageHref,
}: {
  project: ProjectPageModel;
  locale: Locale;
  previous?: ProjectNeighbor | null;
  next?: ProjectNeighbor | null;
  /** The same project in the other language, when a counterpart exists; else the other home. */
  languageHref?: string;
}) {
  const t = UI[locale];
  const d = t.projects.details;
  const details = project.details;
  const home = locale === "ar" ? "/ar" : "/";
  const basePath = locale === "ar" ? "/ar/projects" : "/projects";

  const sections: { key: string; label: string; body: ReactNode }[] = [];
  if (details.description.trim()) {
    sections.push({ key: "overview", label: d.overview, body: <div className={styles.prose}>{renderMarkdown(details.description)}</div> });
  }
  if (details.problem.trim()) {
    sections.push({ key: "problem", label: d.problem, body: <p className={styles.text}>{details.problem}</p> });
  }
  if (details.solution.trim()) {
    sections.push({ key: "solution", label: d.solution, body: <p className={styles.text}>{details.solution}</p> });
  }
  if (details.features.length > 0) {
    sections.push({
      key: "features",
      label: d.features,
      body: (
        <ul className={styles.features}>
          {details.features.map((feature) => (
            <li key={feature}>{feature}</li>
          ))}
        </ul>
      ),
    });
  }
  if (details.result.trim()) {
    sections.push({ key: "result", label: d.result, body: <p className={styles.result}>{details.result}</p> });
  }
  if (details.learnings.trim()) {
    sections.push({ key: "learnings", label: d.learnings, body: <p className={styles.text}>{details.learnings}</p> });
  }

  const facts: [string, string][] = [];
  if (details.role) facts.push([d.role, details.role]);
  if (project.year) facts.push([d.year, project.year]);
  if (project.category) facts.push([d.type, t.projects.category[project.category]]);
  if (project.status) facts.push([d.state, t.projects.status[project.status]]);
  if (project.tech.length > 0) facts.push([d.stack, project.tech.join(", ")]);

  const hasLinks = Boolean(details.liveUrl || details.repoUrl);

  return (
    <div className={styles.page} data-locale={locale}>
      <ProjectMasthead locale={locale} languageHref={languageHref} />

      <main id="main" className={styles.main}>
        <div className={styles.hero}>
          <p className={styles.kicker}>
            {project.status ? (
              <span className={styles.badge} data-status={project.status}>
                {t.projects.status[project.status]}
              </span>
            ) : null}
            {project.category ? <span>{t.projects.category[project.category]}</span> : null}
            {project.year ? <span>{project.year}</span> : null}
            {details.role ? <span>{details.role}</span> : null}
          </p>
          <h1 className={styles.title}>{project.title}</h1>
          {project.tagline ? <p className={styles.tagline}>{project.tagline}</p> : null}
          {project.tech.length > 0 ? (
            <ul className={styles.tech} aria-label={t.projects.technologies}>
              {project.tech.map((tag) => (
                <li key={tag}>{tag}</li>
              ))}
            </ul>
          ) : null}
          {hasLinks ? (
            <div className={styles.actions}>
              {details.liveUrl ? (
                <a className={styles.primary} href={details.liveUrl} target="_blank" rel="noopener noreferrer">
                  {d.live} <span aria-hidden="true">↗</span>
                </a>
              ) : null}
              {details.repoUrl ? (
                <a className={styles.secondary} href={details.repoUrl} target="_blank" rel="noopener noreferrer">
                  {d.repo} <span aria-hidden="true">↗</span>
                </a>
              ) : null}
            </div>
          ) : null}
        </div>

        {project.coverUrl ? (
          <figure className={styles.coverFigure}>
            {/* The card's cover carries the same name: one morph from the section into the page. */}
            <ViewTransition name="project-cover" share="morph" default="none">
              <div className={styles.coverFrame}>
                {/* eslint-disable-next-line @next/next/no-img-element -- remote dashboard uploads */}
                <img src={project.coverUrl} alt={t.projects.previewAlt(project.title)} />
              </div>
            </ViewTransition>
          </figure>
        ) : null}

        {sections.length > 0 || facts.length > 0 ? (
          <div className={styles.grid} data-single={sections.length === 0 ? "" : undefined}>
            <div className={styles.blocks}>
              {sections.map((section, i) => (
                <section key={section.key} className={styles.block}>
                  <h2 className={styles.blockTitle}>
                    <span className={styles.blockNum}>{pad(i)}</span>
                    {section.label}
                  </h2>
                  {section.body}
                </section>
              ))}
            </div>
            {facts.length > 0 ? (
              <aside className={styles.rail}>
                <dl className={styles.facts}>
                  {facts.map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
                <Link className={styles.railLink} href={`${home}#projects`}>
                  <span aria-hidden="true">←</span> {d.allProjects}
                </Link>
              </aside>
            ) : null}
          </div>
        ) : null}

        {details.gallery.length > 0 ? (
          <section className={styles.galleryBlock}>
            <h2 className={styles.blockTitle}>
              <span className={styles.blockNum}>{pad(sections.length)}</span>
              {d.gallery}
            </h2>
            <div className={styles.gallery}>
              {details.gallery.map((url, index) => (
                <figure key={`${url}-${index}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- remote dashboard uploads */}
                  <img src={url} alt={d.galleryAlt(project.title, index + 1)} loading="lazy" />
                </figure>
              ))}
            </div>
          </section>
        ) : null}

        {previous || next ? (
          <nav className={styles.pager} aria-label={d.moreProjects}>
            {previous ? (
              <Link className={styles.pagerCard} href={`${basePath}/${previous.slug}`}>
                <span>
                  <span aria-hidden="true">←</span> {d.previous}
                </span>
                <strong>{previous.title}</strong>
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link className={`${styles.pagerCard} ${styles.pagerNext}`} href={`${basePath}/${next.slug}`}>
                <span>{d.next} <span aria-hidden="true">→</span></span>
                <strong>{next.title}</strong>
              </Link>
            ) : (
              <span />
            )}
          </nav>
        ) : null}

        <footer className={styles.footer}>
          <Link href={home}>{d.backToPortfolio}</Link>
        </footer>
      </main>
    </div>
  );
}
