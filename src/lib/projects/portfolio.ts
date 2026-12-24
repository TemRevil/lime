import type { Project as ContentProject } from "@/lib/content";
import {
  normalizeGallery,
  type GalleryImage,
  type MobileScreen,
  type Project as ProjectRow,
  type ProjectCategory,
  type ProjectStatus,
} from "./schema";

/** The summary columns the Projects section renders (see lib/projects/public.ts). */
export type ProjectSummaryRecord = Pick<
  ProjectRow,
  "id" | "slug" | "title" | "tagline" | "cover_url" | "category" | "tech" | "status" | "year" | "sort_order" | "created_at"
>;

/** A published project in full: its summary plus everything its page renders. */
export type ProjectRecord = ProjectSummaryRecord &
  Pick<
    ProjectRow,
    | "description"
    | "gallery"
    | "problem_image"
    | "solution_image"
    | "mobile_screens"
    | "live_url"
    | "repo_url"
    | "role"
    | "problem"
    | "solution"
    | "features"
    | "result"
    | "learnings"
  >;

/** What the Projects section shows for one project: enough to sell it, nothing more. */
export type ProjectSummary = {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  year: string;
  tech: string[];
  coverUrl: string | null;
  /** Null on the hand-written Arabic cards, which carry no category or status. */
  category: ProjectCategory | null;
  status: ProjectStatus | null;
};

/** The case study behind a project's page. */
export type ProjectDetails = {
  description: string;
  gallery: GalleryImage[];
  /** The screenshot inside the problem chapter; null leaves the chapter text-only. */
  problemImage: string | null;
  /** The screenshot inside the solution chapter; null leaves the chapter text-only. */
  solutionImage: string | null;
  mobileScreens: MobileScreen[];
  liveUrl: string | null;
  repoUrl: string | null;
  role: string;
  problem: string;
  solution: string;
  features: string[];
  result: string;
  learnings: string;
};

/** One project page: the summary shared with the section, and the details only the page reads. */
export type ProjectPageModel = ProjectSummary & { details: ProjectDetails };

/** The projects either side of one, in the dashboard's order (or the Arabic list's order). */
export type ProjectNeighbor = {
  slug: string;
  title: string;
  coverUrl: string | null;
  tagline?: string;
  category?: ProjectCategory | null;
  /** 1-based place in the list, for the next card's "03" in the reference. */
  position?: number;
};

const text = (value: string | null | undefined) => (value ?? "").trim();
const list = (value: string[] | null | undefined) => (value ?? []).map((item) => item.trim()).filter(Boolean);

/** Map a published `projects` row to what a card needs. */
export function toProjectSummary(row: ProjectSummaryRecord): ProjectSummary {
  return {
    id: row.id,
    slug: text(row.slug),
    title: text(row.title),
    tagline: text(row.tagline),
    year: text(row.year),
    tech: list(row.tech),
    coverUrl: text(row.cover_url) || null,
    category: row.category ?? null,
    status: row.status ?? null,
  };
}

/** Map a published `projects` row to its full page. */
export function toProjectPage(row: ProjectRecord): ProjectPageModel {
  return {
    ...toProjectSummary(row),
    details: {
      description: row.description ?? "",
      gallery: normalizeGallery(row.gallery ?? []),
      problemImage: text(row.problem_image) || null,
      solutionImage: text(row.solution_image) || null,
      mobileScreens: row.mobile_screens,
      liveUrl: text(row.live_url) || null,
      repoUrl: text(row.repo_url) || null,
      role: text(row.role),
      problem: row.problem ?? "",
      solution: row.solution ?? "",
      features: list(row.features),
      result: row.result ?? "",
      learnings: row.learnings ?? "",
    },
  };
}

/**
 * A hand-written content project's slug. Arabic titles cannot be slugified into
 * Latin, so each project carries its slug next to its title; the place in the
 * list is a stable fallback, never a guess at the title.
 */
export function contentProjectSlug(project: ContentProject, index: number): string {
  return text(project.slug) || `project-${index + 1}`;
}

function contentSummary(project: ContentProject, index: number): ProjectSummary {
  return {
    id: `static-${index}`,
    slug: contentProjectSlug(project, index),
    title: project.title,
    tagline: project.summary,
    year: project.year,
    tech: project.tags,
    coverUrl: project.image ?? null,
    category: null,
    status: null,
  };
}

/** Map the hand-written Arabic copy (`lib/i18n.ts`) to the same card model. */
export function staticProjectCards(projects: ContentProject[]): ProjectSummary[] {
  return projects.map(contentSummary);
}

/** The Arabic project's page: same shape as the English one, filled only where copy exists. */
export function staticProjectPage(project: ContentProject, index: number): ProjectPageModel {
  const details = project.details ?? {};
  return {
    ...contentSummary(project, index),
    details: {
      description: text(details.description),
      gallery: normalizeGallery(details.gallery ?? []),
      problemImage: text(details.problemImage) || null,
      solutionImage: text(details.solutionImage) || null,
      mobileScreens: details.mobileScreens ?? [],
      liveUrl: text(details.liveUrl) || null,
      repoUrl: text(details.repoUrl) || null,
      role: text(details.role),
      problem: text(details.problem),
      solution: text(details.solution),
      features: list(details.features),
      result: text(details.result),
      learnings: text(details.learnings),
    },
  };
}
