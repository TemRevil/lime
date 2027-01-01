"use server";

import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getMember } from "@/lib/auth/session";
import { checkDraft, draftSchema, fullUrl, isWebLink, rowOf, type ProjectDraft } from "@/lib/dashboard/projectForm";
import type { Saved } from "@/lib/dashboard/types";
import { slugify } from "@/lib/projects/schema";
import { supabaseDashboard } from "@/lib/supabase/dashboard";

// Every action verifies the `.env.local` session before writing with the server-only dashboard client.

const SIGNED_OUT = "You are signed out. Sign in again, then retry.";
const FAILED = "Could not save. Try again in a moment.";
const BUCKET = "project-images";
const TAKEN = "23505"; // Postgres: a value that must be unique already exists

async function asMember<T extends { ok: boolean }>(
  work: (db: SupabaseClient) => Promise<T | { ok: false; error: string }>,
): Promise<T | { ok: false; error: string }> {
  try {
    if (!(await getMember())) return { ok: false, error: SIGNED_OUT };
    return await work(supabaseDashboard());
  } catch (e) {
    console.error("Dashboard action failed", e);
    return { ok: false, error: FAILED };
  }
}

function refresh(slug?: string) {
  revalidatePath("/dashboard", "layout");
  revalidatePath("/");
  if (slug) for (const base of ["", "/ar"]) revalidatePath(`${base}/projects/${slug}`);
}

export async function saveProject(id: string | null, input: ProjectDraft): Promise<Saved> {
  return asMember(async (db) => {
    const draft = draftSchema.safeParse(input);
    if (!draft.success) return { ok: false, error: FAILED };
    const [issue] = Object.values(checkDraft(draft.data));
    if (issue) return { ok: false, error: issue };

    const row = rowOf(draft.data);
    // The address is set once, from the first name: links to the project keep working after a rename.
    const base = slugify(row.title) || "project";
    for (let n = 1; n <= 20; n++) {
      const slug = n === 1 ? base : `${base}-${n}`;
      const { data, error } = await db.rpc("save_project", { p_id: id, p_data: { ...row, slug }, p_contributors: draft.data.contributors });
      if (!error) {
        refresh((data as { slug: string }).slug);
        return { ok: true };
      }
      if (error.code === "P0002") return { ok: false, error: "This project was removed by someone else." };
      if (error.code !== TAKEN || id) throw new Error(error.message);
    }
    return { ok: false, error: "Too many projects have this name. Pick another." };
  });
}

/** A refused delete is not an error, only zero rows: ask for the row back to know. */
async function remove(table: "projects" | "contributors" | "tags", id: string): Promise<Saved> {
  return asMember(async (db) => {
    const { data, error } = await db.from(table).delete().eq("id", id).select("id");
    if (error) throw new Error(error.message);
    refresh();
    return data.length > 0 ? { ok: true } : { ok: false, error: "It was already removed." };
  });
}

export async function removeProject(id: string): Promise<Saved> {
  return remove("projects", id);
}

/** From the project's own page, which goes with it: back to the list in the same answer. */
export async function removeProjectAndLeave(id: string): Promise<Saved> {
  const result = await remove("projects", id);
  if (result.ok) redirect("/dashboard/projects");
  return result;
}

export type ItemKind = "contributor" | "tech";
export type ItemInput = { name: string; image: string | null; url: string };

/** Adds or changes a contributor or a technology: a name, a picture, and for a person a link. */
export async function saveItem(kind: ItemKind, id: string | null, input: ItemInput): Promise<Saved> {
  return asMember(async (db) => {
    const name = String(input.name ?? "").trim();
    const longest = kind === "tech" ? 40 : 80;
    if (!name) return { ok: false, error: "Give it a name." };
    if (name.length > longest) return { ok: false, error: `Keep the name under ${longest} characters.` };
    if (input.image && !isWebLink(input.image)) return { ok: false, error: FAILED };
    if (!isWebLink(input.url)) return { ok: false, error: "This does not look like a web link." };

    const [table, row] =
      kind === "tech"
        ? (["tags", { name, icon_url: input.image }] as const)
        : (["contributors", { name, avatar_url: input.image, url: fullUrl(input.url) || null }] as const);
    const { data, error } = id
      ? await db.from(table).update(row).eq("id", id).select("id")
      : await db.from(table).insert(row).select("id");
    if (error?.code === TAKEN) return { ok: false, error: `${name} is already on the list.` };
    if (error) throw new Error(error.message);
    if (data.length === 0) return { ok: false, error: "It was removed by someone else." };
    refresh();
    return { ok: true };
  });
}

export async function removeItem(kind: ItemKind, id: string): Promise<Saved> {
  return remove(kind === "tech" ? "tags" : "contributors", id);
}

const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
  "image/svg+xml": "svg",
};

/**
 * Permission to upload one picture. The browser then sends the file straight to storage, so its size is not held to a
 * server action's limit, and the session itself never leaves its cookie.
 */
export async function uploadTicket(
  folder: "projects" | "contributors" | "tech",
  type: string,
): Promise<{ ok: true; uploadUrl: string; url: string } | { ok: false; error: string }> {
  return asMember(async (db) => {
    const extension = EXTENSIONS[type];
    if (!extension || !["projects", "contributors", "tech"].includes(folder)) return { ok: false, error: "This kind of file is not an image we can use." };
    const path = `${folder}/${randomUUID()}.${extension}`;
    const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(path);
    if (error) throw new Error(error.message);
    return { ok: true, uploadUrl: data.signedUrl, url: db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl };
  });
}
