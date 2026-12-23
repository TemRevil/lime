import "server-only";
import { supabaseDashboard } from "@/lib/supabase/dashboard";
import type { Tag } from "./schema";

const COLUMNS = "id, name, color, sort_order, created_at, updated_at";

/** Every tag for the dashboard, in display order. */
export async function getAllTags(): Promise<Tag[]> {
  const { data, error } = await supabaseDashboard()
    .from("tags")
    .select(COLUMNS)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as Tag[];
}
