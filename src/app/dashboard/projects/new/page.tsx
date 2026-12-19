import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardGate } from "@/components/dashboard/SetupNotice";
import { ProjectForm } from "@/components/dashboard/ProjectForm";
import { getUsedTechTags } from "@/lib/projects/queries";
import { emptyProjectInput } from "@/lib/projects/schema";
import styles from "@/components/dashboard/projects.module.css";

export const metadata: Metadata = {
  title: "New project · Dashboard",
  robots: { index: false, follow: false },
};

async function NewProjectPage() {
  const usedTags = await getUsedTechTags();
  return (
    <div className={styles.shell}>
      <h1 className={styles.title}>New project</h1>
      <p className={styles.sub}>Title, tagline, category and one tech tag are enough to save a draft.</p>
      <ProjectForm initial={emptyProjectInput} usedTags={usedTags} />
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<main style={{ minHeight: "100dvh" }} />}>
      <DashboardGate>
        <NewProjectPage />
      </DashboardGate>
    </Suspense>
  );
}
