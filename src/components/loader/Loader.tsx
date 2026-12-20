import type { CSSProperties } from "react";
import { UI, type Locale } from "@/lib/i18n";
import { LOADING_BOX, LOADING_LETTERS } from "./glyphs";
import { WORD_WIDTH_CSS } from "./layout";
import styles from "./loader.module.css";

/**
 * The cover shown until the site is ready: "Loading" written by hand in Finger Paint, letter by letter. The writing is a CSS
 * animation, so it starts on the first paint, before any script. `leaving` fades it out (when the water cannot run).
 * In Arabic there are no hand-drawn glyphs to write with, so the word is typed in Lemonada instead; the water's
 * first frame draws the same text (`loader/snapshot.ts`), so the two still match.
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
        <svg className={styles.word} viewBox={`${x} ${y} ${w} ${h}`} style={{ width: WORD_WIDTH_CSS }} aria-hidden="true" focusable="false">
          {LOADING_LETTERS.map((letter, i) => (
            <path key={i} d={letter.d} pathLength={1} className={styles.letter} style={{ "--i": i } as CSSProperties} />
          ))}
        </svg>
      )}
    </div>
  );
}
