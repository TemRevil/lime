import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardGate } from "@/components/dashboard/SetupNotice";
import { ProjectList } from "@/components/dashboard/ProjectList";
import { getAllProjects, getProjectViewTotals, getUsedTechTags } from "@/lib/projects/queries";
import styles from "@/components/dashboard/projects.module.css";

export const metadata: Metadata = {
  title: "Projects · Dashboard",
  robots: { index: false, follow: false },
};

async function ProjectsPage() {
  const [projects, usedTags, views] = await Promise.all([
    getAllProjects(),
    getUsedTechTags(),
    getProjectViewTotals(),
  ]);
  return (
    <div className={styles.shell}>
      <ProjectList initial={projects} usedTags={usedTags} views={views} />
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
