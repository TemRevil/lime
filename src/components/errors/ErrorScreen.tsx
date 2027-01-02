"use client";

import Link from "next/link";
import type { ErrorInfo } from "@/lib/errors";
import { BrushFilters, Marked } from "@/components/brush/Brush";
import { Doodle, DoodleFilter } from "@/components/doodle/Doodle";
import { ScriptedFigure } from "./ScriptedFigure";
import styles from "./errors.module.css";

const ACCENT = "#cdff41";

/**
 * Every error page, one layout: the drawing on the left (hairline's figure, played by a hand that does what that error does); on the right the number, big, on a stroke of accent paint, then the
 * title with its key phrase ringed in ink, the explanation, and the way out. `retry` is the boundary's own retry where there
 * is one; without it, "Try again" reloads the page.
 */
export function ErrorScreen({
  info,
  retry,
  detail,
  homeHref = "/",
}: {
  info: ErrorInfo;
  retry?: () => void;
  /** Developer-only text (the underlying message); pass it only in development. */
  detail?: string;
  /** Where the home button returns; the Arabic route points this at `/ar`. */
  homeHref?: string;
}) {
  const at = info.title.indexOf(info.mark);
  const before = info.title.slice(0, at);
  const after = info.title.slice(at + info.mark.length);

  return (
    <main className={styles.screen} data-error={info.code}>
      <DoodleFilter />
      <BrushFilters />
      <div className={styles.layout}>
        <div className={styles.art}>
          <ScriptedFigure name={info.figure} label={info.figureLabel} />
        </div>

        <div className={styles.body}>
          <p className={styles.code}>
            <span className={styles.number} data-code>
              <Marked kind="swipe" brush="paint" color={ACCENT} seed={info.code} delay={0.3}>
                {info.code}
              </Marked>
            </span>
            <span className={styles.label}>{info.label}</span>
          </p>

          <h1 className={styles.title}>
            {before}
            <Marked kind="ring" brush="wet" seed={info.code} delay={0.9} duration={1.4}>
              {info.mark}
            </Marked>
            {after}
          </h1>
          <p className={styles.text}>{info.text}</p>

          <div className={styles.actions}>
            <Link href={homeHref} className={styles.primary}>
              <Doodle name="home" className={styles.icon} delay={0.2} />
              Back home
            </Link>
            {info.again ? (
              <button type="button" className={styles.secondary} onClick={() => (retry ? retry() : window.location.reload())}>
                <Doodle name="refresh-cw" className={styles.icon} delay={0.35} />
                {info.again}
              </button>
            ) : (
              <button type="button" className={styles.secondary} onClick={() => window.history.back()}>
                <Doodle name="arrow-left" className={styles.icon} delay={0.35} />
                Go back
              </button>
            )}
          </div>

          {detail ? (
            <p className={styles.detail} role="note">
              <code>{detail}</code>
            </p>
          ) : null}
        </div>
      </div>
    </main>
  );
}
