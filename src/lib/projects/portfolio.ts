import type { Project as ContentProject } from "@/lib/content";
import {
  normalizeGallery,
  normalizeMobileScreens,
  type GalleryImage,
  type MobileScreen,
  type Project as ProjectRow,
  type ProjectCategory,
  type ProjectStatus,
} from "./schema";
import type { Locale } from "@/lib/i18n";

/** The summary columns the Projects section renders (see lib/projects/public.ts). */
export type ProjectSummaryRecord = Pick<
  ProjectRow,
  "id" | "slug" | "title" | "tagline" | "cover_url" | "category" | "tech" | "status" | "year" | "sort_order" | "created_at"
>;

/** The fields added after the hero/Arabic rebuild; older rows (and test fixtures) may lack them. */
export type ProjectExtraRow = Partial<
  Pick<
    ProjectRow,
    | "summary"
    | "hero_phone_image"
    | "title_ar"
    | "tagline_ar"
    | "summary_ar"
    | "description_ar"
    | "problem_ar"
    | "solution_ar"
    | "features_ar"
    | "result_ar"
    | "priority_tech"
  >
>;

/** A published project in full: its summary plus everything its page renders. */
export type ProjectRecord = ProjectSummaryRecord &
  Pick<
    ProjectRow,
    | "description"
    | "gallery"
    | "problem_image"
    | "solution_image"
    | "mobile_screens"
    | "live_url"
    | "repo_url"
    | "role"
    | "problem"
    | "solution"
    | "features"
    | "result"
    | "learnings"
  > &
  ProjectExtraRow;

/** What the Projects section shows for one project: enough to sell it, nothing more. */
export type ProjectSummary = {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  year: string;
  tech: string[];
  coverUrl: string | null;
  /** Null on the hand-written Arabic cards, which carry no category or status. */
  category: ProjectCategory | null;
  status: ProjectStatus | null;
};

/** The case study behind a project's page. */
export type ProjectDetails = {
  /** The hero standfirst (one or two sentences); empty hides it. */
  summary: string;
  /** One phone screenshot overlapping the cover; null leaves the cover alone. */
  heroPhoneImage: string | null;
  description: string;
  gallery: GalleryImage[];
  /** The screenshot inside the problem chapter; null leaves the chapter text-only. */
  problemImage: string | null;
  /** The screenshot inside the solution chapter; null leaves the chapter text-only. */
  solutionImage: string | null;
  mobileScreens: MobileScreen[];
  liveUrl: string | null;
  repoUrl: string | null;
  role: string;
  problem: string;
  solution: string;
  features: string[];
  result: string;
  learnings: string;
};

/** One project page: the summary shared with the section, and the details only the page reads. */
export type ProjectPageModel = ProjectSummary & { details: ProjectDetails };

/** The projects either side of one, in the dashboard's order (or the Arabic list's order). */
export type ProjectNeighbor = {
  slug: string;
  title: string;
  coverUrl: string | null;
  tagline?: string;
  category?: ProjectCategory | null;
  /** 1-based place in the list, for the next card's "03" in the reference. */
  position?: number;
};

const text = (value: string | null | undefined) => (value ?? "").trim();
const list = (value: string[] | null | undefined) => (value ?? []).map((item) => item.trim()).filter(Boolean);

/** The Arabic line when the locale is Arabic and one was written, else the English one. */
export function localizedText(english: string | null | undefined, arabic: string | null | undefined, locale: Locale): string {
  return locale === "ar" && text(arabic) ? text(arabic) : (english ?? "");
}

const localizedList = (
  english: string[] | null | undefined,
  arabic: string[] | null | undefined,
  locale: Locale,
): string[] => (locale === "ar" && list(arabic).length > 0 ? list(arabic) : list(english));

const localizedScreens = <T extends { url: string; caption: string; captionAr?: string }>(
  screens: T[],
  locale: Locale,
): T[] =>
  screens.map((screen) =>
    locale === "ar" && text(screen.captionAr) ? { ...screen, caption: text(screen.captionAr) } : screen,
  );

