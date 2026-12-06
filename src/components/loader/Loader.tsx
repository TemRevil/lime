import type { CSSProperties } from "react";
import { LOADING_BOX, LOADING_LETTERS } from "./glyphs";
import { WORD_WIDTH_CSS } from "./layout";
import styles from "./loader.module.css";

/**
 * The cover shown until the site is ready: "Loading" written by hand in Finger Paint, letter by letter. The writing is a CSS
 * animation, so it starts on the first paint, before any script. `leaving` fades it out (when the water cannot run).
 */
export function Loader({ leaving }: { leaving: boolean }) {
  const { x, y, w, h } = LOADING_BOX;
  return (
    <div className={styles.loader} data-loader data-leaving={leaving} role="status" aria-label="Loading">
      <noscript>
        <style>{"[data-loader]{display:none}"}</style>
      </noscript>
      <svg className={styles.word} viewBox={`${x} ${y} ${w} ${h}`} style={{ width: WORD_WIDTH_CSS }} aria-hidden="true" focusable="false">
        {LOADING_LETTERS.map((letter, i) => (
          <path key={i} d={letter.d} pathLength={1} className={styles.letter} style={{ "--i": i } as CSSProperties} />
        ))}
      </svg>
    </div>
  );
}
