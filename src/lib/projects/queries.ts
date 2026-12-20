import "server-only";
import { supabaseDashboard } from "@/lib/supabase/dashboard";
import type { Project } from "./schema";

const COLUMNS =
  "id, slug, title, tagline, description, cover_url, gallery, category, tech, status, live_url, repo_url, role, year, problem, solution, features, learnings, featured, published, sort_order, created_at, updated_at";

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

export async function getProjectById(id: string): Promise<Project | null> {
  const { data, error } = await supabaseDashboard().from("projects").select(COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Project | null) ?? null;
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
