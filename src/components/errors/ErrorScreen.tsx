"use client";

import Link from "next/link";
import {
  Dish,
  Exploded,
  Format,
  Keyboard,
  Loupe,
  Padlock,
  Plug,
  Router,
  Slow,
  Vault,
} from "@lucasmarkes/hairline/react";
import type { ComponentType, CSSProperties } from "react";
import type { ErrorInfo, FigureName } from "@/lib/errors";
import { Doodle, DoodleFilter } from "./Doodle";
import styles from "./errors.module.css";

type FigureProps = { style?: CSSProperties; label?: string; theme?: "light"; play?: boolean; intensity?: number };

/** One drawing per code, from hairline. */
const FIGURES: Record<FigureName, ComponentType<FigureProps>> = {
  Format,
  Padlock,
  Vault,
  Loupe,
  Slow,
  Keyboard,
  Exploded,
  Plug,
  Router,
  Dish,
};

/**
 * The one screen every error page uses: a hairline drawing with three hand-drawn icons floating round it, the code with a
 * highlighter mark behind it, a title, a plain explanation, and the way out. `retry` is the boundary's own retry where
 * there is one; without it, "Try again" reloads the page.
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
  const Figure = FIGURES[info.figure];
  return (
    <main className={styles.screen} data-error={info.code}>
      <DoodleFilter />
      <div className={styles.stage}>
        <div className={styles.art}>
          <Figure style={{ width: "100%" }} label={info.figureLabel} theme="light" play />
          {info.icons.map((name, i) => (
            <span key={name} className={styles.float} data-slot={i + 1}>
              <Doodle name={name} delay={0.5 + i * 0.35} />
            </span>
          ))}
        </div>

        <p className={styles.code}>
          <span className={styles.number}>
            <span className={styles.mark} aria-hidden="true" />
            {info.code}
          </span>
          <span className={styles.label}>{info.label}</span>
        </p>
        <h1 className={styles.title}>{info.title}</h1>
        <p className={styles.text}>{info.text}</p>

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

        {detail ? (
          <p className={styles.detail} role="note">
            <code>{detail}</code>
          </p>
        ) : null}
      </div>
    </main>
  );
}
