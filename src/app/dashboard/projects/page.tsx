import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { DashboardGate } from "@/components/dashboard/SetupNotice";
import { ProjectList } from "@/components/dashboard/ProjectList";
import { getAllProjects } from "@/lib/projects/queries";
import styles from "@/components/dashboard/projects.module.css";

export const metadata: Metadata = {
  title: "Projects · Dashboard",
  robots: { index: false, follow: false },
};

async function ProjectsPage() {
  const projects = await getAllProjects();
  return (
    <div className={styles.shell}>
      <div className={styles.head}>
        <div>
          <h1 className={styles.title}>Projects</h1>
          <p className={styles.sub}>
            Drag “⠿” to reorder. Published projects appear on the English homepage; Arabic stays hand-written.
          </p>
        </div>
        <Link href="/dashboard/projects/new" className={styles.primary}>
          + New project
        </Link>
      </div>
      <ProjectList initial={projects} />
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<main style={{ minHeight: "100dvh" }} />}>
      <DashboardGate>
        <ProjectsPage />
      </DashboardGate>
    </Suspense>
  );
}
