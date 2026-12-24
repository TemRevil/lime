import { z } from "zod";

export const PROJECT_CATEGORIES = ["web", "mobile", "open-source", "tool"] as const;
export const PROJECT_STATUSES = ["live", "wip", "mvp"] as const;
export const MAX_GALLERY_IMAGES = 12;
export const MAX_MOBILE_SCREENS = 6;

export type ProjectCategory = (typeof PROJECT_CATEGORIES)[number];
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

/** One phone screenshot and the line that explains it, for the project page's phone strip. */
export type MobileScreen = { url: string; caption: string };

/** One desktop screenshot on the project page, with the line that explains it. */
export type GalleryImage = { url: string; caption: string };

/** A row of the `projects` table (see supabase/migrations/20261219000000_projects.sql). */
export type Project = {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  cover_url: string | null;
  gallery: GalleryImage[];
  problem_image: string | null;
  solution_image: string | null;
  mobile_screens: MobileScreen[];
  category: ProjectCategory;
  tech: string[];
  status: ProjectStatus;
  live_url: string | null;
  repo_url: string | null;
  role: string;
  year: string;
  problem: string;
  solution: string;
  features: string[];
  result: string;
  learnings: string;
  featured: boolean;
  published: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

/** Slugs are lowercase words joined by single hyphens; shared with the progress checklist. */
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const optionalUrl = z
  .string()
  .trim()
  .refine((v) => v === "" || /^https?:\/\/\S+$/.test(v), "Enter a URL starting with https://");

const stringList = z.array(z.string().trim().max(80)).max(40);

const mobileScreen = z.object({
  url: z.string().trim().url("Upload an image first"),
  caption: z.string().trim().max(160),
});

/** A gallery screenshot: the image plus its caption line (caption may be empty). */
const galleryImage = z.object({
  url: z.string().trim().url("Upload an image first"),
  caption: z.string().trim().max(160),
});

export const projectInputSchema = z
  .object({
    title: z.string().trim().min(2, "Give the project a title").max(120),
    slug: z
      .string()
      .trim()
      .min(2, "Slug is too short")
      .max(100)
      .regex(SLUG_PATTERN, "Lowercase letters, numbers and single hyphens only"),
    tagline: z.string().trim().min(1, "Add a one-line tagline").max(180),
    description: z.string().max(20000),
    cover_url: z.string().trim().max(2048),
    gallery: z.array(galleryImage).max(MAX_GALLERY_IMAGES),
    problem_image: optionalUrl,
    solution_image: optionalUrl,
    mobile_screens: z.array(mobileScreen).max(MAX_MOBILE_SCREENS),
    category: z.enum(PROJECT_CATEGORIES),
    tech: stringList.min(1, "Add at least one technology"),
    status: z.enum(PROJECT_STATUSES),
    live_url: optionalUrl,
    repo_url: optionalUrl,
    role: z.string().trim().max(120),
    year: z
      .string()
      .trim()
      .refine((v) => v === "" || /^\d{4}$/.test(v), "Use a 4-digit year, e.g. 2026"),
    problem: z.string().max(5000),
    solution: z.string().max(5000),
    features: stringList.max(20),
    result: z.string().max(5000),
    learnings: z.string().max(5000),
    featured: z.boolean(),
    published: z.boolean(),
    sort_order: z.number().int().min(0).max(100000),
  })
  .superRefine((value, ctx) => {
    // Drafts stay saveable in seconds; publishing requires a cover image.
    if (value.published && !value.cover_url) {
      ctx.addIssue({
        code: "custom",
        path: ["cover_url"],
        message: "A cover image is required to publish",
      });
    }
  });

export type ProjectInput = z.infer<typeof projectInputSchema>;

export const emptyProjectInput: ProjectInput = {
  title: "",
  slug: "",
  tagline: "",
  description: "",
  cover_url: "",
  gallery: [],
  problem_image: "",
  solution_image: "",
  mobile_screens: [],
  category: "web",
  tech: [],
  status: "mvp",
  live_url: "",
  repo_url: "",
  role: "",
  year: "",
  problem: "",
  solution: "",
  features: [],
  result: "",
  learnings: "",
  featured: false,
  published: false,
  sort_order: 0,
};

export function slugify(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

const dedupe = (items: string[]) => [...new Set(items.map((i) => i.trim()).filter(Boolean))];
const blankToNull = (v: string) => (v.trim() ? v.trim() : null);

/** Trim/dedupe whatever the form sent and map empty optionals to DB nulls. */
export function normalizeProjectInput(input: ProjectInput) {
  return {
    ...input,
    title: input.title.trim(),
    tagline: input.tagline.trim(),
    gallery: input.gallery
      .filter((image) => image.url.trim())
      .map((image) => ({ url: image.url.trim(), caption: image.caption.trim() })),
    problem_image: blankToNull(input.problem_image),
    solution_image: blankToNull(input.solution_image),
    mobile_screens: input.mobile_screens
      .filter((screen) => screen.url.trim())
      .map((screen) => ({ url: screen.url.trim(), caption: screen.caption.trim() })),
    tech: dedupe(input.tech),
    features: dedupe(input.features),
    live_url: blankToNull(input.live_url),
    repo_url: blankToNull(input.repo_url),
    cover_url: blankToNull(input.cover_url),
  };
}

/**
 * Gallery rows written before captions existed are plain URL strings; read
 * those as caption-less images so an un-migrated row still renders.
 */
export function normalizeGallery(gallery: readonly unknown[]): GalleryImage[] {
  const images: GalleryImage[] = [];
  for (const item of gallery ?? []) {
    if (typeof item === "string") {
      if (item.trim()) images.push({ url: item.trim(), caption: "" });
    } else if (item && typeof item === "object") {
      const { url, caption } = item as Partial<GalleryImage>;
      if (typeof url === "string" && url.trim()) {
        images.push({ url: url.trim(), caption: typeof caption === "string" ? caption.trim() : "" });
      }
    }
  }
  return images;
}

export function projectToInput(project: Project): ProjectInput {
  return {
    title: project.title,
    slug: project.slug,
    tagline: project.tagline,
    description: project.description,
    cover_url: project.cover_url ?? "",
    gallery: normalizeGallery(project.gallery),
    problem_image: project.problem_image ?? "",
    solution_image: project.solution_image ?? "",
    mobile_screens: project.mobile_screens,
    category: project.category,
    tech: project.tech,
    status: project.status,
    live_url: project.live_url ?? "",
    repo_url: project.repo_url ?? "",
    role: project.role,
    year: project.year,
    problem: project.problem,
    solution: project.solution,
    features: project.features,
    result: project.result,
    learnings: project.learnings,
    featured: project.featured,
    published: project.published,
    sort_order: project.sort_order,
  };
}
