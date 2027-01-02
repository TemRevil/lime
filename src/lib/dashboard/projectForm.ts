import { z } from "zod";
import { MAX_GALLERY_IMAGES, normalizeGallery, PROJECT_CATEGORIES, type GalleryImage, type ProjectCategory } from "@/lib/projects/schema";
import type { DashboardProject } from "./types";

/** What the add and edit window holds while it is open. The first image is the cover. */
export type ProjectDraft = {
  title: string;
  category: ProjectCategory;
  images: GalleryImage[];
  /** Contributor ids, in the order they were picked. */
  contributors: string[];
  /** The case study's three parts, in reading order: overview, challenge, solution. */
  description: string;
  problem: string;
  solution: string;
  repo_url: string;
  live_url: string;
  download_url: string;
  tech: string[];
  /** The subset of `tech` shown to clients on the project page; the rest stays in the stack only. */
  priorityTech: string[];
  published: boolean;
};

export type StepId = "name" | "images" | "contributors" | "description" | "links" | "tech";
export type Issues = Partial<Record<"title" | "images" | "description" | "problem" | "solution" | "repo_url" | "live_url" | "download_url", string>>;

export const STEP_IDS: readonly StepId[] = ["name", "images", "contributors", "description", "links", "tech"];
export const MAX_IMAGES = MAX_GALLERY_IMAGES + 1;

export const KINDS: readonly { value: ProjectCategory; label: string }[] = [
  { value: "web", label: "Website" },
  { value: "mobile", label: "Mobile app" },
  { value: "tool", label: "Desktop app or tool" },
  { value: "open-source", label: "Open source" },
];

const STEP_OF: Record<keyof Issues, StepId> = {
  title: "name",
  images: "images",
  description: "description",
  problem: "description",
  solution: "description",
  repo_url: "links",
  live_url: "links",
  download_url: "links",
};

/**
 * Picking the stack keeps the two lists in step: a tech just picked joins the
 * prioritized subset shown on the page, one unpicked leaves both lists, and
 * the marks on the rest stay as they were. Names match ignoring case.
 */
export function pickTech(current: string[], priority: string[], picked: string[]): { tech: string[]; priorityTech: string[] } {
  const known = new Set(current.map((name) => name.toLowerCase()));
  const marked = new Set(priority.map((name) => name.toLowerCase()));
  const key = (name: string) => name.toLowerCase();
  return {
    tech: picked,
    priorityTech: picked.filter((name) => marked.has(key(name)) || !known.has(key(name))),
  };
}

/** Only an app has something to download. */
export const hasDownload = (category: ProjectCategory) => category === "mobile" || category === "tool";

/** A link as typed, completed: "github.com/a/b" is what people write. */
export function fullUrl(typed: string): string {
  const url = typed.trim();
  return !url || /^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url}`;
}

/** Blank is fine; otherwise a web address with a real host. */
export function isWebLink(typed: string): boolean {
  const url = fullUrl(typed);
  if (!url) return true;
  if (/\s/.test(url) || !URL.canParse(url)) return false;
  const { protocol, hostname } = new URL(url);
  return (protocol === "https:" || protocol === "http:") && hostname.includes(".");
}

/** The shape alone, for the server: what arrives there may not have come from our form. */
export const draftSchema = z.object({
  title: z.string().max(400),
  category: z.enum(PROJECT_CATEGORIES),
  images: z
    .array(z.object({ url: z.url({ protocol: /^https?$/ }), caption: z.string().max(160), captionAr: z.string().max(160).optional() }))
    .max(MAX_IMAGES),
  contributors: z.array(z.uuid()).max(50),
  description: z.string().max(40000),
  problem: z.string().max(40000),
  solution: z.string().max(40000),
  repo_url: z.string().max(2048),
  live_url: z.string().max(2048),
  download_url: z.string().max(2048),
  tech: z.array(z.string().trim().min(1).max(80)).max(40),
  priorityTech: z.array(z.string().trim().min(1).max(80)).max(40),
  published: z.boolean(),
});

/** What has to be fixed before it can be saved, in words that say how. */
export function checkDraft(draft: ProjectDraft): Issues {
  const issues: Issues = {};
  const title = draft.title.trim();
  if (title.length < 2) issues.title = "Give the project a name.";
  else if (title.length > 120) issues.title = "Keep the name under 120 characters.";
  if (draft.published && draft.images.length === 0) issues.images = "Add a cover image before it goes on the site.";
  if (draft.description.length > 20000) issues.description = "Keep the overview under 20,000 characters.";
  if (draft.problem.length > 20000) issues.problem = "Keep the challenge under 20,000 characters.";
  if (draft.solution.length > 20000) issues.solution = "Keep the solution under 20,000 characters.";
  const link = "This does not look like a web link.";
  if (!isWebLink(draft.repo_url)) issues.repo_url = link;
  if (!isWebLink(draft.live_url)) issues.live_url = link;
  if (hasDownload(draft.category) && !isWebLink(draft.download_url)) issues.download_url = link;
  return issues;
}

export function firstStepWith(issues: Issues): StepId | null {
  const steps = new Set((Object.keys(issues) as (keyof Issues)[]).map((field) => STEP_OF[field]));
  return STEP_IDS.find((id) => steps.has(id)) ?? null;
}

/** The columns a draft is saved as. */
export function rowOf(draft: ProjectDraft) {
  const [cover, ...gallery] = draft.images;
  return {
    title: draft.title.trim(),
    category: draft.category,
    description: draft.description.trim(),
    problem: draft.problem.trim(),
    solution: draft.solution.trim(),
    cover_url: cover?.url ?? null,
    gallery: normalizeGallery(gallery),
    live_url: fullUrl(draft.live_url) || null,
    repo_url: fullUrl(draft.repo_url) || null,
    download_url: (hasDownload(draft.category) && fullUrl(draft.download_url)) || null,
    tech: draft.tech,
    // In stack order, in the stack's own spelling: a priority with no stack entry behind it shows nowhere.
    priority_tech: draft.tech.filter((name) => draft.priorityTech.some((p) => p.toLowerCase() === name.toLowerCase())),
    published: draft.published,
  };
}

export function draftOf(project: DashboardProject | null): ProjectDraft {
  return {
    title: project?.title ?? "",
    category: project?.category ?? "web",
    images: [
      ...(project?.cover_url ? [{ url: project.cover_url, caption: "", captionAr: "" }] : []),
      ...normalizeGallery(project?.gallery ?? []),
    ],
    contributors: project?.contributors.map((c) => c.id) ?? [],
    description: project?.description ?? "",
    problem: project?.problem ?? "",
    solution: project?.solution ?? "",
    repo_url: project?.repo_url ?? "",
    live_url: project?.live_url ?? "",
    download_url: project?.download_url ?? "",
    tech: project?.tech ?? [],
    // No prioritization saved yet (null) means the whole stack shows today, so open with every tech marked; an explicit [] stays empty.
    priorityTech: (project?.priority_tech ?? project?.tech ?? []).filter((name) =>
      (project?.tech ?? []).some((t) => t.toLowerCase() === name.toLowerCase()),
    ),
    published: project?.published ?? false,
  };
}
