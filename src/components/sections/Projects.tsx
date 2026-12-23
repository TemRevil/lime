"use client";

import Link from "next/link";
import {
  useRef,
  useState,
  ViewTransition,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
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
 * The Projects slide: one full-width index of published projects. Hovering or
 * focusing a row pops its cover out at the pointer, like a print pulled from a
 * drawer; clicking the row opens that project's page.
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
  const basePath = locale === "ar" ? "/ar/projects" : "/projects";
  const range = yearRange(projects);

  const shotRef = useRef<HTMLDivElement>(null);
  // Measured once per entrance, not on every pointer move (a layout read per move would thrash).
  const shotSize = useRef({ width: 0, height: 0 });
  const [shot, setShot] = useState<ProjectSummary | null>(null);
  const [shotShown, setShotShown] = useState(false);

  /** Put the cover beside the pointer (or the focused row), kept inside the window. */
  const placeShot = (project: ProjectSummary, x: number, y: number, instant: boolean) => {
    setShot((previous) => (previous?.id === project.id ? previous : project));
    setShotShown(true);

    const el = shotRef.current;
    if (!el) return;
    if (instant || shotSize.current.width === 0) {
      shotSize.current = { width: el.offsetWidth || 320, height: el.offsetHeight || 200 };
    }
    const { width, height } = shotSize.current;
    const gap = 26;
    const pad = 12;
    // On the right of the pointer in English, on its left in Arabic, so it never sits under the hand.
    const besideX = locale === "ar" ? x - width - gap : x + gap;
    const left = Math.min(Math.max(besideX, pad), window.innerWidth - width - pad);
    const top = Math.min(Math.max(y - height / 2, pad), window.innerHeight - height - pad);

    if (instant) el.style.transition = "none";
    el.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    if (instant) requestAnimationFrame(() => (el.style.transition = ""));
  };

  const hideShot = () => setShotShown(false);

  const onPointer = (event: ReactPointerEvent<HTMLElement>, project: ProjectSummary, entering: boolean) => {
    if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
    placeShot(project, event.clientX, event.clientY, entering);
  };

  const onFocus = (event: ReactFocusEvent<HTMLElement>, project: ProjectSummary) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = locale === "ar" ? rect.left : rect.right;
    placeShot(project, x, rect.top + rect.height / 2, true);
  };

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
        <span>{t.projects.projectCount(projects.length)}</span>
        {range ? (
          <span className={styles.range} dir="ltr">
            {range}
          </span>
        ) : null}
      </div>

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
                aria-label={[project.title, ...meta, t.projects.view].join(". ")}
                onPointerEnter={(event) => onPointer(event, project, true)}
                onPointerMove={(event) => onPointer(event, project, false)}
                onPointerLeave={hideShot}
                onFocus={(event) => onFocus(event, project)}
                onBlur={hideShot}
              >
                <span className={styles.num}>{String(i + 1).padStart(2, "0")}</span>
                <span className={styles.main}>
                  <span className={styles.title}>{project.title}</span>
                  {project.tagline ? <span className={styles.tagline}>{project.tagline}</span> : null}
                  {project.tech.length > 0 ? <span className={styles.tech}>{project.tech.join(" · ")}</span> : null}
                </span>
                <span className={styles.meta}>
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

      {/* The one cover at a time: a print that follows the pointer, out of the flow. */}
      <div ref={shotRef} className={styles.shot} data-shot="" data-visible={shotShown} aria-hidden="true">
        {/* The page's cover carries the same name: clicking morphs this print into the case study.
            Named only while it is on screen, so the way back has nothing to morph from the corner. */}
        <ViewTransition name={shotShown ? "project-cover" : undefined} share="morph" default="none">
          <div className={styles.shotInner}>
            {shot ? (
              shot.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- remote dashboard uploads
                <img src={shot.coverUrl} alt="" />
              ) : (
                <div className={styles.shotEmpty}>{shot.title}</div>
              )
            ) : null}
          </div>
        </ViewTransition>
      </div>
    </div>
  );
}
