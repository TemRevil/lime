import { describe, expect, it } from "vitest";
import { AR_CONTENT, UI } from "./i18n";

const ARABIC = /[\u0600-\u06FF]/;

describe("UI strings", () => {
  it("keeps the English chrome word for word", () => {
    expect(UI.en.nav).toEqual({ about: "About", stack: "Stack", projects: "Projects", testimonials: "Clients", github: "Commits" });
    expect(UI.en.skipToContent).toBe("Skip to content");
    expect(UI.en.portraitAlt("Mohand Darwish")).toBe("Portrait of Mohand Darwish");
    expect(UI.en.github.contributions("12")).toBe("12 contributions in the last year");
  });

  it("speaks Arabic in every Arabic string", () => {
    const ar = UI.ar;
    const strings = [
      ar.nav.about,
      ar.nav.stack,
      ar.nav.projects,
      ar.nav.testimonials,
      ar.nav.github,
      ar.dockLabel,
      ar.skipToContent,
      ar.portraitAlt("مهند درويش"),
      ar.portraitPlaceholder,
      ar.loading,
      ar.loaderWord,
      ar.projects.preview,
      ar.projects.previewAlt("المشروع الأول"),
      ar.projects.technologies,
      ar.projects.view,
      ar.projects.viewLabel("المشروع الأول"),
      ar.projects.close,
      ar.projects.empty,
      ...Object.values(ar.projects.category),
      ...Object.values(ar.projects.status),
      ar.projects.details.problem,
      ar.projects.details.solution,
      ar.projects.details.features,
      ar.projects.details.learnings,
      ar.projects.details.live,
      ar.projects.details.repo,
      ar.projects.details.gallery,
      ar.projects.details.galleryAlt("المشروع الأول", 1),
      ar.github.loading,
      ar.github.unavailable,
      ar.github.retry,
      ar.github.contributions("١٢"),
      ar.github.sample,
      ar.github.onDate(3, "2026-01-01"),
      ar.github.serviceError(502),
      ar.github.unreachable,
    ];
    for (const s of strings) expect(s).toMatch(ARABIC);
    expect(ar.nav).not.toEqual(UI.en.nav);
  });
});

describe("AR_CONTENT", () => {
  it("is the Arabic counterpart of the seed: same shape, Arabic words", () => {
    expect(AR_CONTENT.about.name).toMatch(ARABIC);
    expect(AR_CONTENT.about.intro).toMatch(ARABIC);
    expect(AR_CONTENT.about.bio).toMatch(ARABIC);
    expect(AR_CONTENT.stack.map((g) => g.group)).toHaveLength(3);
    for (const g of AR_CONTENT.stack) expect(g.group).toMatch(ARABIC);
    for (const p of AR_CONTENT.projects) {
      expect(p.title).toMatch(ARABIC);
      expect(p.summary).toMatch(ARABIC);
    }
    for (const t of AR_CONTENT.testimonials) {
      expect(t.quote).toMatch(ARABIC);
      expect(t.author).toMatch(ARABIC);
    }
  });

  it("keeps the sample flag, as the English seed does", () => {
    expect(AR_CONTENT.about.sample).toBe(true);
    expect(AR_CONTENT.projects.every((p) => p.sample)).toBe(true);
    expect(AR_CONTENT.stack.every((g) => g.sample)).toBe(true);
    expect(AR_CONTENT.testimonials.every((t) => t.sample)).toBe(true);
  });
});
