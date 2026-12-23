import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { DayCount } from "@/lib/analytics/visits";
import { Overview, type OverviewProject } from "./Overview";

const NOW = new Date("2026-12-23T12:00:00Z");

const project = (over: Partial<OverviewProject> & { id: string }): OverviewProject => ({
  title: over.id,
  slug: over.id,
  category: "web",
  published: true,
  updated_at: "2026-12-23T09:00:00Z",
  ...over,
});

const series = (counts: number[]): DayCount[] =>
  counts.map((count, index) => ({ day: `2026-12-${String(21 + index).padStart(2, "0")}`, count }));

const base = {
  projects: [] as OverviewProject[],
  views: {} as Record<string, number>,
  viewSeries: series([0, 0, 0]),
  visitSeries: series([2, 0, 5]),
  tagCount: 4,
  visitsAvailable: true,
  now: NOW,
};

/** The text of the card that owns a label ("Project views13"). */
const stat = (label: string) => screen.getByText(label).parentElement?.textContent ?? "";

afterEach(cleanup);

describe("Overview", () => {
  it("shows the totals", () => {
    render(
      <Overview
        {...base}
        projects={[project({ id: "a" }), project({ id: "b", published: false })]}
        views={{ a: 3, b: 10 }}
      />,
    );
    expect(stat("Project views")).toContain("13");
    expect(stat("Visits · last 7 days")).toContain("7");
    expect(stat("Published")).toContain("1");
    expect(stat("Drafts")).toContain("1");
    expect(stat("Tags")).toContain("4");
  });

  it("ranks the most-viewed projects first", () => {
    render(
      <Overview
        {...base}
        projects={[project({ id: "a", title: "Alpha" }), project({ id: "b", title: "Beta" }), project({ id: "c", title: "Cedar" })]}
        views={{ a: 3, b: 9 }}
      />,
    );
    const list = screen.getByRole("list", { name: "Top projects" });
    const titles = within(list)
      .getAllByRole("listitem")
      .map((item) => item.textContent ?? "");
    expect(titles[0]).toContain("Beta");
    expect(titles[1]).toContain("Alpha");
    expect(titles[2]).toContain("Cedar");
  });

  it("asks for the migration when visits cannot be read", () => {
    render(<Overview {...base} visitSeries={series([0, 0, 0])} visitsAvailable={false} />);
    expect(screen.getByText(/Visits need the/)).toBeTruthy();
    expect(screen.getByText("visitor_events")).toBeTruthy();
  });

  it("shows a calm empty state instead of a flat chart", () => {
    render(<Overview {...base} visitSeries={series([0, 0, 0])} />);
    expect(screen.getByText("No visits yet")).toBeTruthy();
  });

  it("lists recent edits newest first with a readable age", () => {
    render(
      <Overview
        {...base}
        projects={[
          project({ id: "old", title: "Older", updated_at: "2026-12-23T09:00:00Z" }),
          project({ id: "new", title: "Newer", updated_at: "2026-12-23T11:00:00Z" }),
        ]}
      />,
    );
    const list = screen.getByRole("list", { name: "Recent activity" });
    const items = within(list).getAllByRole("listitem");
    expect(items[0].textContent).toContain("Newer");
    expect(items[0].textContent).toContain("1 h ago");
    expect(items[1].textContent).toContain("3 h ago");
  });
});
