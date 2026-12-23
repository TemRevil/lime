import { cleanup, render, screen } from "@testing-library/react";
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
  it("renders the whole case study with its facts and links", () => {
    render(<ProjectPage project={project} locale="en" previous={{ slug: "lime", title: "Lime" }} next={{ slug: "mint", title: "Mint" }} />);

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

    // Markdown in the description becomes elements, links included.
    expect(screen.getByText("calm").tagName).toBe("STRONG");
    expect(screen.getByRole("link", { name: "source" }).getAttribute("href")).toBe("https://example.com");

    expect(screen.getByRole("link", { name: /Live site/ }).getAttribute("href")).toBe("https://example.com");
    expect(screen.getByRole("link", { name: /Source code/ }).getAttribute("href")).toBe("https://github.com/example/talab");

    // The rail repeats the facts and offers the way back.
    expect(screen.getByText("Stack")).toBeTruthy();
    expect(screen.getAllByRole("link", { name: /All projects/ })[0].getAttribute("href")).toBe("/#projects");

    // Gallery images are named for their project and place.
    expect(screen.getByRole("img", { name: "Talab, image 1" }).getAttribute("src")).toBe("https://example.com/g1.webp");

    expect(screen.getByRole("link", { name: /Previous project/ }).getAttribute("href")).toBe("/projects/lime");
    expect(screen.getByRole("link", { name: /Next project/ }).getAttribute("href")).toBe("/projects/mint");
    expect(screen.getByRole("link", { name: "Back to the portfolio" }).getAttribute("href")).toBe("/");
  });

  it("omits every section the copy does not have", () => {
    render(
      <ProjectPage
        project={{
          ...project,
          coverUrl: null,
          details: {
            ...project.details,
            description: "",
            gallery: [],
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
    expect(screen.queryByText("The problem")).toBeNull();
    expect(screen.queryByText("Key features")).toBeNull();
    expect(screen.queryByText("Gallery")).toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.queryByRole("link", { name: /Live site/ })).toBeNull();
  });

  it("keeps the language switch on the same project when a counterpart exists", () => {
    render(<ProjectPage project={project} locale="en" languageHref="/ar/projects/talab" />);
    expect(screen.getByRole("link", { name: "العربية" }).getAttribute("href")).toBe("/ar/projects/talab");
  });

  it("keeps the Arabic chrome and links on /ar", () => {
    render(<ProjectPage project={{ ...project, details: { ...project.details, description: "", gallery: [] } }} locale="ar" />);
    expect(screen.getAllByRole("link", { name: /كل المشاريع/ })[0].getAttribute("href")).toBe("/ar#projects");
    expect(screen.getByRole("link", { name: "English" }).getAttribute("href")).toBe("/");
    expect(screen.getByText("المشكلة")).toBeTruthy();
    expect(screen.getByText("النتيجة")).toBeTruthy();
  });
});
