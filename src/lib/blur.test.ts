import { beforeEach, describe, expect, it, vi } from "vitest";
import { blurIn, blurOut, revealTargets } from "./blur";

type Call = { keyframes: Keyframe[]; options: KeyframeAnimationOptions };
let calls: Call[];

beforeEach(() => {
  calls = [];
  // jsdom has no Web Animations API; record what would be animated.
  HTMLElement.prototype.animate = vi.fn(function (keyframes: Keyframe[], options: KeyframeAnimationOptions) {
    calls.push({ keyframes, options });
    return { cancel() {}, finished: Promise.resolve() } as unknown as Animation;
  }) as unknown as typeof HTMLElement.prototype.animate;
});

describe("blurIn", () => {
  it("starts blurred and ends sharp and visible", () => {
    blurIn(document.createElement("div"));
    const [from, to] = calls[0].keyframes;
    expect(from.filter).toBe("blur(14px)");
    expect(from.opacity).toBe(0);
    expect(to.filter).toBe("blur(0px)");
    expect(to.opacity).toBe(1);
  });

  it("never holds the first frame after it ends, so a failed animation cannot leave content hidden", () => {
    blurIn(document.createElement("div"), { delay: 120 });
    const { fill } = calls[0].options;
    expect(fill).toBe("backwards");
    expect(calls[0].options.delay).toBe(120);
  });
});

describe("blurOut", () => {
  it("ends blurred and transparent", () => {
    blurOut(document.createElement("div"));
    const last = calls[0].keyframes.at(-1)!;
    expect(last.filter).toBe("blur(14px)");
    expect(last.opacity).toBe(0);
  });
});

describe("revealTargets", () => {
  it("returns the marked elements of a slide in document order", () => {
    const slide = document.createElement("section");
    slide.innerHTML = `<h1 data-reveal>a</h1><p>skip</p><div><span data-reveal>b</span></div>`;
    expect(revealTargets(slide).map((e) => e.textContent)).toEqual(["a", "b"]);
  });
});
