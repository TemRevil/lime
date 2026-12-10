"use client";

import Link from "next/link";
import type { ErrorInfo } from "@/lib/errors";
import { BrushFilters } from "./Brush";
import { DESIGNS } from "./designs";
import { Doodle, DoodleFilter } from "./Doodle";
import styles from "./errors.module.css";

/**
 * Every error page: the same words and the same way out, each laid out as a page of its own (see `designs.tsx`). `retry` is
 * the boundary's own retry where there is one; without it, "Try again" reloads the page.
 */
export function ErrorScreen({
  info,
  retry,
  detail,
}: {
  info: ErrorInfo;
  retry?: () => void;
  /** Developer-only text (the underlying message); pass it only in development. */
  detail?: string;
}) {
  const Design = DESIGNS[info.design];
  const actions = (
    <div className={styles.actions}>
      <Link href="/" className={styles.primary}>
        <Doodle name="home" delay={0.2} />
        Back home
      </Link>
      {info.again ? (
        <button type="button" className={styles.secondary} onClick={() => (retry ? retry() : window.location.reload())}>
          <Doodle name="refresh-cw" delay={0.35} />
          {info.again}
        </button>
      ) : (
        <button type="button" className={styles.secondary} onClick={() => window.history.back()}>
          <Doodle name="arrow-left" delay={0.35} />
          Go back
        </button>
      )}
    </div>
  );

  return (
    <main className={styles.screen} data-error={info.code} data-design={info.design}>
      <DoodleFilter />
      <BrushFilters />
      <Design info={info} actions={actions} />
      {detail ? (
        <p className={styles.detail} role="note">
          <code>{detail}</code>
        </p>
      ) : null}
    </main>
  );
}
