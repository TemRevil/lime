import { describe, expect, it } from "vitest";
import { checkDraft, draftOf, firstStepWith, hasDownload, rowOf, type ProjectDraft } from "./projectForm";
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
      id: "1", slug: "glass", title: "Glass", category: "mobile", description: "Text", cover_url: "https://a.test/1.png",
      gallery: [{ url: "https://a.test/2.png", caption: "Home", captionAr: "الرئيسية" }], live_url: null,
      repo_url: "https://github.com/a/b", download_url: "https://a.test/x.apk", tech: ["React"], published: true,
      contributors: [{ id: "c1", name: "Sam", url: null, avatar_url: null }], views: 3,
    } satisfies DashboardProject;
    const { title, category, description, cover_url, gallery, live_url, repo_url, download_url, tech, published } = project;
    expect(draftOf(project).contributors).toEqual(["c1"]);
    expect(rowOf(draftOf(project))).toEqual({ title, category, description, cover_url, gallery, live_url, repo_url, download_url, tech, published });
  });
});
