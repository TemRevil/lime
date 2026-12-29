"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { icons } from "./icons";
import styles from "./dashboard.module.css";

/**
 * A window over the page, on the browser's own `<dialog>`: focus stays inside and goes back where it came from. Render it to
 * open it. Esc, the X and a press on the backdrop all ask `onClose`, which may decline (unsaved changes).
 */
export function Modal({
  title,
  size = "small",
  onClose,
  children,
}: {
  title: string;
  size?: "small" | "large";
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      data-size={size}
      aria-labelledby="dialog-title"
      // Handled as a key, not as the dialog's `cancel`: a browser lets a page decline that only once.
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          onClose();
        }
      }}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return; // a file picker's cancel bubbles up to here
        e.preventDefault();
        onClose();
      }}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={styles.dialogBody}>
        <header className={styles.dialogHead}>
          <h2 id="dialog-title" className={styles.dialogTitle}>
            {title}
          </h2>
          <button type="button" className={styles.iconButton} aria-label="Close" onClick={onClose}>
            {icons.close}
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
