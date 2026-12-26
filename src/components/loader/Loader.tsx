import type { CSSProperties } from "react";
import { UI, type Locale } from "@/lib/i18n";
import { LOADING_BOX, LOADING_LETTERS } from "./glyphs";
import styles from "./loader.module.css";

/** How wide the drawn word is on the page. */
const WORD_WIDTH = "min(60vw, 520px)";

/**
 * The cover shown until the site is ready: "Loading" written by hand in Finger Paint, letter by letter. The writing is a CSS
 * animation, so it starts on the first paint, before any script. `leaving` fades it out.
 * In Arabic there are no hand-drawn glyphs to write with, so the word is typed in IBM Plex Sans Arabic instead.
 */
export function Loader({ leaving, locale = "en" }: { leaving: boolean; locale?: Locale }) {
  const t = UI[locale];
  const { x, y, w, h } = LOADING_BOX;
  return (
    <div className={styles.loader} data-loader data-leaving={leaving} role="status" aria-label={t.loading}>
      <noscript>
        <style>{"[data-loader]{display:none}"}</style>
      </noscript>
      {locale === "ar" ? (
        <p className={styles.wordText} aria-hidden="true">
          {t.loaderWord}
        </p>
      ) : (
        <svg className={styles.word} viewBox={`${x} ${y} ${w} ${h}`} style={{ width: WORD_WIDTH }} aria-hidden="true" focusable="false">
          {LOADING_LETTERS.map((letter, i) => (
            <path key={i} d={letter.d} pathLength={1} className={styles.letter} style={{ "--i": i } as CSSProperties} />
          ))}
        </svg>
      )}
    </div>
  );
}
