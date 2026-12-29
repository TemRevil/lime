import type { Metadata } from "next";
import { Empty, SectionHead } from "@/components/dashboard/Section";
import { ProjectView } from "@/components/dashboard/ProjectView";
import { getContributors, getProject, getTechStack } from "@/lib/dashboard/queries";

export const metadata: Metadata = { title: "Project | Dashboard", robots: { index: false, follow: false } };

const BACK = { href: "/dashboard/projects", label: "Back to Projects" };

// No loading state of its own on purpose: a cover can only grow out of the list's if this page arrives whole.
// Until then the list stays, with the row's cover breathing.
export const instant = false;

export default async function ProjectRecordPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [project, contributors, tech] = await Promise.all([getProject(slug), getContributors(), getTechStack()]);
  if (!project) {
    return (
      <>
        <SectionHead title="Projects" icon="projects" back={BACK} />
        <Empty icon="projects" title="This project is not here" text="It may have been removed, or its address is wrong." />
      </>
    );
  }
  return <ProjectView project={project} contributors={contributors} tech={tech} back={BACK} />;
}
