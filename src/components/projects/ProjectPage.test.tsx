import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { ProjectPageModel } from "@/lib/projects/portfolio";
import { ProjectPage } from "./ProjectPage";

const project: ProjectPageModel = {
  id: "p1",
  slug: "talab",
  title: "Talab",
  tagline: "Orders from WhatsApp to delivery.",
  year: "2026",
  tech: ["Next.js", "Supabase"],
  coverUrl: "https://example.com/cover.webp",
  category: "web",
  status: "live",
  details: {
    description: "## Overview\n\nA **calm** desk with [source](https://example.com).",
    gallery: ["https://example.com/g1.webp", "https://example.com/g2.webp"],
    mobileScreens: [{ url: "https://example.com/phone.webp", caption: "The orders list" }],
    liveUrl: "https://example.com",
    repoUrl: "https://github.com/example/talab",
    role: "Designer & developer",
    problem: "Messages were the database.",
    solution: "One order, one home.",
    features: ["Paste to capture", "Keyboard flow"],
    result: "Every order has an id now.",
    learnings: "Design around the habit.",
  },
};

afterEach(cleanup);

describe("ProjectPage", () => {
  it("renders the whole case study as chapters with its links and counters", () => {
    render(
      <ProjectPage
        project={project}
        locale="en"
        previous={{ slug: "lime", title: "Lime", coverUrl: null }}
        next={{ slug: "mint", title: "Mint", coverUrl: "https://example.com/mint.webp" }}
        position={3}
        total={15}
      />,
    );

    expect(screen.getByRole("heading", { level: 1, name: "Talab" })).toBeTruthy();
    for (const text of [
      "Orders from WhatsApp to delivery.",
      "Designer & developer",
      "The problem",
      "Messages were the database.",
      "The solution",
      "One order, one home.",
      "Key features",
      "Paste to capture",
      "The result",
      "Every order has an id now.",
      "What I learned",
      "Design around the habit.",
      "Overview",
    ]) {
      expect(screen.getAllByText(text).length).toBeGreaterThan(0);
    }

    // Each chapter's statement is a heading, in the reference page's voice.
    for (const heading of [
      "What wasn't working",
      "What I built",
      "What I took away",
      "Under the hood",
      "In your pocket",
      "From inside the product",
    ]) {
      expect(screen.getByRole("heading", { level: 2, name: heading })).toBeTruthy();
    }

    // Markdown in the description becomes elements, links included.
    expect(screen.getByText("calm").tagName).toBe("STRONG");
    expect(screen.getByRole("link", { name: "source" }).getAttribute("href")).toBe("https://example.com");

    expect(screen.getByRole("link", { name: /Live site/ }).getAttribute("href")).toBe("https://example.com");
    expect(screen.getByText("example.com")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Source code/ }).getAttribute("href")).toBe(
      "https://github.com/example/talab",
    );

    // The anchor list jumps into the same chapters.
    const toc = screen.getByRole("navigation", { name: "On this page" });
    expect(within(toc).getByRole("link", { name: /The problem/ }).getAttribute("href")).toBe("#problem");
    expect(within(toc).getByRole("link", { name: /Stack/ }).getAttribute("href")).toBe("#stack");

    // The project bar counts the place and links both neighbours.
    expect(screen.getByText("Project 3 of 15")).toBeTruthy();
    expect(screen.getByText("03 / 15")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Previous project/ }).getAttribute("href")).toBe("/projects/lime");
    const nextLinks = screen.getAllByRole("link", { name: /Next project/ });
    expect(nextLinks.map((link) => link.getAttribute("href"))).toEqual(["/projects/mint", "/projects/mint"]);

    // Stack, phone strip and screens come from their fields.
    expect(screen.getByText("2 tools")).toBeTruthy();
    expect(screen.getByRole("img", { name: "The orders list" }).getAttribute("src")).toBe(
      "https://example.com/phone.webp",
    );
    expect(screen.getByText("2 screens")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Talab, image 1" }).getAttribute("src")).toBe(
      "https://example.com/g1.webp",
    );

    expect(screen.getByRole("link", { name: "Back to the portfolio" }).getAttribute("href")).toBe("/");
  });

  it("omits every chapter the copy does not have", () => {
    render(
      <ProjectPage
        project={{
          ...project,
          coverUrl: null,
          details: {
            ...project.details,
            description: "",
            gallery: [],
            mobileScreens: [],
            liveUrl: null,
            repoUrl: null,
            role: "",
            problem: "",
            solution: "",
            features: [],
            result: "",
            learnings: "",
          },
        }}
        locale="en"
      />,
    );
    expect(screen.queryByRole("navigation", { name: "On this page" })).toBeNull();
    expect(screen.queryByText("The problem")).toBeNull();
    expect(screen.queryByText("Key features")).toBeNull();
    expect(screen.queryByRole("heading", { name: "From inside the product" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "In your pocket" })).toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.queryByRole("link", { name: /Live site/ })).toBeNull();
  });

  it("keeps the language switch on the same project when a counterpart exists", () => {
    render(<ProjectPage project={project} locale="en" languageHref="/ar/projects/talab" />);
    expect(screen.getByRole("link", { name: "العربية" }).getAttribute("href")).toBe("/ar/projects/talab");
  });

  it("keeps the Arabic chrome and links on /ar", () => {
    render(
      <ProjectPage
        project={{ ...project, details: { ...project.details, description: "", gallery: [], mobileScreens: [] } }}
        locale="ar"
      />,
    );
    expect(screen.getAllByRole("link", { name: /كل المشاريع/ })[0].getAttribute("href")).toBe("/ar#projects");
    expect(screen.getByRole("link", { name: "English" }).getAttribute("href")).toBe("/");
    expect(screen.getAllByText("المشكلة").length).toBeGreaterThan(0);
    expect(screen.getAllByText("النتيجة").length).toBeGreaterThan(0);
  });
});
