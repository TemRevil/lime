import { z } from "zod";

/** A row of the `tags` table (see supabase/migrations/20261223120000_tags.sql). */
export type Tag = {
  id: string;
  name: string;
  color: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

/** Colors offered in the form; the first is the site accent. Any valid hex is allowed. */
export const TAG_COLORS = [
  "#cdff41",
  "#0c0a09",
  "#61dafb",
  "#3178c6",
  "#3ecf8e",
  "#f5a524",
  "#a855f7",
  "#ef4444",
  "#14b8a6",
] as const;

export const TAG_NAME_MAX = 40;

/** Six-digit hex, the one color format the database accepts. */
export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export const tagInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Give the tag a name")
    .max(TAG_NAME_MAX, `Keep the name under ${TAG_NAME_MAX} characters`),
  color: z.string().trim().regex(HEX_COLOR, "Use a hex color like #cdff41"),
});

export type TagInput = z.infer<typeof tagInputSchema>;

export const emptyTagInput: TagInput = { name: "", color: TAG_COLORS[0] };

/** Trim the name and settle the color on lowercase hex before it reaches the database. */
export function normalizeTagInput(input: TagInput): TagInput {
  return { name: input.name.trim(), color: input.color.trim().toLowerCase() };
}

export function tagToInput(tag: Tag): TagInput {
  return { name: tag.name, color: tag.color };
}
