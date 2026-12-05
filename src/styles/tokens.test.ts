import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");

describe("design tokens", () => {
  it("defines the 60/30/10 palette from the spec", () => {
    expect(css).toMatch(/--bg:\s*#ebeee0/i);
    expect(css).toMatch(/--ink:\s*#0c0a09/i);
    expect(css).toMatch(/--accent:\s*#cdff41/i);
  });

  it("uses the accent only as an accent, never as the page background", () => {
    const body = [...css.matchAll(/body\s*\{[^}]*\}/g)].map((m) => m[0]).join("\n");
    expect(body).toContain("var(--bg)");
    expect(body).not.toMatch(/accent/);
  });
});
