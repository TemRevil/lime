"use client";

import type { RefObject } from "react";
import type { Tag } from "@/lib/tags/schema";
import { TagMark } from "./TagMark";
import styles from "./tags.module.css";

type Props = {
  dialogRef: RefObject<HTMLDialogElement | null>;
  panelRef: RefObject<HTMLDivElement | null>;
  tag: Tag | null;
  pending: boolean;
  error: string | null;
  onRequestClose: () => void;
  onConfirm: () => void;
};

/** Confirmation before a tag is deleted. */
export function DeleteTagDialog({ dialogRef, panelRef, tag, pending, error, onRequestClose, onConfirm }: Props) {
  return (
    <dialog
      ref={dialogRef}
      className={styles.modal}
      aria-labelledby="delete-tag-title"
      onCancel={(event) => {
        event.preventDefault();
        onRequestClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onRequestClose();
      }}
    >
      {tag ? (
        <div ref={panelRef} className={`${styles.modalPanel} ${styles.confirmPanel}`}>
          <header className={styles.modalHead}>
            <div className={styles.modalHeading}>
              <p className={styles.kicker}>
                Tags <span aria-hidden="true">/</span> Delete
              </p>
              <h2 id="delete-tag-title" className={styles.modalTitle}>
                Delete tag?
              </h2>
            </div>
            <button type="button" className={styles.modalClose} aria-label="Close" onClick={onRequestClose}>
              <span aria-hidden="true">×</span>
            </button>
          </header>

          <div className={styles.confirmBody}>
            <div className={styles.confirmTag}>
              <TagMark name={tag.name} color={tag.color} />
              <div>
                <p className={styles.confirmName}>{tag.name}</p>
                <p className={styles.confirmMeta}>{tag.color}</p>
              </div>
            </div>
            <p className={styles.confirmText}>
              This removes the tag from the dashboard. Projects using “{tag.name}” keep the name in their
              stack; only this tag’s color and mark are gone. This cannot be undone.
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
              {pending ? "Deleting…" : "Delete tag"}
            </button>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
