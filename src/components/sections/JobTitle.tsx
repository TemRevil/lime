import { BrushFilters, Marked } from "@/components/brush/Brush";
import { TitleArrow } from "./TitleArrow";
import styles from "./jobTitle.module.css";

const ACCENT = "#cdff41";

/**
 * The job title over the name: its last word on a stroke of accent paint, and a hand-drawn arrow from it to the person
 * in the portrait. Both draw themselves as the loader leaves.
 */
export function JobTitle({ title, draw }: { title: string; /** False behind the loader. */ draw: boolean }) {
  const words = title.trim().split(/\s+/);
  const last = words.pop();
  return (
    <div data-reveal data-job data-draw={draw} className={styles.row}>
      <BrushFilters />
      <p data-role className={styles.role}>
        {words.length > 0 ? `${words.join(" ")} ` : null}
        <Marked kind="swipe" brush="paint" color={ACCENT} seed={4} delay={0.9}>
          {last}
        </Marked>
      </p>
      <TitleArrow />
    </div>
  );
}
