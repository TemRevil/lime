import { describe, expect, it } from "vitest";
import { DOODLES } from "@/components/errors/doodles";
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
      for (const name of e.icons) expect(DOODLES[name], `${code}: ${name}`).toBeDefined();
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

  it("designs every page on its own: no two share a layout or a drawing", () => {
    const designs = ERROR_CODES.map((c) => ERRORS[c].design);
    expect(new Set(designs).size).toBe(designs.length);
    const figures = ERROR_CODES.map((c) => ERRORS[c].figure).filter(Boolean);
    expect(new Set(figures).size).toBe(figures.length);
  });

  it("not every page carries a drawing and icons, and a drawing always has its name", () => {
    const bare = ERROR_CODES.filter((c) => !ERRORS[c].figure && ERRORS[c].icons.length === 0);
    expect(bare.length).toBeGreaterThanOrEqual(3);
    for (const c of ERROR_CODES) expect(Boolean(ERRORS[c].figure), String(c)).toBe(Boolean(ERRORS[c].figureLabel));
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
