"use server";

import { revalidatePath } from "next/cache";
import { normalizeTagInput, tagInputSchema, type Tag, type TagInput } from "@/lib/tags/schema";
import { supabaseDashboard } from "@/lib/supabase/dashboard";

export type TagActionResult = { ok: true } | { ok: false; error: string };
export type TagSaveResult =
  | { ok: true; tag: Tag }
  | { ok: false; error: string; issues?: Record<string, string> };

const MISSING_TABLE =
  "The tags table is missing. Apply supabase/migrations/20261223120000_tags.sql in Supabase, then try again.";

function invalidate() {
  revalidatePath("/dashboard/tags");
}

function parse(input: TagInput) {
  const result = tagInputSchema.safeParse(input);
  if (result.success) return { data: normalizeTagInput(result.data) };
  const issues: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !issues[key]) issues[key] = issue.message;
  }
  return { data: null, issues };
}

/** A tag name is unique whatever its case; say so in the form instead of the raw Postgres error. */
function duplicate(): TagSaveResult {
  return { ok: false, error: "That name is already used by another tag.", issues: { name: "Already in use" } };
}

export async function createTag(input: TagInput): Promise<TagSaveResult> {
  try {
    const { data, issues } = parse(input);
    if (!data) return { ok: false, error: "Check the highlighted fields", issues };

    const db = supabaseDashboard();
    const { count } = await db.from("tags").select("id", { count: "exact", head: true });
    const { data: row, error } = await db
      .from("tags")
      .insert({ ...data, sort_order: count ?? 0 })
      .select("*")
      .single();
    if (error) {
      if (error.code === "23505") return duplicate();
      if (error.code === "42P01") return { ok: false, error: MISSING_TABLE };
      throw new Error(error.message);
    }
    invalidate();
    return { ok: true, tag: row as Tag };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save the tag" };
  }
}

export async function updateTag(id: string, input: TagInput): Promise<TagSaveResult> {
  try {
    const { data, issues } = parse(input);
    if (!data) return { ok: false, error: "Check the highlighted fields", issues };

    const { data: row, error } = await supabaseDashboard()
      .from("tags")
      .update(data)
      .eq("id", id)
      .select("*")
      .single();
    if (error) {
      if (error.code === "23505") return duplicate();
      if (error.code === "42P01") return { ok: false, error: MISSING_TABLE };
      throw new Error(error.message);
    }
    invalidate();
    return { ok: true, tag: row as Tag };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save the tag" };
  }
}

export async function deleteTag(id: string): Promise<TagActionResult> {
  try {
    const { error } = await supabaseDashboard().from("tags").delete().eq("id", id);
    if (error) {
      if (error.code === "42P01") return { ok: false, error: MISSING_TABLE };
      throw new Error(error.message);
    }
    invalidate();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not delete the tag" };
  }
}
