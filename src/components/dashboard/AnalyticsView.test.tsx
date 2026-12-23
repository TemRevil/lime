import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AnalyticsView, type AnalyticsRow } from "./AnalyticsView";

const row = (over: Partial<AnalyticsRow> & { id: string; title: string }): AnalyticsRow => ({
  project: { id: over.id, title: over.title, published: true },
  current: 0,
  previous: 0,
  series: [],
  ...over,
});

afterEach(cleanup);

describe("AnalyticsView", () => {
  it("shows the range switch and each project's views and change", () => {
    render(
      <AnalyticsView
        days={30}
        rows={[row({ id: "a", title: "Alpha", current: 12, previous: 10, series: [0, 5, 7] })]}
      />,
    );
    expect(screen.getByRole("heading", { name: "Analytics" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "30 days" }).getAttribute("aria-current")).toBe("true");
    expect(screen.getByRole("link", { name: "7 days" }).getAttribute("aria-current")).toBeNull();
    expect(screen.getByText("Alpha")).toBeTruthy();
    expect(screen.getByText("12")).toBeTruthy();
    expect(screen.getByText("+20%")).toBeTruthy();
  });

  it("says new when there was nothing before", () => {
    render(<AnalyticsView days={7} rows={[row({ id: "a", title: "Alpha", current: 5, previous: 0 })]} />);
    expect(screen.getByText("new")).toBeTruthy();
  });

  it("marks a draft and is calm with no views yet", () => {
    render(
      <AnalyticsView
        days={7}
        rows={[row({ id: "a", title: "Alpha", project: { id: "a", title: "Alpha", published: false } })]}
      />,
    );
    expect(screen.getByText("Draft")).toBeTruthy();
    cleanup();
    render(<AnalyticsView days={7} rows={[]} />);
    expect(screen.getByText("No views in this range yet.")).toBeTruthy();
  });
});