/** Map a published `projects` row to what a card needs. */
export function toProjectSummary(row: ProjectSummaryRecord & ProjectExtraRow, locale: Locale = "en"): ProjectSummary {
  return {
    id: row.id,
    slug: text(row.slug),
    title: localizedText(row.title, row.title_ar, locale),
    tagline: localizedText(row.tagline, row.tagline_ar, locale),
    year: text(row.year),
    tech: list(row.tech),
    coverUrl: text(row.cover_url) || null,
    category: row.category ?? null,
    status: row.status ?? null,
  };
}

/**
 * The tech a project's page shows: the prioritized subset when one is set, in
 * stack order. An unset list (null, or a row read before the column existed)
 * shows the whole stack; an empty one shows none.
 */
export function shownTech(row: Pick<ProjectRecord, "tech" | "priority_tech">): string[] {
  const tech = list(row.tech);
  if (row.priority_tech == null) return tech;
  const wanted = new Set(list(row.priority_tech).map((name) => name.toLowerCase()));
  return tech.filter((name) => wanted.has(name.toLowerCase()));
}

/** Map a published `projects` row to its full page, in the given locale (Arabic falls back to English). */
export function toProjectPage(row: ProjectRecord, locale: Locale = "en"): ProjectPageModel {
  return {
    ...toProjectSummary(row, locale),
    tech: shownTech(row),
    details: {
      summary: localizedText(row.summary, row.summary_ar, locale),
      heroPhoneImage: text(row.hero_phone_image) || null,
      description: localizedText(row.description, row.description_ar, locale),
      gallery: localizedScreens(normalizeGallery(row.gallery ?? []), locale),
      problemImage: text(row.problem_image) || null,
      solutionImage: text(row.solution_image) || null,
      mobileScreens: localizedScreens(normalizeMobileScreens(row.mobile_screens ?? []), locale).slice(0, 5),
      liveUrl: text(row.live_url) || null,
      repoUrl: text(row.repo_url) || null,
      role: text(row.role),
      problem: localizedText(row.problem, row.problem_ar, locale),
      solution: localizedText(row.solution, row.solution_ar, locale),
      features: localizedList(row.features, row.features_ar, locale),
      result: localizedText(row.result, row.result_ar, locale),
      learnings: row.learnings ?? "",
    },
  };
}

/** One published row as a neighbour link, localized like the page it leads to. */
export function toProjectNeighbor(row: ProjectRecord, position: number, locale: Locale = "en"): ProjectNeighbor {
  return {
    slug: text(row.slug),
    title: localizedText(row.title, row.title_ar, locale),
    coverUrl: text(row.cover_url) || null,
    tagline: localizedText(row.tagline, row.tagline_ar, locale),
    category: row.category ?? null,
    position,
  };
}

/**
 * A hand-written content project's slug. Arabic titles cannot be slugified into
 * Latin, so each project carries its slug next to its title; the place in the
 * list is a stable fallback, never a guess at the title.
 */
export function contentProjectSlug(project: ContentProject, index: number): string {
  return text(project.slug) || `project-${index + 1}`;
}

function contentSummary(project: ContentProject, index: number): ProjectSummary {
  return {
    id: `static-${index}`,
    slug: contentProjectSlug(project, index),
    title: project.title,
    tagline: project.summary,
    year: project.year,
    tech: project.tags,
    coverUrl: project.image ?? null,
    category: null,
    status: null,
  };
}

/** Map the hand-written Arabic copy (`lib/i18n.ts`) to the same card model. */
export function staticProjectCards(projects: ContentProject[]): ProjectSummary[] {
  return projects.map(contentSummary);
}

/** The Arabic project's page: same shape as the English one, filled only where copy exists. */
export function staticProjectPage(project: ContentProject, index: number): ProjectPageModel {
  const details = project.details ?? {};
  return {
    ...contentSummary(project, index),
    details: {
      summary: text(details.summary),
      heroPhoneImage: text(details.heroPhoneImage) || null,
      description: text(details.description),
      gallery: normalizeGallery(details.gallery ?? []),
      problemImage: text(details.problemImage) || null,
      solutionImage: text(details.solutionImage) || null,
      mobileScreens: normalizeMobileScreens(details.mobileScreens ?? []),
      liveUrl: text(details.liveUrl) || null,
      repoUrl: text(details.repoUrl) || null,
      role: text(details.role),
      problem: text(details.problem),
      solution: text(details.solution),
      features: list(details.features),
      result: text(details.result),
      learnings: text(details.learnings),
    },
  };
}
