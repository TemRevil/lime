import type { GalleryImage, ProjectCategory } from "@/lib/projects/schema";

export type Contributor = { id: string; name: string; url: string | null; avatar_url: string | null };
/** One entry of the projects' tech stack (the `tags` table). */
export type Tech = { id: string; name: string; icon_url: string | null };

/** A project as the dashboard's table and form need it. */
export type DashboardProject = {
  id: string;
  slug: string;
  title: string;
  category: ProjectCategory;
  description: string;
  /** The case study's parts: the overview is `description`, the challenge is `problem`, the fix is `solution`. */
  problem: string;
  solution: string;
  cover_url: string | null;
  gallery: GalleryImage[];
  live_url: string | null;
  repo_url: string | null;
  download_url: string | null;
  tech: string[];
  /** The subset of `tech` shown on the public project page; null shows the whole stack. */
  priority_tech: string[] | null;
  published: boolean;
  contributors: Contributor[];
  views: number;
};

export type Saved = { ok: true } | { ok: false; error: string };
