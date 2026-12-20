"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { UI, type Locale } from "@/lib/i18n";
import { renderMarkdown } from "@/lib/projects/markdown";
import type { ProjectCard } from "@/lib/projects/portfolio";
import styles from "./project-modal.module.css";

/**
 * A project's full details, opened from its card on the Projects slide.
 *
 * A native modal <dialog> portaled to <body>: showModal() puts it in the top layer and makes the
 * rest of the page inert (focus trap, Escape to close) without any hand-written trap. The slide
 * navigator ignores wheel and keys while a dialog is open (see useSectionNavigator).
 */
export function ProjectModal({
  project,
  locale,
  onClose,
}: {
  project: ProjectCard;
  locale: Locale;
  onClose: () => void;
}) {
  const details = project.details;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const t = UI[locale].projects;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialog.open) dialog.showModal();
    // Focus the scrolling body, so arrow keys / PageDown / space scroll the details instead of sitting on Close.
    scrollRef.current?.focus({ preventScroll: true });
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previousOverflow;
      if (dialog.open) dialog.close();
      // Hand focus back to the card that opened the modal.
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  if (!details) return null;

  const description = details.description.trim();
  const problem = details.problem.trim();
  const solution = details.solution.trim();
  const learnings = details.learnings.trim();
  const hasLinks = Boolean(details.liveUrl || details.repoUrl);

  return createPortal(
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <div className={styles.panel}>
        <header className={styles.top}>
          <p className={styles.kicker}>
            <span className={styles.badge} data-status={details.status}>
              {t.status[details.status]}
            </span>
            <span>{t.category[details.category]}</span>
            {project.year ? <span>{project.year}</span> : null}
            {details.role ? <span>{details.role}</span> : null}
          </p>
          <button type="button" className={styles.close} aria-label={t.close} onClick={onClose}>
            <span aria-hidden="true">×</span>
          </button>
        </header>

        <div ref={scrollRef} className={styles.scroll} tabIndex={-1}>
          {project.coverUrl ? (
            <div className={styles.hero}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={project.coverUrl} alt={t.previewAlt(project.title)} />
            </div>
          ) : null}

          <div className={styles.body}>
            <h2 id={titleId} className={styles.title}>
              {project.title}
            </h2>
            {project.tagline ? <p className={styles.tagline}>{project.tagline}</p> : null}

            {project.tech.length > 0 ? (
              <ul className={styles.tech} aria-label={t.technologies}>
                {project.tech.map((tag) => (
                  <li key={tag}>{tag}</li>
                ))}
              </ul>
            ) : null}

            {hasLinks ? (
              <div className={styles.links}>
                {details.liveUrl ? (
                  <a className={styles.primaryLink} href={details.liveUrl} target="_blank" rel="noopener noreferrer">
                    {t.details.live}
                    <span aria-hidden="true">↗</span>
                  </a>
                ) : null}
                {details.repoUrl ? (
                  <a className={styles.secondaryLink} href={details.repoUrl} target="_blank" rel="noopener noreferrer">
                    {t.details.repo}
                    <span aria-hidden="true">↗</span>
                  </a>
                ) : null}
              </div>
            ) : null}

            {description ? (
              <div className={`${styles.prose} ${styles.section}`}>{renderMarkdown(details.description)}</div>
            ) : null}

            {problem ? (
              <section className={styles.section}>
                <h3>{t.details.problem}</h3>
                <p className={styles.plain}>{problem}</p>
              </section>
            ) : null}

            {solution ? (
              <section className={styles.section}>
                <h3>{t.details.solution}</h3>
                <p className={styles.plain}>{solution}</p>
              </section>
            ) : null}

            {details.features.length > 0 ? (
              <section className={styles.section}>
                <h3>{t.details.features}</h3>
                <ul className={styles.features}>
                  {details.features.map((feature) => (
                    <li key={feature}>{feature}</li>
                  ))}
                </ul>
              </section>
            ) : null}

            {learnings ? (
              <section className={styles.section}>
                <h3>{t.details.learnings}</h3>
                <p className={styles.plain}>{learnings}</p>
              </section>
            ) : null}

            {details.gallery.length > 0 ? (
              <section className={styles.section}>
                <h3>{t.details.gallery}</h3>
                <div className={styles.gallery}>
                  {details.gallery.map((url, index) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={`${url}-${index}`} src={url} alt={t.details.galleryAlt(project.title, index + 1)} loading="lazy" />
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
