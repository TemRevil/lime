import { describe, expect, it } from "vitest";
import { SIGNATURE, penStrokes } from "./signature";

describe("the signature", () => {
  it("is written in order: each stroke starts after the one before it has ended", () => {
    const strokes = penStrokes(0.6);
    expect(strokes).toHaveLength(SIGNATURE.strokes.length);
    expect(strokes[0].at).toBeCloseTo(0.6);
    for (let i = 1; i < strokes.length; i++) expect(strokes[i].at).toBeGreaterThan(strokes[i - 1].at + strokes[i - 1].seconds);
  });

  it("is a quick autograph, over in less than three seconds", () => {
    const last = penStrokes(0).at(-1)!;
    expect(last.at + last.seconds).toBeLessThan(3);
  });
});
