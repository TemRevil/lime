import { describe, expect, it } from "vitest";
import { pageIsQuiet } from "./quiet";

function anim(iterations: number, playState: AnimationPlayState = "running"): Animation {
  return { playState, effect: { getTiming: () => ({ iterations }) } } as unknown as Animation;
}

describe("pageIsQuiet", () => {
  it("is quiet with nothing animating", () => {
    expect(pageIsQuiet([])).toBe(true);
  });

  it("is not quiet while an entrance (a finite animation) runs", () => {
    expect(pageIsQuiet([anim(1)])).toBe(false);
  });

  it("ignores ambient loops that never end, so a floating icon cannot hold the snapshots back forever", () => {
    expect(pageIsQuiet([anim(Infinity), anim(Infinity, "paused")])).toBe(true);
    expect(pageIsQuiet([anim(Infinity), anim(1)])).toBe(false);
  });

  it("counts an animation with no effect as busy, to be safe", () => {
    expect(pageIsQuiet([{ playState: "running", effect: null } as unknown as Animation])).toBe(false);
  });
});
