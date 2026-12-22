"use client";

import Link from "next/link";
import { useState, ViewTransition, type KeyboardEvent as ReactKeyboardEvent, type WheelEvent as ReactWheelEvent } from "react";
import { UI, type Locale } from "@/lib/i18n";
import type { ProjectSummary } from "@/lib/projects/portfolio";
import styles from "./projects.module.css";

/** "Auto" scrolls instantly for reduced motion; everything else glides. */
function scrollBehavior(): ScrollBehavior {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "auto"
    : "smooth";
}

/** The span of years the projects cover, e.g. "2024–2026", or one year, or nothing. */
function yearRange(projects: ProjectSummary[]): string {
  const years = projects.map((project) => Number(project.year)).filter((year) => Number.isInteger(year) && year > 0);
  if (years.length === 0) return "";
  const first = Math.min(...years);
  const last = Math.max(...years);
  return first === last ? String(first) : `${first}–${last}`;
}

/**
 * The Projects slide: published projects as an index on the left and one large
 * cover preview on the right. Every row is a real link to that project's page;
 * the preview is decorative and follows the hovered or focused row.
 *
 * On the stepped desktop layout the list scrolls inside the section when it has
 * more rows than fit, carrying `[data-scroll-stack]` so the section navigator
 * spends the wheel there before it changes section.
 */
export function Projects({
  projects,
  contained = false,
  locale = "en",
}: {
  projects: ProjectSummary[];
  contained?: boolean;
  locale?: Locale;
}) {
  const t = UI[locale];
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = projects.find((project) => project.id === activeId) ?? projects[0] ?? null;
  const activeIndex = active ? projects.indexOf(active) : -1;
  const basePath = locale === "ar" ? "/ar/projects" : "/projects";
  const range = yearRange(projects);

  // In a stepped deck the page cannot scroll: the list takes the wheel while it
  // can move, and passes it on at either end so the section can change.
  const onWheel = (event: ReactWheelEvent<HTMLOListElement>) => {
    if (!contained) return;
    const el = event.currentTarget;
    const roomDown = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
    const roomUp = el.scrollTop > 0;
    if ((event.deltaY > 0 && roomDown) || (event.deltaY < 0 && roomUp)) event.stopPropagation();
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLOListElement>) => {
    if (!contained) return;
    const down = event.key === "ArrowDown" || event.key === "PageDown" || event.key === " ";
    const up = event.key === "ArrowUp" || event.key === "PageUp";
    if (!down && !up) return;
    const el = event.currentTarget;
    const roomDown = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
    const roomUp = el.scrollTop > 0;
    if ((down && roomDown) || (up && roomUp)) {
      event.preventDefault();
      event.stopPropagation();
      const page = event.key === "PageDown" || event.key === "PageUp";
      el.scrollBy({ top: (down ? 1 : -1) * (page ? el.clientHeight * 0.9 : 120), behavior: scrollBehavior() });
    }
  };

  if (projects.length === 0) {
    return (
      <div dir={locale === "ar" ? "rtl" : "ltr"} className={styles.empty}>
        {t.projects.empty}
      </div>
    );
  }

  return (
    <div className={styles.projects} data-locale={locale}>
      <div className={styles.head}>
        <span>
          {t.projects.selectedWork}
          {range ? (
            <span className={styles.range} dir="ltr">
              {" "}
              · {range}
            </span>
          ) : null}
        </span>
        <span>{t.projects.projectCount(projects.length)}</span>
      </div>

      <div className={styles.grid}>
        <ol
          className={styles.list}
          data-scroll-stack={contained ? "" : undefined}
          tabIndex={contained ? 0 : undefined}
          aria-label={contained ? t.projects.listLabel : undefined}
          onWheel={onWheel}
          onKeyDown={onKeyDown}
        >
          {projects.map((project, i) => {
            const meta = [
              project.category ? t.projects.category[project.category] : "",
              project.status ? t.projects.status[project.status] : "",
            ].filter(Boolean);
            return (
              <li key={project.id}>
                <Link
                  href={`${basePath}/${project.slug}`}
                  className={styles.row}
                  data-active={active?.id === project.id || undefined}
                  aria-label={[project.title, ...meta, t.projects.view].join(". ")}
                  onMouseEnter={() => setActiveId(project.id)}
                  onFocus={() => setActiveId(project.id)}
                >
                  <span className={styles.num}>{String(i + 1).padStart(2, "0")}</span>
                  <span className={styles.rowMain}>
                    <span className={styles.rowTitle}>{project.title}</span>
                    {project.tagline ? <span className={styles.rowTagline}>{project.tagline}</span> : null}
                    {project.tech.length > 0 ? <span className={styles.rowTech}>{project.tech.join(" · ")}</span> : null}
                  </span>
                  <span className={styles.rowMeta}>
                    {meta.length > 0 ? <span>{meta.join(" · ")}</span> : null}
                    {project.year ? <span className={styles.year}>{project.year}</span> : null}
                    <span className={styles.arrow} aria-hidden="true">
                      →
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>

        {active ? (
          <div className={styles.preview} data-preview="" aria-hidden="true">
            {/* The one cover on screen shares its name with the project page's, so the click morphs it there. */}
            <ViewTransition name="project-cover" share="morph" default="none">
              <div className={styles.cover}>
                {active.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- remote dashboard uploads
                  <img src={active.coverUrl} alt="" />
                ) : (
                  <div className={styles.coverEmpty}>{active.title}</div>
                )}
              </div>
            </ViewTransition>
            <div className={styles.caption}>
              <span className={styles.kicker}>
                {t.projects.caseLabel(String(activeIndex + 1).padStart(2, "0"))}
                {active.category ? ` · ${t.projects.category[active.category]}` : ""}
              </span>
              <strong className={styles.captionTitle}>{active.title}</strong>
              {active.tech.length > 0 ? <span className={styles.captionTech}>{active.tech.join(" · ")}</span> : null}
              <span className={styles.captionCta}>
                {t.projects.view}
                <span aria-hidden="true"> →</span>
              </span>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
