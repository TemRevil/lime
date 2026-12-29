import type { Metadata } from "next";
import { Suspense } from "react";
import { ProjectsSection } from "@/components/dashboard/ProjectsSection";
import { TableSkeleton } from "@/components/dashboard/Section";
import { getContributors, getProjects, getTechStack } from "@/lib/dashboard/queries";

export const metadata: Metadata = { title: "Projects | Dashboard", robots: { index: false, follow: false } };

export default function ProjectsPage() {
  return (
    <Suspense fallback={<TableSkeleton title="Projects" icon="projects" />}>
      <Projects />
    </Suspense>
  );
}

async function Projects() {
  const [projects, contributors, tech] = await Promise.all([getProjects(), getContributors(), getTechStack()]);
  return <ProjectsSection projects={projects} contributors={contributors} tech={tech} />;
}
