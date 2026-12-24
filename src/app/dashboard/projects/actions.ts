"use server";

import { revalidatePath } from "next/cache";
import { libraryImages, type LibraryImage } from "@/lib/projects/media";
import {
  normalizeProjectInput,
  projectInputSchema,
  type Project,
  type ProjectInput,
} from "@/lib/projects/schema";
import { PROJECT_IMAGE_BUCKET, supabaseDashboard } from "@/lib/supabase/dashboard";

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string; issues?: Record<string, string> };

/** Create/update hand the saved row back, so the list can show it without a reload. */
export type SaveResult =
  | { ok: true; project: Project }
  | { ok: false; error: string; issues?: Record<string, string> };

function invalidate(slug?: string) {
  revalidatePath("/dashboard/projects");
  // The homepage and both project routes read `projects`, so keep them honest.
  revalidatePath("/");
  if (slug) {
    revalidatePath(`/projects/${slug}`);
    revalidatePath(`/ar/projects/${slug}`);
  }
}

function parse(input: ProjectInput) {
  const result = projectInputSchema.safeParse(input);
  if (result.success) return { data: normalizeProjectInput(result.data) };
  const issues: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !issues[key]) issues[key] = issue.message;
  }
  return { data: null, issues };
}

async function uniqueSlug(base: string, exceptId?: string): Promise<string> {
  const db = supabaseDashboard();
  let candidate = base;
  for (let n = 2; n < 50; n++) {
    const { data } = await db.from("projects").select("id").eq("slug", candidate).maybeSingle();
    if (!data || data.id === exceptId) return candidate;
    candidate = `${base}-${n}`;
  }
  return `${base}-${Date.now()}`;
}

export async function createProject(input: ProjectInput): Promise<SaveResult> {
  try {
    const { data, issues } = parse(input);
    if (!data) return { ok: false, error: "Check the highlighted fields", issues };

    const db = supabaseDashboard();
    const { count } = await db.from("projects").select("id", { count: "exact", head: true });
    const slug = await uniqueSlug(data.slug);
    const { data: row, error } = await db
      .from("projects")
      .insert({ ...data, slug, sort_order: data.sort_order || (count ?? 0) })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    invalidate(slug);
    return { ok: true, project: row as Project };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save the project" };
  }
}

export async function updateProject(id: string, input: ProjectInput): Promise<SaveResult> {
  try {
    const { data, issues } = parse(input);
    if (!data) return { ok: false, error: "Check the highlighted fields", issues };
    const db = supabaseDashboard();
    const { data: existing } = await db.from("projects").select("slug").eq("id", id).maybeSingle();
    if (existing && existing.slug !== data.slug) data.slug = await uniqueSlug(data.slug, id);

    const { data: row, error } = await db.from("projects").update(data).eq("id", id).select("*").single();
    if (error) throw new Error(error.message);
    if (existing?.slug && existing.slug !== data.slug) invalidate(existing.slug);
    invalidate(data.slug);
    return { ok: true, project: row as Project };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save the project" };
  }
}

export async function deleteProject(id: string): Promise<ActionResult> {
  try {
    const db = supabaseDashboard();
    const { data: existing } = await db.from("projects").select("slug").eq("id", id).maybeSingle();
    const { error } = await db.from("projects").delete().eq("id", id);
    if (error) throw new Error(error.message);
    invalidate(existing?.slug);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not delete the project" };
  }
}

/** Persist a new display order (ids in order → sort_order 0..n-1) after a drag. */
export async function reorderProjects(ids: string[]): Promise<ActionResult> {
  try {
    const db = supabaseDashboard();
    const updates = ids.map((id, i) => db.from("projects").update({ sort_order: i }).eq("id", id));
    for (const u of updates) {
      const { error } = await u;
      if (error) throw new Error(error.message);
    }
    invalidate();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not reorder projects" };
  }
}

export async function setProjectFlags(id: string, flags: { published?: boolean; featured?: boolean }): Promise<ActionResult> {
  try {
    const { error } = await supabaseDashboard().from("projects").update(flags).eq("id", id);
    if (error) throw new Error(error.message);
    invalidate();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not update the project" };
  }
}

