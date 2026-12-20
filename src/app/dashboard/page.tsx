import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { DashboardGate } from "@/components/dashboard/SetupNotice";
import styles from "@/components/dashboard/projects.module.css";

export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false, follow: false },
};

async function DashboardHome() {
  return (
    <DashboardGate>
      <div className={styles.shell}>
        <h1 className={styles.title}>Dashboard</h1>
        <p className={styles.sub}>Projects are the first section wired up.</p>
        <p style={{ marginTop: 20 }}>
          <Link href="/dashboard/projects" className={styles.primary}>
            Open projects
          </Link>
        </p>
      </div>
    </DashboardGate>
  );
}

// Blank on --bg until the auth read streams in (see AGENTS.md: nothing typed before the loader pattern).
export default function DashboardPage() {
  return (
    <Suspense fallback={<main style={{ minHeight: "100dvh" }} />}>
      <DashboardHome />
    </Suspense>
  );
}
