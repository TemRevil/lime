/* eslint-disable @next/next/no-img-element -- small pictures from storage; next/image would need every database host listed */
import { stackMark } from "@/lib/stackField";
import styles from "./dashboard.module.css";

/** A technology's icon: the uploaded one, else the site's own logo for that name, else its first letter. */
export function TechMark({ name, icon, large }: { name: string; icon: string | null; large?: boolean }) {
  const known = stackMark(name);
  const src = icon ?? (known.kind === "logo" ? known.src : null);
  return (
    <span className={styles.mark} data-large={large || undefined} aria-hidden="true">
      {src ? <img src={src} alt="" /> : name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** A person: their photo, else their initials. */
export function Avatar({ name, src, large }: { name: string; src: string | null; large?: boolean }) {
  const words = name.trim().split(/\s+/);
  const initials = [words[0], words.length > 1 ? words[words.length - 1] : ""].map((w) => w.slice(0, 1)).join("");
  return (
    <span className={styles.avatar} data-large={large || undefined} aria-hidden="true">
      {src ? <img src={src} alt="" /> : initials.toUpperCase()}
    </span>
  );
}
