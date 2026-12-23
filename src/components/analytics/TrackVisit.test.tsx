import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const pathname = vi.fn<() => string>(() => "/");

vi.mock("next/navigation", () => ({
  usePathname: () => pathname(),
}));

import { TrackVisit } from "./TrackVisit";

const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(() =>
  Promise.resolve(new Response("{}")),
);

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  sessionStorage.clear();
  pathname.mockReturnValue("/");
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

function posted(): Array<{ url: RequestInfo | URL; body: Record<string, unknown> }> {
  return fetchMock.mock.calls.map(([url, init]) => ({
    url,
    body: JSON.parse(init?.body as string) as Record<string, unknown>,
  }));
}

describe("TrackVisit", () => {
  it("posts one visit with the path and the viewport size", () => {
    render(<TrackVisit />);
    expect(posted()).toHaveLength(1);
    expect(posted()[0].url).toBe("/api/track");
    expect(posted()[0].body.path).toBe("/");
    expect(typeof posted()[0].body.viewportWidth).toBe("number");
    expect(typeof posted()[0].body.viewportHeight).toBe("number");
  });

  it("counts a path once per tab session", () => {
    render(<TrackVisit />);
    cleanup();
    render(<TrackVisit />);
    expect(posted()).toHaveLength(1);
  });

  it("ties every page of a tab session together with one session id", () => {
    render(<TrackVisit />);
    cleanup();
    pathname.mockReturnValue("/projects/citrus");
    render(<TrackVisit />);
    const ids = posted().map((event) => event.body.sessionId);
    expect(ids).toHaveLength(2);
    expect(typeof ids[0]).toBe("string");
    expect(ids[0]).toBe(ids[1]);
  });

  it("stays quiet on the dashboard", () => {
    pathname.mockReturnValue("/dashboard/projects");
    render(<TrackVisit />);
    expect(posted()).toHaveLength(0);
  });
});
