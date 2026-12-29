import type { Metadata } from "next";
import Link from "next/link";
import { icons } from "@/components/dashboard/icons";
import { SectionHead } from "@/components/dashboard/Section";
import styles from "@/components/dashboard/dashboard.module.css";

export const metadata: Metadata = { title: "Settings | Dashboard", robots: { index: false, follow: false } };

const PARTS = [
  { href: "/dashboard/settings/tech-stack", title: "Tech stack", text: "The technologies and icons your projects can use.", icon: icons.layers },
  { href: "/dashboard/settings/contributors", title: "Contributors", text: "The people you can credit on a project.", icon: icons.people },
];

export default function SettingsPage() {
  return (
    <>
      <SectionHead title="Settings" icon="settings" />
      <div className={styles.cards}>
        {PARTS.map((part) => (
          <Link key={part.href} href={part.href} className={styles.card}>
            <span className={styles.cardIcon}>{part.icon}</span>
            <span className={styles.cardTitle}>{part.title}</span>
            <span className={styles.cardText}>{part.text}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
