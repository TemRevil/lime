import { describe, expect, it } from "vitest";
import { projectProgress, type ProgressInput } from "./progress";

const empty: ProgressInput = { title: "", slug: "", tagline: "", tech: [], cover_url: "" };

const done = (input: ProgressInput) =>
  Object.fromEntries(projectProgress(input).requirements.map((r) => [r.key, r.done]));

describe("projectProgress", () => {
  it("starts empty: nothing done, no draft and no publish", () => {
    const progress = projectProgress(empty);
    expect(progress.percent).toBe(0);
    expect(progress.done).toBe(0);
    expect(progress.total).toBe(5);
    expect(progress.draftReady).toBe(false);
    expect(progress.publishReady).toBe(false);
    expect(progress.requirements.map((r) => r.key)).toEqual(["title", "slug", "tagline", "tech", "cover"]);
  });

  it("a draft needs title, slug, tagline and one tech tag - a cover is only needed to publish", () => {
    const progress = projectProgress({
      title: "Sunfall Dash",
      slug: "sunfall-dash",
      tagline: "A small dashboard that keeps score",
      tech: ["Next.js"],
      cover_url: "",
    });
    expect(progress.percent).toBe(80);
    expect(progress.draftReady).toBe(true);
    expect(progress.publishReady).toBe(false);
    expect(progress.requirements.find((r) => r.key === "cover")?.publishOnly).toBe(true);
  });

  it("is ready to publish once a cover is added", () => {
    const progress = projectProgress({
      title: "Sunfall Dash",
      slug: "sunfall-dash",
      tagline: "A small dashboard that keeps score",
      tech: ["Next.js"],
      cover_url: "https://cdn.example/cover.webp",
    });
    expect(progress.percent).toBe(100);
    expect(progress.publishReady).toBe(true);
  });

  it("does not count whitespace as content", () => {
    expect(done({ ...empty, title: "   ", tagline: "\n", cover_url: "  " })).toEqual({
      title: false,
      slug: false,
      tagline: false,
      tech: false,
      cover: false,
    });
  });

  it("rejects malformed slugs the same way the form schema does", () => {
    for (const slug of ["My Project", "double--hyphen", "-leading", "trailing-", "a", "under_score"]) {
      expect(projectProgress({ ...empty, slug }).requirements.find((r) => r.key === "slug")?.done, slug).toBe(false);
    }
    expect(projectProgress({ ...empty, slug: "sunfall-dash-2" }).requirements.find((r) => r.key === "slug")?.done).toBe(
      true,
    );
  });

  it("needs at least one tech tag", () => {
    expect(done({ ...empty, tech: [] }).tech).toBe(false);
    expect(done({ ...empty, tech: ["React"] }).tech).toBe(true);
  });
});
