import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense, cache } from "react";
import { ErrorScreen } from "@/components/errors/ErrorScreen";
import { ProjectPage, ProjectPageSkeleton } from "@/components/projects/ProjectPage";
import { ViewPing } from "@/components/projects/ViewPing";
import { ContentError } from "@/lib/content";
import { ERRORS } from "@/lib/errors";
import { AR_CONTENT } from "@/lib/i18n";
import { contentProjectSlug, staticProjectPage, toProjectPage } from "@/lib/projects/portfolio";
import { getPublishedProject } from "@/lib/projects/public";

type Props = PageProps<"/ar/projects/[slug]">;

const bySlug = cache((slug: string) => getPublishedProject(slug, undefined, "ar"));

const projects = AR_CONTENT.projects;

function indexOfSlug(slug: string): number {
  return projects.findIndex((project, index) => contentProjectSlug(project, index) === slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  try {
    await connection();
    const found = await bySlug(slug);
    if (found) {
      const project = toProjectPage(found.project, "ar");
      return {
        title: `${project.title} | محفظة ${AR_CONTENT.about.name}`,
        description: project.tagline || undefined,
        alternates: {
          canonical: `/ar/projects/${project.slug}`,
          languages: {
            ar: `/ar/projects/${project.slug}`,
            en: `/projects/${project.slug}`,
          },
        },
      };
    }
  } catch {
    // Fall through to the hand-written copy; the page itself shows the 503 screen.
  }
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
 * The Arabic project page. It reads the same published database row as the
 * English page, in Arabic (`*_ar` fields, English as fallback), so publishing
 * a project creates its Arabic page with no code change. A slug that only
 * exists in the hand-written `AR_CONTENT` copy still renders from that copy.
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

async function Project({ slug }: { slug: string }) {
  // Content is read per request, so dashboard edits show up without a rebuild.
  await connection();

  let found;
  try {
    found = await bySlug(slug);
  } catch (e) {
    const message = e instanceof ContentError ? e.message : "Unexpected error while loading the project";
    const detail =
      process.env.NODE_ENV === "development" ? `${message}. Start the local database with "npx supabase start" and reload.` : undefined;
    return <ErrorScreen info={ERRORS[503]} detail={detail} homeHref="/ar" />;
  }

  if (found) {
    return (
      <>
        {/* Same private per-project counter as the English page; the slug is language-independent. */}
        <ViewPing slug={found.project.slug} />
        <ProjectPage
          project={toProjectPage(found.project, "ar")}
          locale="ar"
          previous={found.previous}
          next={found.next}
          position={found.position}
          total={found.total}
          languageHref={`/projects/${found.project.slug}`}
        />
      </>
    );
  }

  const index = indexOfSlug(slug);
  if (index < 0) notFound();
  const project = staticProjectPage(projects[index], index);
  const total = projects.length;
  const neighbor = (at: number) => {
    if (total <= 1) return null;
    const wrapped = projects[(at + total) % total];
    const wrappedIndex = (at + total) % total;
    return {
      slug: contentProjectSlug(wrapped, wrappedIndex),
      title: wrapped.title,
      coverUrl: wrapped.image ?? null,
      tagline: wrapped.summary,
      category: null,
      position: wrappedIndex + 1,
    };
  };
  // No database row backs this hand-written slug, so an English counterpart may not exist:
  // leave languageHref unset and let the masthead switch return to the English home.
  return (
    <ProjectPage
      project={project}
      locale="ar"
      previous={neighbor(index - 1)}
      next={neighbor(index + 1)}
      position={index + 1}
      total={total}
    />
  );
}
