import type { Testimonial } from "@/lib/content";
import styles from "../deck.module.css";

export function Testimonials({ items }: { items: Testimonial[] }) {
  return (
    <ul role="list" className={styles.quotes}>
      {items.map((t, i) => (
        <li key={i} data-reveal>
          <blockquote>{t.quote}</blockquote>
          <p className={styles.label}>
            {t.author}, {t.role}
          </p>
        </li>
      ))}
    </ul>
  );
}
