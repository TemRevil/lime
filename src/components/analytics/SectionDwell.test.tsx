import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

import { SectionDwell } from "./SectionDwell";

const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(() =>
  Promise.resolve(new Response("{}")),
);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-23T12:00:00Z"));
  vi.stubGlobal("fetch", fetchMock);
  sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

function posted(): Array<{ url: RequestInfo | URL; body: Record<string, unknown> }> {
  return fetchMock.mock.calls.map(([url, init]) => ({
    url,
    body: JSON.parse(init?.body as string) as Record<string, unknown>,
  }));
}

function leave(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe("SectionDwell", () => {
  it("sends the time a section stayed on screen when the next one opens", () => {
    const { rerender } = render(<SectionDwell section="about" />);
    leave(5000);
    rerender(<SectionDwell section="stack" />);
    expect(posted()).toHaveLength(1);
    expect(posted()[0].url).toBe("/api/track");
    expect(posted()[0].body).toEqual(
      expect.objectContaining({ kind: "section", section: "about", dwellMs: 5000, path: "/" }),
    );
  });

  it("does not count the loader (no section yet)", () => {
    const { rerender } = render(<SectionDwell section={null} />);
    leave(3000);
    rerender(<SectionDwell section="about" />);
    expect(posted()).toHaveLength(0);
  });

  it("sends the last section when the page goes away", () => {
    render(<SectionDwell section="developer" />);
    leave(2000);
    cleanup();
    expect(posted()).toHaveLength(1);
    expect(posted()[0].body).toEqual(expect.objectContaining({ section: "developer", dwellMs: 2000 }));
  });

  it("ignores a section that only flashed by", () => {
    const { rerender } = render(<SectionDwell section="about" />);
    leave(100);
    rerender(<SectionDwell section="stack" />);
    expect(posted()).toHaveLength(0);
  });
});
