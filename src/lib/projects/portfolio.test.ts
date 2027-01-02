import { describe, expect, it } from "vitest";
import { AR_CONTENT } from "@/lib/i18n";
import type { Project as ContentProject } from "@/lib/content";
import {
  contentProjectSlug,
  shownTech,
  staticProjectCards,
  staticProjectPage,
  toProjectPage,
  toProjectSummary,
  type ProjectRecord,
} from "./portfolio";

const row: ProjectRecord = {
  id: "3f0c6f4e-0000-4000-8000-000000000001",
  slug: "lime-portfolio",
  title: "Lime Portfolio",
  tagline: "A calm one-page portfolio.",
  summary: "A calm one-page portfolio, with very few moving parts.",
  hero_phone_image: "https://example.supabase.co/storage/v1/object/public/project-images/hero-phone.webp",
  cover_url: "https://example.supabase.co/storage/v1/object/public/project-images/cover.webp",
  category: "web",
  tech: ["Next.js", " Supabase ", ""],
  status: "live",
  year: "2026",
  sort_order: 0,
  created_at: "2026-01-01T00:00:00Z",
  description: "## What it is\n\nA **calm** portfolio.",
  gallery: [
    { url: "https://example.supabase.co/storage/v1/object/public/project-images/a.webp", caption: "First", captionAr: "" },
    { url: " ", caption: "" },
  ],
  problem_image: "https://example.supabase.co/storage/v1/object/public/project-images/problem.webp",
  solution_image: null,
  mobile_screens: [
    {
      url: "https://example.supabase.co/storage/v1/object/public/project-images/phone.webp",
      caption: "The school summary",
      captionAr: "",
    },
  ],
  live_url: "https://example.com",
  repo_url: "https://github.com/example/lime",
  role: "Designer & developer",
  problem: "Too many templates.",
  solution: "One calm page.",
  features: ["Water transitions", "Dashboard"],
  result: "One page that feels like the owner.",
  learnings: "Ship small.",
};

describe("toProjectSummary", () => {
  it("maps a published row to what a card shows, trimming the lists", () => {
    expect(toProjectSummary(row)).toEqual({
      id: row.id,
      slug: "lime-portfolio",
      title: "Lime Portfolio",
      tagline: "A calm one-page portfolio.",
      year: "2026",
      tech: ["Next.js", "Supabase"],
      coverUrl: row.cover_url,
      category: "web",
      status: "live",
    });
  });

  it("keeps a blank cover absent", () => {
    expect(toProjectSummary({ ...row, cover_url: "  " }).coverUrl).toBeNull();
  });
});

describe("toProjectPage", () => {
  it("carries the summary and the case study, with empty fields as nulls or empty lists", () => {
    expect(toProjectPage(row)).toEqual({
      ...toProjectSummary(row),
      details: {
        summary: row.summary,
        heroPhoneImage: row.hero_phone_image,
        description: row.description,
        gallery: [row.gallery[0]],
        problemImage: row.problem_image,
        solutionImage: null,
        mobileScreens: row.mobile_screens,
        liveUrl: "https://example.com",
        repoUrl: "https://github.com/example/lime",
        role: "Designer & developer",
        problem: "Too many templates.",
        solution: "One calm page.",
        features: ["Water transitions", "Dashboard"],
        result: "One page that feels like the owner.",
        learnings: "Ship small.",
      },
    });

    const arabic = toProjectPage(
      { ...row, title_ar: "محفظة هادئة", problem_ar: "كثير من القوالب.", features_ar: ["لوحة تحكم"] },
      "ar",
    );
    expect(arabic.title).toBe("محفظة هادئة");
    expect(arabic.details.problem).toBe("كثير من القوالب.");
    expect(arabic.details.features).toEqual(["لوحة تحكم"]);
    // A field with no Arabic copy falls back to the English text.
    expect(arabic.details.solution).toBe(row.solution);

    const bare = toProjectPage({ ...row, live_url: null, repo_url: "", gallery: [], features: [] });
    expect(bare.details.liveUrl).toBeNull();
    expect(bare.details.repoUrl).toBeNull();
    expect(bare.details.gallery).toEqual([]);
    expect(bare.details.features).toEqual([]);
  });
});

describe("shownTech", () => {
  it("shows the whole stack when nothing was prioritized, and none when the choice was explicitly empty", () => {
    expect(shownTech(row)).toEqual(["Next.js", "Supabase"]);
    expect(shownTech({ ...row, priority_tech: null })).toEqual(["Next.js", "Supabase"]);
    expect(shownTech({ ...row, priority_tech: [] })).toEqual([]);
  });

  it("shows only the prioritized subset on the page, in stack order, while the summary keeps the whole stack", () => {
    const prioritized = { ...row, priority_tech: ["supabase"] };
    expect(shownTech(prioritized)).toEqual(["Supabase"]);
    expect(toProjectPage(prioritized).tech).toEqual(["Supabase"]);
    expect(toProjectSummary(prioritized).tech).toEqual(["Next.js", "Supabase"]);
    expect(shownTech({ ...row, priority_tech: ["Gone"] })).toEqual([]);
  });
});

describe("staticProjectCards", () => {
  it("maps the hand-written Arabic projects to cards with their own slugs", () => {
    const cards = staticProjectCards(AR_CONTENT.projects);
    expect(cards).toHaveLength(AR_CONTENT.projects.length);
    expect(cards[0]).toMatchObject({
      slug: AR_CONTENT.projects[0].slug,
      title: AR_CONTENT.projects[0].title,
      tagline: AR_CONTENT.projects[0].summary,
      year: AR_CONTENT.projects[0].year,
      tech: AR_CONTENT.projects[0].tags,
      category: null,
      status: null,
    });
    expect(new Set(cards.map((card) => card.slug)).size).toBe(cards.length);
  });

  it("falls back to the project's place in the list when no slug is written", () => {
    const project: ContentProject = { title: "T", summary: "S", year: "2025", tags: [], sample: true };
    expect(contentProjectSlug(project, 2)).toBe("project-3");
    const [card] = staticProjectCards([project]);
    expect(card.slug).toBe("project-1");
  });
});

describe("staticProjectPage", () => {
  it("is the same card with the details the Arabic copy has, and nothing invented", () => {
    const page = staticProjectPage(AR_CONTENT.projects[0], 0);
    expect(page).toMatchObject(staticProjectCards([AR_CONTENT.projects[0]])[0]);
    expect(page.details).toEqual({
      summary: "",
      heroPhoneImage: null,
      description: "",
      gallery: [],
      problemImage: null,
      solutionImage: null,
      mobileScreens: [],
      liveUrl: null,
      repoUrl: null,
      role: "",
      problem: "",
      solution: "",
      features: [],
      result: "",
      learnings: "",
    });
  });

  it("fills in details when the hand-written copy grows them", () => {
    const page = staticProjectPage(
      {
        title: "T",
        summary: "S",
        year: "2026",
        tags: ["TS"],
        sample: true,
        slug: "t",
        details: {
          description: "About it",
          features: ["One", " "],
          liveUrl: "https://example.com",
          mobileScreens: [{ url: "https://example.com/p.webp", caption: "One" }],
        },
      },
      0,
    );
    expect(page.details.description).toBe("About it");
    expect(page.details.features).toEqual(["One"]);
    expect(page.details.liveUrl).toBe("https://example.com");
    expect(page.details.mobileScreens).toEqual([{ url: "https://example.com/p.webp", caption: "One", captionAr: "" }]);
  });
});
