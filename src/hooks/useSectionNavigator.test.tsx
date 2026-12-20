import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSectionNavigator } from "./useSectionNavigator";

const ids = ["about", "stack", "projects", "testimonials", "github"];

function stubMedia(matches: boolean) {
  window.matchMedia = ((query: string) => ({
    matches,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}

function wheel(deltaY: number) {
  const event = new WheelEvent("wheel", { deltaY, cancelable: true });
  act(() => {
    window.dispatchEvent(event);
  });
  return event;
}

function key(k: string) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: k, cancelable: true }));
  });
}

beforeEach(() => {
  cleanup(); // no Vitest globals here, so Testing Library's automatic afterEach cleanup is not registered
  window.location.hash = "";
  window.history.replaceState(null, "", "/");
});
afterEach(() => vi.useRealTimers());

describe("useSectionNavigator", () => {
  it("is not stepped, and ignores the wheel, when the device is not a desktop pointer", () => {
    stubMedia(false);
    const { result } = renderHook(() => useSectionNavigator(ids));
    expect(result.current.stepped).toBe(false);
    wheel(300);
    expect(result.current.index).toBe(0);
  });

  it("ignores wheel, keys and goTo while locked, and steps again once unlocked", () => {
    stubMedia(true);
    const { result, rerender } = renderHook(({ locked }) => useSectionNavigator(ids, locked), { initialProps: { locked: true } });
    wheel(300);
    key("ArrowDown");
    act(() => result.current.goTo(2));
    expect(result.current.index).toBe(0);
    expect(result.current.transitioning).toBe(false);
    rerender({ locked: false });
    wheel(300);
    expect(result.current.index).toBe(1);
  });

  it("lets a flick the other way cancel a step in flight, but only when the transition allows it", () => {
    stubMedia(true);
    const { result } = renderHook(() => useSectionNavigator(ids));
    wheel(300);
    expect(result.current.index).toBe(1);
    const first = result.current.transitionId;
    wheel(-300); // not interruptible yet: ignored
    expect(result.current.index).toBe(1);
    act(() => result.current.setInterruptible(true));
    wheel(-300);
    expect(result.current.index).toBe(0);
    expect(result.current.from).toBe(1);
    expect(result.current.transitionId).toBe(first + 1);
    expect(result.current.transitioning).toBe(true);
  });

  it("steps one section on a wheel flick and marks the transition", () => {
    stubMedia(true);
    const { result } = renderHook(() => useSectionNavigator(ids));
    wheel(300);
    expect(result.current.index).toBe(1);
    expect(result.current.direction).toBe(1);
    expect(result.current.transitioning).toBe(true);
    act(() => result.current.endTransition());
    expect(result.current.transitioning).toBe(false);
  });

  it("never skips a section when wheel events keep arriving during the transition", () => {
    stubMedia(true);
    const { result } = renderHook(() => useSectionNavigator(ids));
    for (let i = 0; i < 30; i++) wheel(120);
    expect(result.current.index).toBe(1);
  });

  it("does nothing at the last section when stepping down, and no transition starts", () => {
    stubMedia(true);
    const { result } = renderHook(() => useSectionNavigator(ids));
    act(() => result.current.goTo(4));
    act(() => result.current.endTransition());
    act(() => result.current.goTo(5 as number));
    expect(result.current.index).toBe(4);
    expect(result.current.transitioning).toBe(false);
  });

  it("opens the section named in the hash with no transition", () => {
    stubMedia(true);
    window.history.replaceState(null, "", "/#projects");
    const { result } = renderHook(() => useSectionNavigator(ids));
    expect(result.current.index).toBe(2);
    expect(result.current.transitioning).toBe(false);
  });

  it("writes the hash on a step and follows it when it changes", () => {
    stubMedia(true);
    const { result } = renderHook(() => useSectionNavigator(ids));
    act(() => result.current.goTo(3));
    expect(window.location.hash).toBe("#testimonials");
    act(() => result.current.endTransition());
    act(() => {
      window.history.replaceState(null, "", "/#stack");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(result.current.index).toBe(1);
  });

  it("moves with arrow keys, Home and End", () => {
    stubMedia(true);
    const { result } = renderHook(() => useSectionNavigator(ids));
    key("ArrowDown");
    expect(result.current.index).toBe(1);
    act(() => result.current.endTransition());
    key("End");
    expect(result.current.index).toBe(4);
    act(() => result.current.endTransition());
    key("Home");
    expect(result.current.index).toBe(0);
  });

  it("frees the transition by itself if endTransition is never called", () => {
    stubMedia(true);
    vi.useFakeTimers();
    const { result } = renderHook(() => useSectionNavigator(ids));
    wheel(300);
    expect(result.current.transitioning).toBe(true);
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(result.current.transitioning).toBe(false);
  });

  it("setActive follows scroll position without starting a transition", () => {
    stubMedia(false);
    const { result } = renderHook(() => useSectionNavigator(ids));
    act(() => result.current.setActive(3));
    expect(result.current.index).toBe(3);
    expect(result.current.transitioning).toBe(false);
  });

  it("ignores setActive in stepped mode, so a stale scroll observer cannot undo the hash", () => {
    stubMedia(true);
    window.history.replaceState(null, "", "/#projects");
    const { result } = renderHook(() => useSectionNavigator(ids));
    act(() => result.current.setActive(0));
    expect(result.current.index).toBe(2);
  });

  it("leaves wheel and keys alone while a modal dialog is open, and steps again once it closes", () => {
    stubMedia(true);
    const dialog = document.createElement("dialog");
    dialog.setAttribute("open", "");
    document.body.append(dialog);
    try {
      const { result } = renderHook(() => useSectionNavigator(ids));
      const event = wheel(300);
      // Not preventDefault'd: the modal's own scroll area keeps the wheel.
      expect(event.defaultPrevented).toBe(false);
      key("ArrowDown");
      expect(result.current.index).toBe(0);
      expect(result.current.transitioning).toBe(false);
      dialog.removeAttribute("open");
      wheel(300);
      expect(result.current.index).toBe(1);
    } finally {
      dialog.remove();
    }
  });

  it("spends the wheel on the active card stack before stepping the section", () => {
    stubMedia(true);
    window.history.replaceState(null, "", "/#projects");
    const section = document.createElement("section");
    section.setAttribute("data-active", "true");
    const stack = document.createElement("div");
    stack.setAttribute("data-scroll-stack", "");
    Object.defineProperties(stack, {
      scrollHeight: { value: 1000, configurable: true },
      clientHeight: { value: 400, configurable: true },
    });
    section.append(stack);
    document.body.append(section);
    try {
      const { result } = renderHook(() => useSectionNavigator(ids));
      wheel(300); // a flick over the title, not over the cards
      expect(stack.scrollTop).toBe(300);
      expect(result.current.index).toBe(2);
      stack.scrollTop = 600; // the cards are done
      wheel(300);
      expect(result.current.index).toBe(3);
    } finally {
      section.remove();
    }
  });
});
