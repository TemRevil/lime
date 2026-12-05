import { describe, expect, it } from "vitest";
import { buildContent, ContentError, getContent, type Row } from "./content";

const about: Row = {
  kind: "about",
  position: 0,
  sample: true,
  data: { name: "N", role: "R", intro: "I", bio: "B" },
};

describe("buildContent", () => {
  it("groups rows by kind and orders them by position", () => {
    const rows: Row[] = [
      about,
      { kind: "project", position: 2, sample: false, data: { title: "second", summary: "", year: "2026", tags: [] } },
      { kind: "project", position: 1, sample: true, data: { title: "first", summary: "", year: "2026", tags: [] } },
      { kind: "stack", position: 0, sample: true, data: { group: "Frontend", items: ["React"] } },
      { kind: "testimonial", position: 0, sample: true, data: { quote: "q", author: "a", role: "r" } },
    ];
    const content = buildContent(rows);
    expect(content.projects.map((p) => p.title)).toEqual(["first", "second"]);
    expect(content.stack[0].group).toBe("Frontend");
    expect(content.testimonials).toHaveLength(1);
  });

  it("keeps the sample flag so the interface can mark sample content", () => {
    const content = buildContent([
      about,
      { kind: "project", position: 0, sample: false, data: { title: "real", summary: "", year: "2026", tags: [] } },
    ]);
    expect(content.about.sample).toBe(true);
    expect(content.projects[0].sample).toBe(false);
  });

  it("throws ContentError when there is no about entry", () => {
    expect(() => buildContent([])).toThrow(ContentError);
  });
});

describe("getContent", () => {
  it("throws ContentError carrying the database message when the query fails", async () => {
    const client = {
      from: () => ({
        select: () => ({
          order: async () => ({ data: null, error: { message: "connection refused" } }),
        }),
      }),
    };
    await expect(getContent(client)).rejects.toThrow(/connection refused/);
    await expect(getContent(client)).rejects.toBeInstanceOf(ContentError);
  });

  it("returns the grouped content when the query succeeds", async () => {
    const client = {
      from: () => ({
        select: () => ({ order: async () => ({ data: [about], error: null }) }),
      }),
    };
    const content = await getContent(client);
    expect(content.about.name).toBe("N");
  });
});
