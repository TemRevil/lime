import { describe, expect, it } from "vitest";
import {
  MAX_GALLERY_IMAGES,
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
  it("rejects bad slugs, years, urls and empty tech", () => {
    expect(projectInputSchema.safeParse({ ...valid, slug: "Not A Slug" }).success).toBe(false);
    expect(projectInputSchema.safeParse({ ...valid, year: "26" }).success).toBe(false);
    expect(projectInputSchema.safeParse({ ...valid, live_url: "ftp://x" }).success).toBe(false);
    expect(projectInputSchema.safeParse({ ...valid, tech: [] }).success).toBe(false);
  });
  it("caps the gallery at its shared limit", () => {
    const gallery = Array.from({ length: MAX_GALLERY_IMAGES + 1 }, (_, i) => `https://example.com/${i}.webp`);
    expect(projectInputSchema.safeParse({ ...valid, gallery: gallery.slice(0, -1) }).success).toBe(true);
    expect(projectInputSchema.safeParse({ ...valid, gallery }).success).toBe(false);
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
