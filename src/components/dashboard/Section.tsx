import Link from "next/link";
import type { ReactNode } from "react";
import { icons } from "./icons";
import styles from "./dashboard.module.css";

type IconName = keyof typeof icons;

const SETTINGS = { href: "/dashboard/settings", label: "Back to Settings" };

/** Every section opens the same way: its icon and title, and across from them what can be done there. */
export function SectionHead({
  title,
  icon,
  back,
  badge,
  children,
}: {
  title: string;
  icon: IconName;
  /** The way back to what this is a part of: `true` for Settings. */
  back?: boolean | { href: string; label: string };
  /** Set for one record rather than a section (a word on its state, or null): its title is a name, of any length. */
  badge?: string | null;
  children?: ReactNode;
}) {
  const to = back === true ? SETTINGS : back;
  return (
    <header className={styles.head}>
      {to ? (
        <Link href={to.href} className={styles.backButton} aria-label={to.label}>
          {icons.chevron}
        </Link>
      ) : null}
      <h1 className={styles.title}>
        <span className={styles.titleIcon}>{icons[icon]}</span>
        {badge === undefined ? title : <span className={styles.titleName}>{title}</span>}
      </h1>
      {badge ? <span className={styles.badge}>{badge}</span> : null}
      <div className={styles.headActions}>{children}</div>
    </header>
  );
}

export function Empty({ icon, title, text, children }: { icon: IconName; title: string; text: string; children?: ReactNode }) {
  return (
    <div className={styles.empty}>
      <span className={styles.emptyIcon}>{icons[icon]}</span>
      <h2 className={styles.emptyTitle}>{title}</h2>
      <p className={styles.emptyText}>{text}</p>
      {children}
    </div>
  );
}

/** The section while its rows are on their way: the same head, and rows of the same height. */
export function TableSkeleton({ title, icon, back }: { title: string; icon: IconName; back?: boolean }) {
  return (
    <>
      <SectionHead title={title} icon={icon} back={back} />
      <div className={styles.panel} role="status" aria-label={`Loading ${title}`}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={styles.skeletonRow}>
            <span className={styles.skeleton} style={{ width: 64, height: 40 }} />
            <span className={styles.skeleton} style={{ width: `${34 - i * 4}%` }} />
          </div>
        ))}
      </div>
    </>
  );
}
