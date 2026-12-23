import { describe, expect, it } from "vitest";
import {
  countVisitsByDay,
  countryFromHeaders,
  langFromPath,
  normalizeSectionEvent,
  normalizeVisit,
  sumViewsByDay,
} from "./visits";

const TODAY = new Date("2026-12-23T00:00:00Z");

describe("langFromPath", () => {
  it("reads the English site at /", () => {
    expect(langFromPath("/")).toBe("en");
  });

  it("reads /ar and everything under it as Arabic", () => {
    expect(langFromPath("/ar")).toBe("ar");
    expect(langFromPath("/ar/projects/citrus")).toBe("ar");
  });

  it("is not fooled by paths that merely start with the letters", () => {
    expect(langFromPath("/arabic")).toBe("en");
    expect(langFromPath("/dashboard")).toBe("en");
  });
});

describe("countVisitsByDay", () => {
  it("counts a row per visit, fills quiet days with zero and is oldest first", () => {
    expect(
      countVisitsByDay(
        [
          { viewed_on: "2026-12-21" },
          { viewed_on: "2026-12-23" },
          { viewed_on: "2026-12-23" },
        ],
        3,
        TODAY,
      ),
    ).toEqual([
      { day: "2026-12-21", count: 1 },
      { day: "2026-12-22", count: 0 },
      { day: "2026-12-23", count: 2 },
    ]);
  });

  it("ignores rows outside the window and rows without a real day", () => {
    expect(
      countVisitsByDay(
        [{ viewed_on: "2026-12-01" }, { viewed_on: "nope" }, { viewed_on: "2026-12-22" }],
        2,
        TODAY,
      ),
    ).toEqual([
      { day: "2026-12-22", count: 1 },
      { day: "2026-12-23", count: 0 },
    ]);
  });

  it("is empty without a window", () => {
    expect(countVisitsByDay([{ viewed_on: "2026-12-23" }], 0, TODAY)).toEqual([]);
  });
});

describe("sumViewsByDay", () => {
  it("adds the per-project counts of a day together", () => {
    expect(
      sumViewsByDay(
        [
          { viewed_on: "2026-12-23", count: 2 },
          { viewed_on: "2026-12-23", count: 3 },
          { viewed_on: "2026-12-22", count: "4" },
        ],
        2,
        TODAY,
      ),
    ).toEqual([
      { day: "2026-12-22", count: 4 },
      { day: "2026-12-23", count: 5 },
    ]);
  });

  it("ignores counts that are not usable numbers", () => {
    expect(
      sumViewsByDay(
        [
          { viewed_on: "2026-12-23", count: "nope" },
          { viewed_on: "2026-12-23", count: -2 },
        ],
        1,
        TODAY,
      ),
    ).toEqual([{ day: "2026-12-23", count: 0 }]);
  });
});

describe("countryFromHeaders", () => {
  it("reads the host's geo header as an upper-case code", () => {
    expect(countryFromHeaders(new Headers({ "x-vercel-ip-country": "ma" }))).toBe("MA");
  });

  it("falls back to the Cloudflare header", () => {
    expect(countryFromHeaders(new Headers({ "cf-ipcountry": "JP" }))).toBe("JP");
  });

  it("is null without a usable code", () => {
    expect(countryFromHeaders(new Headers())).toBeNull();
    expect(countryFromHeaders(new Headers({ "x-vercel-ip-country": "USA" }))).toBeNull();
  });
});

describe("normalizeVisit", () => {
  const base = {
    path: "/projects/citrus",
    viewportWidth: 1440,
    viewportHeight: 900,
    referrer: "https://example.com/",
    sessionId: "abc123def",
  };

  it("keeps the useful fields and derives the language from the path", () => {
    expect(normalizeVisit({ ...base, lang: "ar" }, "MA")).toEqual({
      path: "/projects/citrus",
      lang: "en",
      viewport_width: 1440,
      viewport_height: 900,
      country: "MA",
      referrer: "https://example.com/",
      session_id: "abc123def",
    });
  });

  it("rejects a body without a path", () => {
    expect(normalizeVisit({}, null)).toBeNull();
    expect(normalizeVisit(null, null)).toBeNull();
    expect(normalizeVisit({ path: "   " }, null)).toBeNull();
  });

  it("caps long text, drops unusable numbers and a session id that is not one", () => {
    const visit = normalizeVisit(
      {
        path: "/" + "a".repeat(400),
        viewportWidth: "wide",
        viewportHeight: -5,
        referrer: 42,
        sessionId: "not a session id!",
      },
      "not-a-country",
    );
    expect(visit?.path.length).toBe(300);
    expect(visit?.viewport_width).toBeNull();
    expect(visit?.viewport_height).toBeNull();
    expect(visit?.referrer).toBeNull();
    expect(visit?.country).toBeNull();
    expect(visit?.session_id).toBeNull();
  });
});

describe("normalizeSectionEvent", () => {
  it("keeps the section, its dwell time and the session", () => {
    expect(
      normalizeSectionEvent({ path: "/ar", section: "projects", dwellMs: 4200, sessionId: "abc123def" }),
    ).toEqual({ path: "/ar", lang: "ar", section: "projects", dwell_ms: 4200, session_id: "abc123def" });
  });

  it("rejects a body without a section", () => {
    expect(normalizeSectionEvent({ path: "/" })).toBeNull();
    expect(normalizeSectionEvent(null)).toBeNull();
  });

  it("drops a dwell time that is not a real duration", () => {
    expect(normalizeSectionEvent({ path: "/", section: "about", dwellMs: -1 })?.dwell_ms).toBeNull();
    expect(normalizeSectionEvent({ path: "/", section: "about", dwellMs: "long" })?.dwell_ms).toBeNull();
  });

  it("caps the section name", () => {
    expect(normalizeSectionEvent({ path: "/", section: "x".repeat(60) })?.section.length).toBe(40);
  });
});
