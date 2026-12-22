"use client";

import type { RefObject } from "react";
import {
  emptyProjectInput,
  projectToInput,
  type Project,
} from "@/lib/projects/schema";
import { ProjectForm } from "./ProjectForm";
import styles from "./projects.module.css";

/** `project: null` means "New project"; `target: null` means the dialog is closed. */
export type FormTarget = { project: Project | null };

type Props = {
  dialogRef: RefObject<HTMLDialogElement | null>;
  panelRef: RefObject<HTMLDivElement | null>;
  target: FormTarget | null;
  usedTags: string[];
  onRequestClose: () => void;
  onSaved: (project: Project) => void;
};

/**
 * The add/edit project form in a native modal <dialog>.
 *
 * Rendering is driven by `target`; ProjectList opens and closes it imperatively so
 * the dialog is already in the DOM when the shared-element transition snapshots it.
 */
export function ProjectFormDialog({ dialogRef, panelRef, target, usedTags, onRequestClose, onSaved }: Props) {
  return (
    <dialog
      ref={dialogRef}
      className={styles.modal}
      aria-labelledby="project-form-title"
      onCancel={(event) => {
        event.preventDefault();
        onRequestClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onRequestClose();
      }}
    >
      {target ? (
        <div ref={panelRef} className={styles.modalPanel}>
          <header className={styles.modalHead}>
            <div className={styles.modalHeading}>
              <p className={styles.kicker}>
                Projects <span aria-hidden="true">/</span> {target.project ? "Edit" : "New"}
              </p>
              <h2 id="project-form-title" className={styles.modalTitle}>
                {target.project?.title ?? "New project"}
              </h2>
              <p className={styles.modalSub}>
                {target.project
                  ? `Editing ${target.project.slug}`
                  : "Title, tagline, category and one tech tag are enough to save a draft."}
              </p>
            </div>
            <button type="button" className={styles.modalClose} aria-label="Close" onClick={onRequestClose}>
              <span aria-hidden="true">×</span>
            </button>
          </header>
          <div className={styles.modalBody}>
            <ProjectForm
              key={target.project?.id ?? "new"}
              initial={target.project ? projectToInput(target.project) : emptyProjectInput}
              projectId={target.project?.id}
              usedTags={usedTags}
              onCancel={onRequestClose}
              onSaved={onSaved}
            />
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
