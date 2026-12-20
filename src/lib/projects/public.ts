import { createClient } from "@supabase/supabase-js";
import { ContentError } from "@/lib/content";
import type { ProjectRecord } from "./portfolio";

/** Only the columns the public card + modal render, plus the ordering keys. */
export const PUBLIC_PROJECT_COLUMNS =
  "id, title, tagline, description, cover_url, gallery, category, tech, status, live_url, repo_url, role, year, problem, solution, features, learnings, sort_order, created_at";

type QueryResult = { data: ProjectRecord[] | null; error: { message: string } | null };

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

/**
 * Published projects for the English homepage, in the dashboard's display order.
 *
 * Runs with the publishable key only (never the owner secret): RLS exposes `published = true`
 * rows to the public, and the query repeats that filter so the intent is obvious here.
 */
export async function getPublishedProjects(
  client: PublishedProjectsClient = publicClient(),
): Promise<ProjectRecord[]> {
  const { data, error } = await client
    .from("projects")
    .select(PUBLIC_PROJECT_COLUMNS)
    .eq("published", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw new ContentError(error.message);
  return data ?? [];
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
