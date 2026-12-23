import type { Metadata } from "next";
import { SettingsView } from "@/components/dashboard/SettingsView";
import styles from "@/components/dashboard/settings.module.css";

export const metadata: Metadata = {
  title: "Settings · Dashboard",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <div className={styles.shell}>
      <SettingsView />
    </div>
  );
}
