import { describe, expect, it } from "vitest";
import { bucketViewport, countBy, sectionTime, type AudienceRow } from "./audience";

const row = (over: Partial<AudienceRow>): AudienceRow => ({
  path: "/",
  lang: "en",
  country: null,
  viewport_width: null,
  viewport_height: null,
  section: null,
  dwell_ms: null,
  session_id: null,
  created_at: "2026-12-23T10:00:00Z",
  ...over,
});

describe("bucketViewport", () => {
  it("buckets by width", () => {
    expect(bucketViewport(390)).toBe("phone");
    expect(bucketViewport(800)).toBe("tablet");
    expect(bucketViewport(1440)).toBe("desktop");
    expect(bucketViewport(null)).toBe("unknown");
  });
});

describe("countBy", () => {
  it("counts, drops empty keys and sorts most first", () => {
    const rows = [{ c: "MA" }, { c: "FR" }, { c: "MA" }, { c: null }];
    expect(countBy(rows, (r) => r.c)).toEqual([
      { label: "MA", count: 2 },
      { label: "FR", count: 1 },
    ]);
  });

  it("breaks ties by label", () => {
    expect(countBy([{ c: "b" }, { c: "a" }], (r) => r.c)).toEqual([
      { label: "a", count: 1 },
      { label: "b", count: 1 },
    ]);
  });
});

describe("sectionTime", () => {
  it("adds the dwell per section, longest first, keeping a seen but untimed section", () => {
    const rows = [
      row({ section: "about", dwell_ms: 3000 }),
      row({ section: "projects", dwell_ms: 9000 }),
      row({ section: "about", dwell_ms: 2000 }),
      row({ section: null }),
      row({ section: "stack", dwell_ms: null }),
    ];
    expect(sectionTime(rows)).toEqual([
      { label: "projects", count: 9000 },
      { label: "about", count: 5000 },
      { label: "stack", count: 0 },
    ]);
  });
});
