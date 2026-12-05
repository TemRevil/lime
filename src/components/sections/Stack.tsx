import type { StackGroup } from "@/lib/content";
import styles from "../deck.module.css";

export function Stack({ groups }: { groups: StackGroup[] }) {
  return (
    <div className={styles.stackGrid}>
      {groups.map((g) => (
        <section key={g.group} data-reveal className={styles.stackGroup}>
          <h3 className={styles.label}>{g.group}</h3>
          <ul role="list">
            {g.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
