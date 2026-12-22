"use client";

import type { RefObject } from "react";
import type { Project } from "@/lib/projects/schema";
import styles from "./projects.module.css";

type Props = {
  dialogRef: RefObject<HTMLDialogElement | null>;
  panelRef: RefObject<HTMLDivElement | null>;
  project: Project | null;
  pending: boolean;
  error: string | null;
  onRequestClose: () => void;
  onConfirm: () => void;
};

/** Confirmation before a project is permanently deleted. */
export function DeleteProjectDialog({
  dialogRef,
  panelRef,
  project,
  pending,
  error,
  onRequestClose,
  onConfirm,
}: Props) {
  return (
    <dialog
      ref={dialogRef}
      className={styles.modal}
      aria-labelledby="delete-title"
      onCancel={(event) => {
        event.preventDefault();
        onRequestClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onRequestClose();
      }}
    >
      {project ? (
        <div ref={panelRef} className={`${styles.modalPanel} ${styles.confirmPanel}`}>
          <header className={styles.modalHead}>
            <div className={styles.modalHeading}>
              <p className={styles.kicker}>
                Projects <span aria-hidden="true">/</span> Delete
              </p>
              <h2 id="delete-title" className={styles.modalTitle}>
                Delete project?
              </h2>
            </div>
            <button type="button" className={styles.modalClose} aria-label="Close" onClick={onRequestClose}>
              <span aria-hidden="true">×</span>
            </button>
          </header>

          <div className={styles.confirmBody}>
            <div className={styles.confirmProject}>
              {project.cover_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className={styles.confirmThumb} src={project.cover_url} alt="" />
              ) : (
                <span className={styles.confirmThumbEmpty}>No cover</span>
              )}
              <div className={styles.confirmMeta}>
                <p className={styles.confirmName}>{project.title}</p>
                <p className={styles.confirmSlug}>
                  {project.slug} · {project.published ? "published" : "draft"}
                </p>
              </div>
            </div>
            <p className={styles.confirmText}>
              This permanently removes the project
              {project.published ? " and takes it off the homepage" : ""}. Uploaded images stay in storage. This
              cannot be undone.
            </p>
            {error ? (
              <p role="alert" className={styles.error}>
                {error}
              </p>
            ) : null}
          </div>

          <div className={styles.confirmActions}>
            <button type="button" className={styles.ghost} disabled={pending} onClick={onRequestClose}>
              Cancel
            </button>
            <button type="button" className={styles.danger} disabled={pending} onClick={onConfirm}>
              {pending ? "Deleting…" : "Delete project"}
            </button>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
