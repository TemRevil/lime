import { describe, expect, it } from "vitest";
import {
  MAX_GALLERY_IMAGES,
  MAX_MOBILE_SCREENS,
  emptyProjectInput,
  normalizeProjectInput,
  projectInputSchema,
  slugify,
} from "./schema";

const valid = {
  ...emptyProjectInput,
  title: "Lime Portfolio",
  slug: "lime-portfolio",
  tagline: "A calm portfolio that moves like water",
  tech: ["Next.js"],
};

describe("slugify", () => {
  it("lowercases and hyphenates", () => {
    expect(slugify("My Cool Project!")).toBe("my-cool-project");
  });
  it("strips accents and trims hyphens", () => {
    expect(slugify("  Café — déjà vu  ")).toBe("cafe-deja-vu");
  });
  it("returns empty for punctuation only", () => {
    expect(slugify("!!!")).toBe("");
  });
});

describe("projectInputSchema", () => {
  it("accepts aPublishable project with a cover", () => {
    expect(projectInputSchema.safeParse({ ...valid, published: true, cover_url: "https://x/y.png" }).success).toBe(true);
  });
  it("allows a draft without a cover but requires one to publish", () => {
    expect(projectInputSchema.safeParse(valid).success).toBe(true);
    const result = projectInputSchema.safeParse({ ...valid, published: true });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((i) => i.path[0])).toContain("cover_url");
    }
  });
  it("rejects bad slugs, years and urls", () => {
    expect(projectInputSchema.safeParse({ ...valid, slug: "Not A Slug" }).success).toBe(false);
    expect(projectInputSchema.safeParse({ ...valid, year: "26" }).success).toBe(false);
    expect(projectInputSchema.safeParse({ ...valid, live_url: "ftp://x" }).success).toBe(false);
  });
  it("takes a project with no tagline or tags yet, as the dashboard makes them", () => {
    expect(projectInputSchema.safeParse({ ...valid, tagline: "", tech: [] }).success).toBe(true);
  });
  it("caps the gallery at its shared limit", () => {
    const gallery = Array.from({ length: MAX_GALLERY_IMAGES + 1 }, (_, i) => ({
      url: `https://example.com/${i}.webp`,
      caption: `Screen ${i}`,
    }));
    expect(projectInputSchema.safeParse({ ...valid, gallery: gallery.slice(0, -1) }).success).toBe(true);
    expect(projectInputSchema.safeParse({ ...valid, gallery }).success).toBe(false);
  });
  it("caps phone screens and keeps each one with its caption", () => {
    const screens = Array.from({ length: MAX_MOBILE_SCREENS + 1 }, (_, i) => ({
      url: `https://example.com/${i}.webp`,
      caption: `Screen ${i}`,
    }));
    expect(projectInputSchema.safeParse({ ...valid, mobile_screens: screens.slice(0, -1) }).success).toBe(true);
    expect(projectInputSchema.safeParse({ ...valid, mobile_screens: screens }).success).toBe(false);

    const out = normalizeProjectInput({
      ...valid,
      mobile_screens: [
        { url: "https://example.com/1.webp", caption: " Keep " },
        { url: "  ", caption: "gone" },
      ],
    });
    expect(out.mobile_screens).toEqual([{ url: "https://example.com/1.webp", caption: "Keep", captionAr: "" }]);
  });
});

describe("normalizeProjectInput", () => {
  it("dedupes lists and nulls empty urls", () => {
    const out = normalizeProjectInput({ ...valid, tech: ["TS", "TS", " "], live_url: "  " });
    expect(out.tech).toEqual(["TS"]);
    expect(out.live_url).toBeNull();
    expect(out.cover_url).toBeNull();
  });
});
