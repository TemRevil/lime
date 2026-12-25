import type { CSSProperties } from "react";
import { SIGNATURE, penStrokes } from "@/lib/signature";
import styles from "./signature.module.css";

const STROKES = penStrokes(0.9);

/** An autograph across the portrait that writes itself, stroke by stroke, in one flat line of ink. */
export function Signature({ write }: { /** False behind the loader; the writing starts once it leaves. */ write: boolean }) {
  return (
    <div className={styles.box} data-signature data-write={write} aria-hidden="true">
      <svg viewBox={`0 0 ${SIGNATURE.width} ${SIGNATURE.height}`} className={styles.ink} focusable="false">
        {STROKES.map((s) => (
          <path key={s.d} d={s.d} pathLength={1} style={{ "--at": `${s.at}s`, "--for": `${s.seconds}s` } as CSSProperties} />
        ))}
      </svg>
    </div>
  );
}
