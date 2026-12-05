import type { Project } from "@/lib/content";
import styles from "../deck.module.css";

export function Projects({ projects }: { projects: Project[] }) {
  return (
    <ul role="list" className={styles.projectGrid}>
      {projects.map((p) => (
        <li key={p.title} data-reveal className={styles.card}>
          <span className={styles.label}>{p.year}</span>
          <h3>{p.title}</h3>
          <p>{p.summary}</p>
          <ul role="list" className={styles.tags}>
            {p.tags.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
