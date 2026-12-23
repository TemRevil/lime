import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { AudienceRow } from "@/lib/analytics/audience";
import { AudienceView } from "./AudienceView";

const row = (over: Partial<AudienceRow>): AudienceRow => ({
  path: "/",
  lang: "en",
  country: null,
  viewport_width: null,
  viewport_height: null,
  section: null,
  dwell_ms: null,
  session_id: null,
  created_at: "2026-12-23T10:00:00Z",
  ...over,
});

const rows: AudienceRow[] = [
  row({ lang: "en", country: "MA", viewport_width: 1440, session_id: "s1" }),
  row({ path: "/ar", lang: "ar", country: "MA", viewport_width: 390, session_id: "s2", created_at: "2026-12-23T10:01:00Z" }),
  row({ lang: "en", country: "FR", viewport_width: 800, session_id: "s2", created_at: "2026-12-23T10:02:00Z" }),
  row({ section: "about", dwell_ms: 5000, session_id: "s1", created_at: "2026-12-23T10:00:30Z" }),
];

const panel = (name: string) => within(screen.getByRole("region", { name }));

afterEach(cleanup);

describe("AudienceView", () => {
  it("shows the audience of the window", () => {
    render(<AudienceView rows={rows} />);
    expect(screen.getByRole("heading", { name: "Audience" })).toBeTruthy();
    expect(panel("Languages").getByText("Arabic")).toBeTruthy();
    expect(panel("Countries").getByText("MA")).toBeTruthy();
    expect(panel("Screen sizes").getByText("Phone")).toBeTruthy();
    expect(panel("Screen sizes").getByText("Desktop")).toBeTruthy();
    expect(panel("Sections").getByText("about")).toBeTruthy();
    expect(panel("Sections").getByText("5 s")).toBeTruthy();
  });

  it("shows a visitor's events in order", () => {
    render(<AudienceView rows={rows} />);
    const sessions = screen.getByRole("region", { name: "Visitor sessions" });
    expect(within(sessions).getByText("Opened /ar")).toBeTruthy();
    expect(within(sessions).getByText("about · 5 s")).toBeTruthy();
  });

  it("is calm with nothing to show", () => {
    render(<AudienceView rows={[]} />);
    expect(screen.getByText("No visits in this window yet.")).toBeTruthy();
  });
});
