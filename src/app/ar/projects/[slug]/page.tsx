import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProjectPage, ProjectPageSkeleton } from "@/components/projects/ProjectPage";
import { AR_CONTENT } from "@/lib/i18n";
import { contentProjectSlug, staticProjectPage } from "@/lib/projects/portfolio";

type Props = PageProps<"/ar/projects/[slug]">;

const projects = AR_CONTENT.projects;

function indexOfSlug(slug: string): number {
  return projects.findIndex((project, index) => contentProjectSlug(project, index) === slug);
}

/** The hand-written projects are static, so every page can be built ahead of time. */
export function generateStaticParams() {
  const slugs = projects.map(contentProjectSlug);
  // Cache Components needs at least one sample param to validate the route.
  return (slugs.length > 0 ? slugs : ["project-1"]).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const index = indexOfSlug(slug);
  if (index < 0) return { title: "404", robots: { index: false, follow: false } };
  const project = staticProjectPage(projects[index], index);
  return {
    title: `${project.title} | محفظة ${AR_CONTENT.about.name}`,
    description: project.tagline || undefined,
    alternates: { canonical: `/ar/projects/${project.slug}` },
  };
}

/**
 * The Arabic project page. It reads the hand-written copy in `lib/i18n.ts` -
 * `/ar` never reads the English database rows - and shares the English page's
 * template: sections without copy simply do not render.
 */
export default function ProjectRoute({ params }: Props) {
  return (
    <Suspense fallback={<ProjectPageSkeleton locale="ar" />}>
      {params.then(({ slug }) => (
        <Project slug={slug} />
      ))}
    </Suspense>
  );
}

function Project({ slug }: { slug: string }) {
  const index = indexOfSlug(slug);
  if (index < 0) notFound();
  const project = staticProjectPage(projects[index], index);
  const neighbor = (at: number) => {
    const other = projects[at];
    if (!other) return null;
    return {
      slug: contentProjectSlug(other, at),
      title: other.title,
      coverUrl: other.image ?? null,
      tagline: other.summary,
      category: null,
      position: at + 1,
    };
  };
  // The slugs agree across languages, so the English page is at the same slug.
  return (
    <ProjectPage
      project={project}
      locale="ar"
      previous={neighbor(index - 1)}
      next={neighbor(index + 1)}
      position={index + 1}
      total={projects.length}
      languageHref={`/projects/${project.slug}`}
    />
  );
}
