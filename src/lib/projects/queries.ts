import "server-only";
import { supabaseDashboard } from "@/lib/supabase/dashboard";
import type { Project } from "./schema";
import { sumViewTotals, type ProjectViewRow } from "./views";

const COLUMNS =
  "id, slug, title, tagline, summary, description, cover_url, hero_phone_image, gallery, problem_image, solution_image, mobile_screens, category, tech, status, live_url, repo_url, role, year, problem, solution, features, result, title_ar, tagline_ar, summary_ar, description_ar, problem_ar, solution_ar, features_ar, result_ar, learnings, featured, published, sort_order, created_at, updated_at";

/** All projects (including drafts) for the dashboard, in display order. */
export async function getAllProjects(): Promise<Project[]> {
  const { data, error } = await supabaseDashboard()
    .from("projects")
    .select(COLUMNS)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as Project[];
}

/**
 * Total views per project id, for the dashboard only.
 *
 * `project_views` has no policy for the public keys, so this read needs the
 * server-only secret key; the public site never sees these numbers.
 */
export async function getProjectViewTotals(): Promise<Record<string, number>> {
  const { data, error } = await supabaseDashboard().from("project_views").select("project_id, count");
  if (error) throw new Error(error.message);
  return sumViewTotals((data ?? []) as ProjectViewRow[]);
}

/** Every tech tag already in use, for autocomplete in the form. */
export async function getUsedTechTags(): Promise<string[]> {
  const { data, error } = await supabaseDashboard().from("projects").select("tech");
  if (error) throw new Error(error.message);
  const tags = new Set<string>();
  for (const row of data ?? []) {
    for (const tag of (row.tech as string[] | null) ?? []) tags.add(tag);
  }
  return [...tags].sort((a, b) => a.localeCompare(b));
}
