import { describe, expect, it } from "vitest";
import { checkDraft, draftOf, firstStepWith, hasDownload, pickTech, rowOf, type ProjectDraft } from "./projectForm";
import type { DashboardProject } from "./types";

const draft = (change: Partial<ProjectDraft> = {}): ProjectDraft => ({ ...draftOf(null), title: "Glass", ...change });
const image = (url: string, caption = "") => ({ url, caption, captionAr: "" });

describe("checkDraft", () => {
  it("needs only a name to save a draft", () => {
    expect(checkDraft(draft())).toEqual({});
    expect(checkDraft(draft({ title: " " })).title).toBeTruthy();
  });

  it("needs a cover before the project goes on the site", () => {
    expect(checkDraft(draft({ published: true })).images).toBeTruthy();
    expect(checkDraft(draft({ published: true, images: [image("https://a.test/1.png")] }))).toEqual({});
  });

  it("takes a link without https, and refuses what is not a link", () => {
    expect(checkDraft(draft({ repo_url: "github.com/a/b" }))).toEqual({});
    for (const bad of ["javascript:alert(1)", "not a link", "https://"]) {
      expect(checkDraft(draft({ repo_url: bad })).repo_url).toBeTruthy();
    }
  });

  it("does not check a download link the kind has no room for", () => {
    expect(checkDraft(draft({ category: "web", download_url: "nope" }))).toEqual({});
    expect(checkDraft(draft({ category: "mobile", download_url: "nope" })).download_url).toBeTruthy();
  });

  it("keeps each of the three parts under 20,000 characters", () => {
    for (const field of ["description", "problem", "solution"] as const) {
      expect(checkDraft(draft({ [field]: "x".repeat(20001) }))[field]).toBeTruthy();
      expect(checkDraft(draft({ [field]: "x".repeat(20000) }))[field]).toBeUndefined();
    }
  });
});

describe("firstStepWith", () => {
  it("opens the earliest step that has something to fix", () => {
    expect(firstStepWith({ repo_url: "x", images: "y" })).toBe("images");
    expect(firstStepWith({})).toBeNull();
  });
});

describe("rowOf", () => {
  it("makes the first image the cover and keeps the captions of the rest", () => {
    const row = rowOf(draft({ images: [image("https://a.test/1.png"), image("https://a.test/2.png", "Home")] }));
    expect(row.cover_url).toBe("https://a.test/1.png");
    expect(row.gallery).toEqual([image("https://a.test/2.png", "Home")]);
  });

  it("carries the three parts, trimmed, as their own columns", () => {
    const row = rowOf(draft({ description: " What it does. ", problem: "What wasn't working.", solution: "What I built. " }));
    expect(row).toMatchObject({ description: "What it does.", problem: "What wasn't working.", solution: "What I built." });
  });

  it("completes links, empties blank ones, and drops a download link that is not for an app", () => {
    const row = rowOf(draft({ repo_url: " github.com/a/b ", live_url: "", download_url: "https://a.test/x.apk" }));
    expect(row).toMatchObject({ repo_url: "https://github.com/a/b", live_url: null, download_url: null });
    expect(rowOf(draft({ category: "tool", download_url: "a.test/x.exe" })).download_url).toBe("https://a.test/x.exe");
    expect([hasDownload("mobile"), hasDownload("tool"), hasDownload("web")]).toEqual([true, true, false]);
  });
});

describe("draftOf", () => {
  it("opens a project as it is, cover first, and gives back the same row", () => {
    const project = {
      id: "1", slug: "glass", title: "Glass", category: "mobile", description: "Text", problem: "The old way.", solution: "The new way.",
      cover_url: "https://a.test/1.png",
      gallery: [{ url: "https://a.test/2.png", caption: "Home", captionAr: "الرئيسية" }], live_url: null,
      repo_url: "https://github.com/a/b", download_url: "https://a.test/x.apk", tech: ["React"], priority_tech: ["React"], published: true,
      contributors: [{ id: "c1", name: "Sam", url: null, avatar_url: null }], views: 3,
    } satisfies DashboardProject;
    const { title, category, description, problem, solution, cover_url, gallery, live_url, repo_url, download_url, tech, priority_tech, published } =
      project;
    expect(draftOf(project).contributors).toEqual(["c1"]);
    expect(rowOf(draftOf(project))).toEqual({
      title, category, description, problem, solution, cover_url, gallery, live_url, repo_url, download_url, tech, priority_tech, published,
    });
  });

  it("opens a project with no prioritization saved as the whole stack marked, and an explicit empty one as empty", () => {
    const base = {
      id: "1", slug: "glass", title: "Glass", category: "web" as const, description: "", problem: "", solution: "",
      cover_url: null, gallery: [], live_url: null, repo_url: null, download_url: null,
      tech: ["React", "Supabase"], published: false, contributors: [], views: 0,
    };
    expect(draftOf({ ...base, priority_tech: null }).priorityTech).toEqual(["React", "Supabase"]);
    expect(draftOf({ ...base, priority_tech: [] }).priorityTech).toEqual([]);
    expect(draftOf({ ...base, priority_tech: ["Supabase", "Gone"] }).priorityTech).toEqual(["Supabase"]);
  });
});

describe("pickTech", () => {
  it("marks a tech just picked, drops one unpicked, and keeps the marks on the rest", () => {
    expect(pickTech(["React", "Supabase"], ["React"], ["React", "Supabase", "CSS"])).toEqual({
      tech: ["React", "Supabase", "CSS"],
      priorityTech: ["React", "CSS"],
    });
    expect(pickTech(["React", "Supabase"], ["React", "Supabase"], ["Supabase"])).toEqual({
      tech: ["Supabase"],
      priorityTech: ["Supabase"],
    });
  });
});

describe("rowOf priority", () => {
  it("keeps only prioritized tech that is in the stack, in stack order and spelling", () => {
    expect(rowOf(draft({ tech: ["React", "Supabase"], priorityTech: ["supabase", "Gone"] })).priority_tech).toEqual(["Supabase"]);
  });
});
