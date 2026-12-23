"use client";

import type { RefObject } from "react";
import { emptyTagInput, tagToInput, type Tag } from "@/lib/tags/schema";
import { TagForm } from "./TagForm";
import styles from "./tags.module.css";

/** `tag: null` means "New tag"; `target: null` means the dialog is closed. */
export type TagFormTarget = { tag: Tag | null };

type Props = {
  dialogRef: RefObject<HTMLDialogElement | null>;
  panelRef: RefObject<HTMLDivElement | null>;
  target: TagFormTarget | null;
  onRequestClose: () => void;
  onSaved: (tag: Tag) => void;
};

/**
 * The add/edit tag form in a native modal <dialog>. Rendering is driven by
 * `target`; TagList opens and closes it imperatively so the dialog is already in
 * the DOM when the shared-element transition snapshots it.
 */
export function TagFormDialog({ dialogRef, panelRef, target, onRequestClose, onSaved }: Props) {
  return (
    <dialog
      ref={dialogRef}
      className={styles.modal}
      aria-labelledby="tag-form-title"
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
                Tags <span aria-hidden="true">/</span> {target.tag ? "Edit" : "New"}
              </p>
              <h2 id="tag-form-title" className={styles.modalTitle}>
                {target.tag?.name ?? "New tag"}
              </h2>
              <p className={styles.modalSub}>
                {target.tag
                  ? "Rename it or pick another color."
                  : "A name and a color - the mark comes from the name."}
              </p>
            </div>
            <button type="button" className={styles.modalClose} aria-label="Close" onClick={onRequestClose}>
              <span aria-hidden="true">×</span>
            </button>
          </header>
          <div className={styles.modalBody}>
            <TagForm
              key={target.tag?.id ?? "new"}
              initial={target.tag ? tagToInput(target.tag) : emptyTagInput}
              tagId={target.tag?.id}
              onCancel={onRequestClose}
              onSaved={onSaved}
            />
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
