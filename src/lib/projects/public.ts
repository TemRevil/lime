import { createClient } from "@supabase/supabase-js";
import { ContentError } from "@/lib/content";
import type { ProjectNeighbor, ProjectRecord, ProjectSummaryRecord } from "./portfolio";

/** What a project card renders: no long text and no gallery go to the section. */
export const PROJECT_SUMMARY_COLUMNS =
  "id, slug, title, tagline, cover_url, category, tech, status, year, sort_order, created_at";

/** The summary plus the case study, for one project's page. */
export const PUBLIC_PROJECT_COLUMNS = `${PROJECT_SUMMARY_COLUMNS}, description, gallery, problem_image, solution_image, mobile_screens, live_url, repo_url, role, problem, solution, features, result, learnings`;

type QueryResult = { data: unknown[] | null; error: { message: string } | null };

type PublishedProjectsClient = {
  from: (table: "projects") => {
    select: (columns: string) => {
      eq: (column: string, value: boolean) => {
        order: (column: string, options: { ascending: boolean }) => {
          order: (column: string, options: { ascending: boolean }) => PromiseLike<QueryResult>;
        };
      };
    };
  };
};

/** One published project by slug, with the projects either side of it in display order. */
export type PublishedProject = {
  project: ProjectRecord;
  previous: ProjectNeighbor | null;
  next: ProjectNeighbor | null;
  /** 1-based place in the published list, and how many there are: the page's "03 / 15". */
  position: number;
  total: number;
};

function ordered(client: PublishedProjectsClient, columns: string) {
  // RLS already hides drafts; the filter repeats the intent and keeps a draft
  // that happens to share a slug from answering for a published one.
  return client
    .from("projects")
    .select(columns)
    .eq("published", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
}

/**
 * Published projects for the English homepage, in the dashboard's display order.
 *
 * Runs with the publishable key only (never the owner secret): RLS exposes `published = true`
 * rows to the public, and the query repeats that filter so the intent is obvious here.
 */
export async function getPublishedProjects(
  client: PublishedProjectsClient = publicClient(),
): Promise<ProjectSummaryRecord[]> {
  const { data, error } = await ordered(client, PROJECT_SUMMARY_COLUMNS);
  if (error) throw new ContentError(error.message);
  return (data ?? []) as ProjectSummaryRecord[];
}

/**
 * One published project by its slug, ready for its page.
 *
 * Reads the whole ordered list once (a portfolio has few rows) so previous/next
 * always agree with the section's order, instead of being a second guess at it.
 * Null means no published project has that slug; the page turns that into a 404.
 */
export async function getPublishedProject(
  slug: string,
  client: PublishedProjectsClient = publicClient(),
): Promise<PublishedProject | null> {
  const { data, error } = await ordered(client, PUBLIC_PROJECT_COLUMNS);
  if (error) throw new ContentError(error.message);
  const rows = (data ?? []) as ProjectRecord[];
  const index = rows.findIndex((row) => row.slug === slug);
  if (index < 0) return null;
  const neighbor = (row: ProjectRecord | undefined, at: number): ProjectNeighbor | null =>
    row
      ? {
          slug: row.slug,
          title: row.title,
          coverUrl: row.cover_url || null,
          tagline: row.tagline ?? "",
          category: row.category ?? null,
          position: at + 1,
        }
      : null;
  return {
    project: rows[index],
    previous: neighbor(rows[index - 1], index - 1),
    next: neighbor(rows[index + 1], index + 1),
    position: index + 1,
    total: rows.length,
  };
}

function publicClient(): PublishedProjectsClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  // Publishable keys are the recommended public key; the legacy anon key stays as a fallback.
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new ContentError(
      "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be set (see .env.example)",
    );
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  }) as unknown as PublishedProjectsClient;
}
