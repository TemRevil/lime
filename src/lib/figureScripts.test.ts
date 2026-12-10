import { describe, expect, it } from "vitest";
import { ERROR_CODES, ERRORS } from "./errors";
import { SCRIPTS, vaultDone } from "./figureScripts";

describe("figure scripts", () => {
  it("every code's drawing has a script that stays inside the 400 x 320 figure and ends by letting go", () => {
    for (const code of ERROR_CODES) {
      const name = ERRORS[code].figure;
      const script = SCRIPTS[name];
      expect(script, name).toBeDefined();
      expect(script.steps.length, name).toBeGreaterThan(2);
      for (const s of script.steps) {
        if ("to" in s) {
          expect(s.to[0], name).toBeGreaterThanOrEqual(0);
          expect(s.to[0], name).toBeLessThanOrEqual(400);
          expect(s.to[1], name).toBeGreaterThanOrEqual(0);
          expect(s.to[1], name).toBeLessThanOrEqual(320);
          expect(s.ms, name).toBeGreaterThan(0);
        }
        if ("orbit" in s) {
          const [cx, cy] = s.orbit.c;
          const [rx, ry] = s.orbit.r;
          expect(cx - rx, name).toBeGreaterThanOrEqual(0);
          expect(cx + rx, name).toBeLessThanOrEqual(400);
          expect(cy - ry, name).toBeGreaterThanOrEqual(0);
          expect(cy + ry, name).toBeLessThanOrEqual(320);
        }
      }
      expect("leave" in script.steps[script.steps.length - 1], `${name} ends by leaving`).toBe(true);
    }
  });

  it("the vault dial is only let go where it cannot settle on the combination (40)", () => {
    for (const n of [0, 5, 10, 20, 30, 33, 47, 50, 60, 75, 90, 99]) {
      const stop = vaultDone(`dial ${String(n).padStart(2, "0")}`);
      // settling rounds to the nearest 10, so anything within 8 of 40 might land on it
      expect(stop, `dial ${n}`).toBe(Math.abs(n - 40) > 8);
    }
    expect(vaultDone("dial 70 · open")).toBe(false);
    expect(vaultDone("rest")).toBe(false);
    expect(vaultDone("dial 70")).toBe(true);
  });
});
