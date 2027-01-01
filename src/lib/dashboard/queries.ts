import "server-only";
import { redirect } from "next/navigation";
import { getMember } from "@/lib/auth/session";
import { normalizeGallery } from "@/lib/projects/schema";
import { supabaseDashboard } from "@/lib/supabase/dashboard";
import type { Contributor, DashboardProject, Tech } from "./types";

// Every query checks the `.env.local` session before reading through the server-only dashboard client.

async function requireDashboardDb() {
  if (!(await getMember())) redirect("/dashboard/login");
  return supabaseDashboard();
}

const COLUMNS =
  "id, slug, title, category, description, problem, solution, cover_url, gallery, live_url, repo_url, download_url, tech, published, project_contributors(position, contributors(id, name, url, avatar_url))";

type ProjectRow = Omit<DashboardProject, "contributors" | "views"> & {
  project_contributors: { position: number; contributors: Contributor }[];
};

const projectOf = ({ project_contributors, ...row }: ProjectRow, views: number): DashboardProject => ({
  ...row,
  gallery: normalizeGallery(row.gallery),
  contributors: project_contributors.sort((a, b) => a.position - b.position).map((p) => p.contributors),
  views,
});

/** Every project, drafts included, in the site's order. */
export async function getProjects(): Promise<DashboardProject[]> {
  const db = await requireDashboardDb();
  const [projects, views] = await Promise.all([
    db.from("projects").select(COLUMNS).order("sort_order").order("created_at"),
    db.rpc("project_view_totals"),
  ]);
  if (projects.error) throw new Error(projects.error.message);
  if (views.error) throw new Error(views.error.message);
  const totals = new Map((views.data as { project_id: string; total: number }[]).map((v) => [v.project_id, Number(v.total)]));
  return (projects.data as unknown as ProjectRow[]).map((row) => projectOf(row, totals.get(row.id) ?? 0));
}

/** One project, draft or not, by its address. */
export async function getProject(slug: string): Promise<DashboardProject | null> {
  const db = await requireDashboardDb();
  const [project, views] = await Promise.all([
    db.from("projects").select(COLUMNS).eq("slug", slug).maybeSingle(),
    db.rpc("project_view_totals"),
  ]);
  const error = project.error ?? views.error;
  if (error) throw new Error(error.message);
  if (!project.data) return null;
  const row = project.data as unknown as ProjectRow;
  const total = (views.data as { project_id: string; total: number }[]).find((v) => v.project_id === row.id)?.total;
  return projectOf(row, Number(total ?? 0));
}

export async function getContributors(): Promise<(Contributor & { used: number })[]> {
  const db = await requireDashboardDb();
  const { data, error } = await db.from("contributors").select("id, name, url, avatar_url, project_contributors(count)").order("name");
  if (error) throw new Error(error.message);
  return (data as unknown as (Contributor & { project_contributors: { count: number }[] })[]).map(
    ({ project_contributors, ...row }) => ({ ...row, used: project_contributors[0]?.count ?? 0 }),
  );
}

export async function getTechStack(): Promise<(Tech & { used: number })[]> {
  const db = await requireDashboardDb();
  const [tags, projects] = await Promise.all([
    db.from("tags").select("id, name, icon_url").order("name"),
    db.from("projects").select("tech"),
  ]);
  const error = tags.error ?? projects.error;
  if (error) throw new Error(error.message);
  const used = new Map<string, number>();
  for (const { tech } of projects.data as { tech: string[] }[]) {
    for (const name of new Set(tech.map((t) => t.toLowerCase()))) used.set(name, (used.get(name) ?? 0) + 1);
  }
  return (tags.data as Tech[]).map((tag) => ({ ...tag, used: used.get(tag.name.toLowerCase()) ?? 0 }));
}
