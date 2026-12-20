import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { DashboardGate } from "@/components/dashboard/SetupNotice";
import { ProjectForm } from "@/components/dashboard/ProjectForm";
import { getProjectById, getUsedTechTags } from "@/lib/projects/queries";
import { projectToInput } from "@/lib/projects/schema";
import styles from "@/components/dashboard/projects.module.css";

// Authenticated admin page: never prerendered, so it may read runtime data (params/auth) without streaming boundaries around the root SkipLink.
export const instant = false;

export const metadata: Metadata = {
  title: "Edit project · Dashboard",
  robots: { index: false, follow: false },
};

async function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [project, usedTags] = await Promise.all([getProjectById(id), getUsedTechTags()]);
  if (!project) notFound();
  return (
    <div className={styles.shell}>
      <h1 className={styles.title}>Edit project</h1>
      <p className={styles.sub}>{project.title}</p>
      <ProjectForm initial={projectToInput(project)} projectId={project.id} usedTags={usedTags} />
    </div>
  );
}

export default function Page({ params }: PageProps<"/dashboard/projects/[id]/edit">) {
  return (
    <Suspense fallback={<main style={{ minHeight: "100dvh" }} />}>
      <DashboardGate>
        <EditProjectPage params={params} />
      </DashboardGate>
    </Suspense>
  );
}
