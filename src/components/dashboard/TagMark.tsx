import type { CSSProperties } from "react";
import { stackMark } from "@/lib/stackField";
import styles from "./tags.module.css";

/**
 * A tag's mark: the stack section's logo for a known technology (React, Next.js,
 * Supabase...), its first two letters otherwise - on a wash of the tag's own color.
 * Decorative: the tag's name always sits next to it.
 */
export function TagMark({ name, color }: { name: string; color: string }) {
  const mark = stackMark(name);
  const label =
    (mark.kind === "text" ? mark.text.replace(/[{}]/g, "") : name).trim().slice(0, 2).toUpperCase() || "?";
  return (
    <span className={styles.mark} style={{ "--tag-color": color } as CSSProperties} aria-hidden="true">
      {mark.kind === "logo" ? (
        // eslint-disable-next-line @next/next/no-img-element -- small static SVGs; next/image adds nothing here
        <img src={mark.src} alt="" width={22} height={22} draggable={false} />
      ) : (
        <span className={styles.markText}>{label}</span>
      )}
    </span>
  );
}
