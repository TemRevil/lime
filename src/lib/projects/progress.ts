import { SLUG_PATTERN, type ProjectInput } from "./schema";

/** The fields the required-fields checklist reads. */
export type ProgressInput = Pick<ProjectInput, "title" | "slug" | "tagline" | "tech" | "cover_url">;

export type RequirementKey = "title" | "slug" | "tagline" | "tech" | "cover";

export type Requirement = {
  key: RequirementKey;
  label: string;
  hint: string;
  /** Only needed before publishing; a draft can be saved without it. */
  publishOnly: boolean;
  done: boolean;
};

export type ProjectProgress = {
  requirements: Requirement[];
  done: number;
  total: number;
  /** 0-100, rounded, for the bar's width and aria-valuenow. */
  percent: number;
  /** Every requirement a draft needs is done. */
  draftReady: boolean;
  /** Every requirement, cover included, is done. */
  publishReady: boolean;
};

/**
 * What is done and what is still missing on the project form.
 *
 * Pure and shared by the meter, the checklist and the tests, so the bar can never
 * disagree with the list: both read the same `requirements`.
 */
export function projectProgress(input: ProgressInput): ProjectProgress {
  const requirements: Requirement[] = [
    {
      key: "title",
      label: "Title",
      hint: "Give the project a name",
      publishOnly: false,
      done: input.title.trim().length >= 2,
    },
    {
      key: "slug",
      label: "Slug",
      hint: "Filled in from the title",
      publishOnly: false,
      done: input.slug.trim().length >= 2 && SLUG_PATTERN.test(input.slug.trim()),
    },
    {
      key: "tagline",
      label: "Tagline",
      hint: "One line that sums it up",
      publishOnly: false,
      done: input.tagline.trim().length >= 1,
    },
    {
      key: "tech",
      label: "Tech",
      hint: "Add at least one technology",
      publishOnly: false,
      done: input.tech.length >= 1,
    },
    {
      key: "cover",
      label: "Cover image",
      hint: "Needed before publishing",
      publishOnly: true,
      done: input.cover_url.trim().length > 0,
    },
  ];

  const done = requirements.filter((requirement) => requirement.done).length;
  const total = requirements.length;
  return {
    requirements,
    done,
    total,
    percent: Math.round((done / total) * 100),
    draftReady: requirements.filter((r) => !r.publishOnly).every((r) => r.done),
    publishReady: done === total,
  };
}