/** Only real row ids reach a bulk query, deduplicated and capped. */
function cleanIds(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  const valid = ids.filter((id): id is string => typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id));
  return [...new Set(valid)].slice(0, 200);
}

/** Publish or unpublish several projects in one go. */
export async function bulkSetPublished(ids: string[], published: boolean): Promise<ActionResult> {
  try {
    const clean = cleanIds(ids);
    if (clean.length === 0) return { ok: false, error: "Nothing selected." };
    const { error } = await supabaseDashboard().from("projects").update({ published }).in("id", clean);
    if (error) throw new Error(error.message);
    invalidate();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not update the projects" };
  }
}

/** Delete several projects in one go (the caller has already asked once). */
export async function bulkDeleteProjects(ids: string[]): Promise<ActionResult> {
  try {
    const clean = cleanIds(ids);
    if (clean.length === 0) return { ok: false, error: "Nothing selected." };
    const { error } = await supabaseDashboard().from("projects").delete().in("id", clean);
    if (error) throw new Error(error.message);
    invalidate();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not delete the projects" };
  }
}

/** Copy a project into a new unpublished draft, with a unique slug and a "(copy)" title. */
export async function duplicateProject(id: string): Promise<SaveResult> {
  try {
    const db = supabaseDashboard();
    const { data: source, error } = await db.from("projects").select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!source) return { ok: false, error: "That project is gone." };

    const copy: Record<string, unknown> = { ...(source as Record<string, unknown>) };
    delete copy.id;
    delete copy.created_at;
    delete copy.updated_at;

    const { count } = await db.from("projects").select("id", { count: "exact", head: true });
    const { data: row, error: insertError } = await db
      .from("projects")
      .insert({
        ...copy,
        slug: await uniqueSlug(`${String(copy.slug)}-copy`),
        title: `${String(copy.title)} (copy)`,
        published: false,
        featured: false,
        sort_order: count ?? 0,
      })
      .select("*")
      .single();
    if (insertError) throw new Error(insertError.message);
    invalidate();
    return { ok: true, project: row as Project };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not duplicate the project" };
  }
}

/**
 * Upload one already-compressed image (the client shrinks it first) to the public
 * bucket and return its URL. Files arrive via FormData; the 1MB server-action cap
 * is why compression happens on the client.
 */
export type UploadResult = { ok: true; url: string } | { ok: false; error: string };

export async function uploadProjectImage(formData: FormData): Promise<UploadResult> {
  try {
    const file = formData.get("file");
    if (!(file instanceof File)) return { ok: false, error: "No file received" };
    if (!file.type.startsWith("image/")) return { ok: false, error: "That file is not an image" };
    if (file.size > 900_000) return { ok: false, error: "Image is still too large after compression" };

    const ext = file.type === "image/webp" ? "webp" : "jpg";
    const path = `${crypto.randomUUID()}.${ext}`;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const { error } = await supabaseDashboard().storage
      .from(PROJECT_IMAGE_BUCKET)
      .upload(path, bytes, { contentType: file.type, upsert: false });
    if (error) throw new Error(error.message);

    const { data } = supabaseDashboard().storage.from(PROJECT_IMAGE_BUCKET).getPublicUrl(path);
    return { ok: true, url: data.publicUrl };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Upload failed" };
  }
}

export type LibraryResult = { ok: true; images: LibraryImage[] } | { ok: false; error: string };

/** Every image already in the project-images bucket, newest first, ready to reuse. */
export async function listProjectImages(): Promise<LibraryResult> {
  try {
    const storage = supabaseDashboard().storage.from(PROJECT_IMAGE_BUCKET);
    const { data, error } = await storage.list("", {
      limit: 200,
      sortBy: { column: "created_at", order: "desc" },
    });
    if (error) throw new Error(error.message);
    return { ok: true, images: libraryImages(data ?? [], (name) => storage.getPublicUrl(name).data.publicUrl) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not list the images" };
  }
}
