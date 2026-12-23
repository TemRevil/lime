import { beforeEach, describe, expect, it } from "vitest";
import { tabSessionId } from "./session";

beforeEach(() => {
  sessionStorage.clear();
});

describe("tabSessionId", () => {
  it("reuses one id for the whole tab session", () => {
    const first = tabSessionId();
    expect(first).toMatch(/^[a-z0-9-]{8,64}$/i);
    expect(tabSessionId()).toBe(first);
  });

  it("starts a new id after the session storage is gone", () => {
    const first = tabSessionId();
    sessionStorage.clear();
    expect(tabSessionId()).not.toBe(first);
  });
});
