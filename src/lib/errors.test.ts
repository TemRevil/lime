import { describe, expect, it } from "vitest";
import { ERROR_CODES, ERRORS, errorFor, isErrorCode } from "./errors";

describe("error pages", () => {
  it("covers the codes a visitor can meet", () => {
    expect([...ERROR_CODES]).toEqual([400, 401, 403, 404, 408, 429, 500, 502, 503, 504]);
  });

  it("gives every code a title and a plain explanation", () => {
    for (const code of ERROR_CODES) {
      const e = ERRORS[code];
      expect(e.code).toBe(code);
      expect(e.title.length).toBeGreaterThan(3);
      expect(e.text.length).toBeGreaterThan(20);
    }
  });

  it("marks one phrase of each title with the brush, and that phrase is really in the title", () => {
    for (const code of ERROR_CODES) {
      const e = ERRORS[code];
      expect(e.mark.length, String(code)).toBeGreaterThan(2);
      expect(e.title.includes(e.mark), `${code}: "${e.mark}" in "${e.title}"`).toBe(true);
      expect(e.mark).not.toBe(e.title); // a phrase, not the whole title
    }
  });

  it("gives every page one drawing, with its name, and no two pages share a drawing", () => {
    for (const c of ERROR_CODES) {
      expect(ERRORS[c].figure, String(c)).toBeTruthy();
      expect(ERRORS[c].figureLabel?.length, String(c)).toBeGreaterThan(10);
    }
    const figures = ERROR_CODES.map((c) => ERRORS[c].figure);
    expect(new Set(figures).size).toBe(figures.length);
  });

  it("never shows an em dash or an Arabic-Indic digit", () => {
    for (const code of ERROR_CODES) {
      const e = ERRORS[code];
      const copy = [e.title, e.text, e.label, e.again ?? ""].join(" ");
      expect(copy).not.toMatch(/[—٠-٩۰-۹]/);
    }
  });

  it("offers a retry only where trying again can help", () => {
    for (const code of [408, 429, 500, 502, 503, 504] as const) expect(ERRORS[code].again).toBeTruthy();
    for (const code of [400, 401, 403, 404] as const) expect(ERRORS[code].again).toBeUndefined();
  });

  it("looks a code up from a URL segment, and rejects everything else", () => {
    expect(isErrorCode("404")).toBe(true);
    expect(errorFor("502")?.code).toBe(502);
    for (const bad of ["", "200", "40", "404x", "abc", "0404", "-404", "٤٠٤"]) {
      expect(isErrorCode(bad), bad).toBe(false);
      expect(errorFor(bad), bad).toBeNull();
    }
  });
});
