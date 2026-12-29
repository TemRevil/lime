"use client";

import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import type { Saved } from "@/lib/dashboard/types";
import { Modal } from "./Modal";
import styles from "./dashboard.module.css";

/** The one question before something is gone for good. */
export function RemoveDialog({
  name,
  text,
  remove,
  onClose,
}: {
  name: string;
  text: string;
  remove: () => Promise<Saved>;
  onClose: () => void;
}) {
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <Modal title={`Remove ${name}?`} onClose={() => !busy && onClose()}>
      <p className={styles.dialogText}>{text}</p>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <footer className={styles.dialogFoot}>
        <button type="button" className={styles.secondary} disabled={busy} onClick={onClose}>
          Keep it
        </button>
        <button
          type="button"
          className={styles.danger}
          disabled={busy}
          onClick={() =>
            start(async () => {
              const result = await remove().catch((e): Saved => {
                unstable_rethrow(e); // a redirect is how leaving for another page arrives
                return { ok: false, error: "Could not reach the server. Try again." };
              });
              if (result.ok) onClose();
              else setError(result.error);
            })
          }
        >
          {busy ? "Removing..." : "Remove"}
        </button>
      </footer>
    </Modal>
  );
}
