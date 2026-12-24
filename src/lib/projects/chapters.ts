import type { UiStrings } from "@/lib/i18n";

/**
 * The project page's chapters: which exist for a project, and what each is
 * called. One source of truth, because the page builds them and the
 * dashboard's preview lists them - two copies had already drifted apart.
 *
 * Exactly six, in the reference case-study order: overview, problem,
 * solution, mobile, stack, screens. The result line is not a chapter of its
 * own - it closes the solution - and learnings are kept in the database but
 * no longer shown on the page.
 */
export const CHAPTER_KEYS = ["overview", "problem", "solution", "mobile", "stack", "screens"] as const;

export type ChapterKey = (typeof CHAPTER_KEYS)[number];

/** The pieces of a project that decide whether a chapter appears. */
export type ChapterFacts = {
  description: string;
  problem: string;
  solution: string;
  features: readonly unknown[];
  /** Closes the solution chapter, so a result alone can still open it. */
  result: string;
  tech: readonly unknown[];
  mobileScreens: readonly unknown[];
  gallery: readonly unknown[];
};

/** Whether the page renders this chapter for these facts. */
export function hasChapter(key: ChapterKey, facts: ChapterFacts): boolean {
  switch (key) {
    case "overview":
      return facts.description.trim() !== "";
    case "problem":
      return facts.problem.trim() !== "";
    case "solution":
      return (
        facts.solution.trim() !== "" || facts.features.length > 0 || facts.result.trim() !== ""
      );
    case "stack":
      return facts.tech.length > 0;
    case "mobile":
      return facts.mobileScreens.length > 0;
    case "screens":
      return facts.gallery.length > 0;
  }
}

/** The chapter's name in one locale. */
export function chapterLabel(details: UiStrings["projects"]["details"], key: ChapterKey): string {
  switch (key) {
    case "overview":
      return details.overview;
    case "problem":
      return details.problem;
    case "solution":
      return details.solution;
    case "stack":
      return details.stack;
    case "mobile":
      return details.mobile;
    case "screens":
      return details.gallery;
  }
}
