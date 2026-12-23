import { describe, expect, it } from "vitest";
import {
  bucketViewport,
  buildSessions,
  countBy,
  formatDuration,
  sectionTime,
  type AudienceRow,
} from "./audience";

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

describe("formatDuration", () => {
  it("reads seconds, then minutes, then hours", () => {
    expect(formatDuration(0)).toBe("0 s");
    expect(formatDuration(4200)).toBe("4 s");
    expect(formatDuration(65_000)).toBe("1 m 5 s");
    expect(formatDuration(3_600_000)).toBe("1 h 0 m");
  });

  it("never goes negative", () => {
    expect(formatDuration(-50)).toBe("0 s");
  });
});

const visit = (id: string, at: string) => row({ session_id: id, path: "/", created_at: at });

describe("buildSessions", () => {
  it("groups a visitor's events in order, newest session first", () => {
    const sessions = buildSessions([
      visit("s1", "2026-12-23T10:00:00Z"),
      row({ session_id: "s1", section: "about", dwell_ms: 5000, created_at: "2026-12-23T10:00:01Z" }),
      visit("s2", "2026-12-23T11:00:00Z"),
      visit("s0-old", "2026-12-20T11:00:00Z"),
      row({ session_id: null, path: "/untied" }),
    ]);
    expect(sessions.map((s) => s.id)).toEqual(["s2", "s1", "s0-old"]);
    expect(sessions[1].events.map((e) => e.label)).toEqual(["Opened /", "about · 5 s"]);
  });

  it("takes at most limit", () => {
    const rows = Array.from({ length: 9 }, (_, i) => visit(`s${i}`, `2026-12-23T10:0${i}:00Z`));
    expect(buildSessions(rows, 3)).toHaveLength(3);
    expect(buildSessions(rows, 3)[0].id).toBe("s8");
  });
});
