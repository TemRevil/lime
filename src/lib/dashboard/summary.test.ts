import { describe, expect, it } from "vitest";
import { timeAgo, topProjects } from "./summary";

const NOW = new Date("2026-12-23T12:00:00Z");

describe("timeAgo", () => {
  it("says just now under a minute", () => {
    expect(timeAgo("2026-12-23T11:59:30Z", NOW)).toBe("just now");
  });

  it("counts minutes", () => {
    expect(timeAgo("2026-12-23T11:15:00Z", NOW)).toBe("45 min ago");
  });

  it("counts hours", () => {
    expect(timeAgo("2026-12-23T09:00:00Z", NOW)).toBe("3 h ago");
  });

  it("counts days", () => {
    expect(timeAgo("2026-12-20T12:00:00Z", NOW)).toBe("3 d ago");
  });

  it("falls back to a date after a week", () => {
    expect(timeAgo("2026-11-02T12:00:00Z", NOW)).toBe("Nov 2, 2026");
  });

  it("is empty for unparseable input", () => {
    expect(timeAgo("nope", NOW)).toBe("");
  });
});

const project = (over: { id: string; title: string; slug?: string }) => ({
  id: over.id,
  title: over.title,
  slug: over.slug ?? over.id,
});

describe("topProjects", () => {
  it("orders by views, most first, and treats unvisited projects as zero", () => {
    const rows = [project({ id: "a", title: "A" }), project({ id: "b", title: "B" }), project({ id: "c", title: "C" })];
    expect(topProjects(rows, { a: 3, b: 9 }, 5).map((p) => p.id)).toEqual(["b", "a", "c"]);
  });

  it("breaks ties by title", () => {
    const rows = [project({ id: "z", title: "Zebra" }), project({ id: "l", title: "Lemon" })];
    expect(topProjects(rows, { z: 1, l: 1 }, 5).map((p) => p.id)).toEqual(["l", "z"]);
  });

  it("takes at most limit", () => {
    const rows = [project({ id: "a", title: "A" }), project({ id: "b", title: "B" }), project({ id: "c", title: "C" })];
    expect(topProjects(rows, {}, 2)).toHaveLength(2);
  });

  it("leaves the input order alone", () => {
    const rows = [project({ id: "a", title: "A" }), project({ id: "b", title: "B" })];
    topProjects(rows, { b: 9 }, 5);
    expect(rows.map((p) => p.id)).toEqual(["a", "b"]);
  });
});
