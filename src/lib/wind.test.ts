import { describe, expect, it } from "vitest";
import { WIND, windSway } from "./wind";

const samples = (from: number, to: number, step = 0.05) => {
  const out: number[] = [];
  for (let t = from; t <= to; t += step) out.push(windSway(t));
  return out;
};

describe("windSway", () => {
  it("starts from rest, so the first drawn frame matches the still picture it replaces", () => {
    expect(windSway(0)).toBe(0);
    expect(Math.abs(windSway(0.1))).toBeLessThan(0.01);
  });

  it("never pushes past full strength", () => {
    for (const s of samples(0, 600, 0.1)) {
      expect(s).toBeGreaterThanOrEqual(-1);
      expect(s).toBeLessThanOrEqual(1);
    }
  });

  it("keeps moving once the air is up: no long still stretches", () => {
    const later = samples(5, 65);
    for (let i = 0; i + 40 < later.length; i += 40) {
      const window = later.slice(i, i + 40); // two seconds
      expect(Math.max(...window) - Math.min(...window)).toBeGreaterThan(0.05);
    }
  });

  it("is a breeze, not a shake: it changes smoothly from one frame to the next", () => {
    const frames = samples(3, 120, 1 / 60);
    for (let i = 1; i < frames.length; i++) expect(Math.abs(frames[i] - frames[i - 1])).toBeLessThan(0.03);
  });

  it("leans mostly one way, as wind from one side does, with gusts that vary", () => {
    const s = samples(5, 305, 0.1);
    const mean = s.reduce((a, b) => a + b, 0) / s.length;
    expect(mean).toBeGreaterThan(0.1);
    expect(Math.max(...s)).toBeGreaterThan(0.7);
  });

  it("is the same at the same moment, so a snapshot and the live frame agree", () => {
    expect(windSway(42.5)).toBe(windSway(42.5));
  });

  it("bends the tips a few degrees at most", () => {
    expect(WIND.maxAngle).toBeGreaterThan(0.01);
    expect(WIND.maxAngle).toBeLessThan(0.06); // radians, about 3.4 degrees
  });
});
