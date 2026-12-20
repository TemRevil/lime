import type { Project as ContentProject } from "@/lib/content";
import type { Project as ProjectRow, ProjectCategory, ProjectStatus } from "./schema";

/** The columns of a published project the portfolio actually shows (see lib/projects/public.ts). */
export type ProjectRecord = Pick<
  ProjectRow,
  | "id"
  | "title"
  | "tagline"
  | "description"
  | "cover_url"
  | "gallery"
  | "category"
  | "tech"
  | "status"
  | "live_url"
  | "repo_url"
  | "role"
  | "year"
  | "problem"
  | "solution"
  | "features"
  | "learnings"
>;

/** Everything the details modal needs. Absent on the static `/ar` cards, which stay unclickable. */
export type ProjectDetails = {
  category: ProjectCategory;
  status: ProjectStatus;
  description: string;
  gallery: string[];
  liveUrl: string | null;
  repoUrl: string | null;
  role: string;
  problem: string;
  solution: string;
  features: string[];
  learnings: string;
};

/** What the Projects slide renders: one card, optionally with a details modal behind it. */
export type ProjectCard = {
  id: string;
  title: string;
  tagline: string;
  year: string;
  tech: string[];
  coverUrl: string | null;
  details?: ProjectDetails;
};

const text = (value: string | null | undefined) => (value ?? "").trim();
const list = (value: string[] | null | undefined) => (value ?? []).map((item) => item.trim()).filter(Boolean);

/** Map a row of the dashboard's `projects` table to the public card + modal model. */
export function toProjectCard(row: ProjectRecord): ProjectCard {
  const cover = text(row.cover_url);
  return {
    id: row.id,
    title: text(row.title),
    tagline: text(row.tagline),
    year: text(row.year),
    tech: list(row.tech),
    coverUrl: cover || null,
    details: {
      category: row.category,
      status: row.status,
      description: row.description ?? "",
      gallery: list(row.gallery),
      liveUrl: text(row.live_url) || null,
      repoUrl: text(row.repo_url) || null,
      role: text(row.role),
      problem: row.problem ?? "",
      solution: row.solution ?? "",
      features: list(row.features),
      learnings: row.learnings ?? "",
    },
  };
}

/** Map the hand-written Arabic copy (`lib/i18n.ts`) to the same card model, minus the modal. */
export function staticProjectCards(projects: ContentProject[]): ProjectCard[] {
  return projects.map((project, index) => ({
    id: `static-${index}`,
    title: project.title,
    tagline: project.summary,
    year: project.year,
    tech: project.tags,
    coverUrl: project.image ?? null,
  }));
}
