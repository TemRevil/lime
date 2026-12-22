import { afterEach, describe, expect, it, vi } from "vitest";
import { shareView, supportsViewTransitions } from "./viewTransition";

afterEach(() => {
  Reflect.deleteProperty(document, "startViewTransition");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function stubViewTransitions() {
  let callback: (() => void) | undefined;
  const finished = Promise.resolve();
  const start = vi.fn((cb: () => void) => {
    callback = cb;
    return { finished } as unknown as ViewTransition;
  });
  document.startViewTransition = start as unknown as typeof document.startViewTransition;
  return { run: () => callback?.(), finished, start };
}

function stubReducedMotion(matches: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches, media: "(prefers-reduced-motion: reduce)" })),
  );
}

describe("shareView", () => {
  it("falls back to a plain update when the browser has no view transitions", () => {
    expect(supportsViewTransitions()).toBe(false);
    const update = vi.fn();
    const from = document.createElement("div");
    shareView({ name: "card", from, update, to: () => null });
    expect(update).toHaveBeenCalledTimes(1);
    expect(from.style.viewTransitionName).toBe("");
  });

  it("falls back when there is no element to morph from", () => {
    const transition = stubViewTransitions();
    const update = vi.fn();
    shareView({ name: "card", from: null, update, to: () => null });
    expect(update).toHaveBeenCalledTimes(1);
    expect(transition.start).not.toHaveBeenCalled();
  });

  it("morphs from one element to the next and clears the names afterwards", async () => {
    const transition = stubViewTransitions();
    const from = document.createElement("div");
    const to = document.createElement("section");
    const update = vi.fn();

    shareView({ name: "project-card", from, update, to: () => to });

    // The old snapshot is taken with the name on the element that is leaving.
    expect(from.style.viewTransitionName).toBe("project-card");
    transition.run();

    expect(update).toHaveBeenCalledTimes(1);
    expect(from.style.viewTransitionName).toBe("");
    expect(to.style.viewTransitionName).toBe("project-card");

    await transition.finished;
    await Promise.resolve();
    expect(to.style.viewTransitionName).toBe("");
  });

  it("skips the morph under reduced motion but still commits the update", () => {
    stubReducedMotion(true);
    const transition = stubViewTransitions();
    const update = vi.fn();
    shareView({ name: "card", from: document.createElement("div"), update, to: () => null });
    expect(update).toHaveBeenCalledTimes(1);
    expect(transition.start).not.toHaveBeenCalled();
  });

  it("still commits the update if starting the transition throws", () => {
    document.startViewTransition = vi.fn(() => {
      throw new Error("transition refused");
    }) as unknown as typeof document.startViewTransition;
    const update = vi.fn();
    const from = document.createElement("div");
    shareView({ name: "card", from, update, to: () => null });
    expect(update).toHaveBeenCalledTimes(1);
    expect(from.style.viewTransitionName).toBe("");
  });
});
