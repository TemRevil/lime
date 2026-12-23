import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { ProjectSummary } from "@/lib/projects/portfolio";
import { Projects } from "./Projects";

const talab: ProjectSummary = {
  id: "p1",
  slug: "talab",
  title: "Talab",
  tagline: "Orders from WhatsApp to delivery.",
  year: "2026",
  tech: ["Next.js", "Supabase"],
  coverUrl: "https://example.com/talab.webp",
  category: "web",
  status: "live",
};

const lime: ProjectSummary = {
  id: "p2",
  slug: "lime",
  title: "Lime",
  tagline: "A calm portfolio.",
  year: "2025",
  tech: ["Next.js"],
  coverUrl: null,
  category: "open-source",
  status: "mvp",
};

afterEach(cleanup);

describe("Projects", () => {
  it("makes every project a real link to its own page", () => {
    render(<Projects projects={[talab, lime]} />);
    expect(screen.getByRole("link", { name: /Talab/ }).getAttribute("href")).toBe("/projects/talab");
    expect(screen.getByRole("link", { name: /Lime/ }).getAttribute("href")).toBe("/projects/lime");
  });

  it("pops one cover out when a row is hovered or focused, and puts it away after", () => {
    const { container } = render(<Projects projects={[talab, lime]} />);
    const shot = container.querySelector("[data-shot]")!;
    expect(shot.getAttribute("data-visible")).toBe("false");

    fireEvent.focus(screen.getByRole("link", { name: /Talab/ }));
    expect(shot.getAttribute("data-visible")).toBe("true");
    expect(shot.querySelector("img")?.getAttribute("src")).toBe(talab.coverUrl);

    // No cover: the designed placeholder carries the title instead.
    fireEvent.focus(screen.getByRole("link", { name: /Lime/ }));
    expect(shot.querySelector("img")).toBeNull();
    expect(shot.textContent).toContain("Lime");

    fireEvent.blur(screen.getByRole("link", { name: /Lime/ }));
    expect(shot.getAttribute("data-visible")).toBe("false");
  });

  it("links to the Arabic pages under /ar and speaks Arabic", () => {
    render(<Projects projects={[talab, lime]} locale="ar" />);
    expect(screen.getByRole("link", { name: /Talab/ }).getAttribute("href")).toBe("/ar/projects/talab");
    expect(screen.getByText("02 مشاريع")).toBeTruthy();
  });

  it("shows the year span and a count that agrees with itself", () => {
    const { unmount } = render(<Projects projects={[talab, lime]} />);
    expect(screen.getByText("2025–2026")).toBeTruthy();
    expect(screen.getByText("02 projects")).toBeTruthy();
    unmount();

    render(<Projects projects={[talab]} />);
    expect(screen.getByText("01 project")).toBeTruthy();
  });

  it("keeps the calm empty state when nothing is published", () => {
    render(<Projects projects={[]} />);
    expect(screen.getByText("No projects published yet.")).toBeTruthy();
  });
});
