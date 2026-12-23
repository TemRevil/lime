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
import { contentProjectSlug, toProjectPage } from "@/lib/projects/portfolio";
import { getPublishedProject } from "@/lib/projects/public";

type Props = PageProps<"/projects/[slug]">;

/** One lookup per request, shared by the metadata and the page. */
const projectBySlug = cache(getPublishedProject);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  try {
    const found = await projectBySlug(slug);
    if (!found) return { title: "Project not found", robots: { index: false, follow: false } };
    const project = toProjectPage(found.project);
    return {
      title: `${project.title} · Mohand's Portfolio`,
      description: project.tagline || undefined,
      alternates: { canonical: `/projects/${project.slug}` },
      openGraph: {
        title: project.title,
        description: project.tagline || undefined,
        type: "article",
        images: project.coverUrl ? [project.coverUrl] : undefined,
      },
    };
  } catch {
    // The page itself shows the 503 screen; a database outage must not become a crash in metadata.
    return {};
  }
}

/**
 * One project, at its own address.
 *
 * `params` is runtime data (the slugs come from the database), so everything that
 * reads it sits behind Suspense, as Cache Components requires; the skeleton is
 * the page's shape, so the project streams into it without a jump. An unknown
 * slug renders the 404 page (with `noindex`; the status stays 200 once streaming
 * has started, which is the documented trade-off of a runtime param).
 */
export default function ProjectRoute({ params }: Props) {
  return (
    <Suspense fallback={<ProjectPageSkeleton />}>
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
    found = await projectBySlug(slug);
  } catch (e) {
    const message = e instanceof ContentError ? e.message : "Unexpected error while loading the project";
    const detail =
      process.env.NODE_ENV === "development" ? `${message}. Start the local database with "npx supabase start" and reload.` : undefined;
    return <ErrorScreen info={ERRORS[503]} detail={detail} />;
  }

  if (!found) notFound();
  return (
    <>
      {/* Counts the view after mount, once per tab session (see the component). */}
      <ViewPing slug={found.project.slug} />
      <ProjectPage
        project={toProjectPage(found.project)}
        locale="en"
        previous={found.previous}
        next={found.next}
        position={found.position}
        total={found.total}
        languageHref={arabicCounterpart(found.project.slug)}
      />
    </>
  );
}

/**
 * The Arabic page for this project when the hand-written copy has an entry with
 * the same slug, else the Arabic home. `/ar` never reads the database; the slug
 * is the agreement between the two copies.
 */
function arabicCounterpart(slug: string): string {
  const paired = AR_CONTENT.projects.some((project, index) => contentProjectSlug(project, index) === slug);
  return paired ? `/ar/projects/${slug}` : "/ar";
}
