import { describe, expect, it } from "vitest";
import { UI } from "@/lib/i18n";
import { CHAPTER_KEYS, chapterLabel, hasChapter, type ChapterFacts } from "./chapters";

const empty: ChapterFacts = {
  description: "",
  problem: "",
  solution: "",
  features: [],
  result: "",
  tech: [],
  mobileScreens: [],
  gallery: [],
};

describe("hasChapter", () => {
  it("keeps a chapter only when its field has something in it", () => {
    expect(CHAPTER_KEYS.filter((key) => hasChapter(key, empty))).toEqual([]);

    const full: ChapterFacts = {
      description: "About it",
      problem: "It hurt",
      solution: "Fixed",
      features: ["One"],
      result: "Better",
      tech: ["Next.js"],
      mobileScreens: [{ url: "https://example.com/p.webp", caption: "" }],
      gallery: [{ url: "https://example.com/g.webp", caption: "" }],
    };
    expect(CHAPTER_KEYS.filter((key) => hasChapter(key, full))).toEqual([...CHAPTER_KEYS]);
  });

  it("counts whitespace as empty and features as part of the solution", () => {
    expect(hasChapter("problem", { ...empty, problem: "   \n " })).toBe(false);
    expect(hasChapter("solution", { ...empty, features: ["Paste to capture"] })).toBe(true);
  });
});

describe("chapterLabel", () => {
  it("names each chapter from the UI strings of its locale", () => {
    for (const locale of ["en", "ar"] as const) {
      const details = UI[locale].projects.details;
      expect(CHAPTER_KEYS.map((key) => chapterLabel(details, key))).toEqual([
        details.overview,
        details.problem,
        details.solution,
        details.mobile,
        details.stack,
        details.gallery,
      ]);
    }
  });
});
