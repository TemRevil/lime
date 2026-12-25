import type { CSSProperties } from "react";
import type { StackGroup } from "@/lib/content";
import { fieldSlots, floatMotion, stackMark } from "@/lib/stackField";
import styles from "../deck.module.css";
import { Palm } from "./Palm";

/**
 * The stack as brand logos floating over the section, with a palm's shadow falling in from the top corner.
 * Every item from the database gets a place (`lib/stackField.ts`); the stylesheet picks the wide or the narrow
 * set of places, so the server's first paint is already laid out.
 */
export function Stack({ groups }: { groups: StackGroup[] }) {
  const items = groups.flatMap((g) => g.items);
  const wide = fieldSlots(items.length, "wide");
  const narrow = fieldSlots(items.length, "narrow");
  return (
    <div className={styles.stackField} style={{ "--rows": Math.ceil(items.length / 3) } as CSSProperties}>
      <Palm src="/stack/palm-shadow.webp" className={styles.palm} liveClassName={styles.palmLive} />
      <ul role="list" className={styles.logos}>
        {items.map((item, i) => {
          const mark = stackMark(item);
          const motion = floatMotion(i);
          const place = {
            "--x": `${wide[i].x}%`,
            "--y": `${wide[i].y}%`,
            "--nx": `${narrow[i].x}%`,
            "--ny": `${narrow[i].y}%`,
            "--tilt": `${wide[i].tilt}deg`,
          } as CSSProperties;
          const drift = {
            "--dur": `${motion.duration}s`,
            "--delay": `${motion.delay}s`,
            "--rise": `${motion.rise}px`,
            "--sway": `${motion.sway}deg`,
          } as CSSProperties;
          return (
            <li key={`${item}-${i}`} data-reveal className={styles.logo} style={place}>
              <span className={styles.float} style={drift}>
                {mark.kind === "logo" ? (
                  // eslint-disable-next-line @next/next/no-img-element -- small static SVGs; next/image adds nothing here
                  <img src={mark.src} alt={item} width={80} height={80} draggable={false} />
                ) : (
                  <span role="img" aria-label={item} className={styles.textMark}>
                    {mark.text}
                  </span>
                )}
              </span>
              {/* The name on hover. Hidden from screen readers, which already read it from the mark's own name. */}
              <span className={styles.tip} data-tip aria-hidden="true">
                {item}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
