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
    summary: "A calm desk for WhatsApp orders, from first message to delivery.",
    heroPhoneImage: "https://example.com/hero-phone.webp",
    description: "## Overview\n\nA **calm** desk with [source](https://example.com).",
    gallery: [
      { url: "https://example.com/g1.webp", caption: "The daily board" },
      { url: "https://example.com/g2.webp", caption: "" },
    ],
    problemImage: "https://example.com/problem.webp",
    solutionImage: "https://example.com/solution.webp",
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
        next={{
          slug: "mint",
          title: "Mint",
          coverUrl: "https://example.com/mint.webp",
          tagline: "A calm app.",
          category: "mobile",
          position: 4,
        }}
        position={3}
        total={15}
      />,
    );

    expect(screen.getByRole("heading", { level: 1, name: /Talab/ })).toBeTruthy();
    for (const text of [
      "A calm desk for WhatsApp orders, from first message to delivery.",
      "Challenge",
      "Messages were the database.",
      "Solution",
      "One order, one home.",
      "Overview",
    ]) {
      expect(screen.getAllByText(text).length).toBeGreaterThan(0);
    }
    // The tagline rides inside the <h1> after the project name (word by word).
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(
      "Talab – Orders from WhatsApp to delivery.",
    );

    // Features, the result line, the role kicker and the repo link stay in the
    // data but no longer render: the page is the reference's six chapters only.
    for (const text of ["Designer & developer", "Key features", "Paste to capture", "Keyboard flow", "Every order has an id now."]) {
      expect(screen.queryByText(text)).toBeNull();
    }
    expect(screen.queryByRole("link", { name: /Source code/ })).toBeNull();

    // Each chapter's heading is a heading, in the reference page's voice.
    for (const heading of [
      "What wasn't working",
      "What I built",
      "In your pocket",
      "Stack",
      "From inside the product",
    ]) {
      expect(screen.getByRole("heading", { level: 2, name: heading })).toBeTruthy();
    }

    // Markdown in the description becomes elements, links included.
    expect(screen.getByText("calm").tagName).toBe("STRONG");
    expect(screen.getByRole("link", { name: "source" }).getAttribute("href")).toBe("https://example.com");

    expect(screen.getByRole("link", { name: /live site/i }).getAttribute("href")).toBe("https://example.com");
    // The live domain sits in the hero shot's address pill.
    expect(screen.getByText("example.com")).toBeTruthy();

    // The anchor list jumps into the same six chapters, in the reference order.
    const toc = screen.getByRole("navigation", { name: "On this page" });
    expect(within(toc).getByRole("link", { name: /Challenge/ }).getAttribute("href")).toBe("#problem");
    expect(within(toc).getByRole("link", { name: /Stack/ }).getAttribute("href")).toBe("#stack");
    expect(within(toc).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "#overview",
      "#problem",
      "#solution",
      "#mobile",
      "#stack",
      "#screens",
    ]);

    // The result closes the solution; learnings stay in the data but off the page.
    expect(screen.queryByText("Design around the habit.")).toBeNull();
    expect(screen.queryByText("What I learned")).toBeNull();

    // Per-chapter screenshots sit inside their chapters.
    expect(screen.getByRole("img", { name: /the problem, in the product/ }).getAttribute("src")).toBe(
      "https://example.com/problem.webp",
    );
    expect(screen.getByRole("img", { name: /the solution, in the product/ }).getAttribute("src")).toBe(
      "https://example.com/solution.webp",
    );
    expect(screen.getByText(/The daily board/)).toBeTruthy();

    // The next card carries its reference meta line.
    expect(screen.getByText(/Next case study · 04 · Mobile/)).toBeTruthy();
    expect(screen.getByText("A calm app.")).toBeTruthy();

    // The project bar counts the place and links both neighbours.
    expect(screen.getByText("Project 3 of 15")).toBeTruthy();
    expect(screen.getByText("03 / 15")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Previous project/ }).getAttribute("href")).toBe("/projects/lime");
    const nextLinks = screen.getAllByRole("link", { name: /Next (project|case study)/ });
    expect(nextLinks.map((link) => link.getAttribute("href"))).toEqual(["/projects/mint", "/projects/mint"]);

    // Stack, phone strip and screens come from their fields.
    // The stack count is the padded numeral (the reel's slide number is also "02").
    expect(screen.getAllByText("02").length).toBeGreaterThan(0);
    expect(screen.getByRole("img", { name: "The orders list" }).getAttribute("src")).toBe(
      "https://example.com/phone.webp",
    );
    expect(screen.getByText("01 / 02")).toBeTruthy();
    expect(screen.getByRole("img", { name: /on a phone/ }).getAttribute("src")).toBe(
      "https://example.com/hero-phone.webp",
    );
    expect(screen.getByRole("img", { name: "The daily board" }).getAttribute("src")).toBe(
      "https://example.com/g1.webp",
    );
    expect(screen.getByRole("img", { name: "Talab, image 2" }).getAttribute("src")).toBe(
      "https://example.com/g2.webp",
    );

    // Screenshots zoom: every split, phone and reel picture is an enlarge button.
    expect(screen.getAllByRole("button", { name: /Enlarge:/ }).length).toBeGreaterThanOrEqual(4);
    expect(screen.getByRole("button", { name: /Enlarge: The daily board/ })).toBeTruthy();
    // The reel carries its region label and prev/next controls.
    expect(screen.getByRole("region", { name: "Product screens, scroll horizontally" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Previous screen" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Next screen" })).toBeTruthy();

    // No footer after the next band: the reference page ends there.
    expect(screen.queryByRole("link", { name: "Back to the portfolio" })).toBeNull();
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
            summary: "",
            heroPhoneImage: null,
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
    expect(screen.queryByText("Challenge")).toBeNull();
    expect(screen.queryByText("Key features")).toBeNull();
    expect(screen.queryByRole("heading", { name: "From inside the product" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "In your pocket" })).toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.queryByRole("link", { name: /live site/i })).toBeNull();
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
    expect(screen.getAllByText("التحدي").length).toBeGreaterThan(0);
    // Six chapters only: no result/learnings chapter headings in Arabic either.
    expect(screen.queryByText("النتيجة")).toBeNull();
    expect(screen.queryByText("ما تعلّمته")).toBeNull();
  });

  it("omits reel navigation when there is only one screen", () => {
    render(
      <ProjectPage
        project={{ ...project, details: { ...project.details, gallery: [project.details.gallery[0]] } }}
        locale="en"
      />,
    );
    expect(screen.queryByRole("button", { name: "Previous screen" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Next screen" })).toBeNull();
    expect(screen.getByText("01 / 01")).toBeTruthy();
  });
});
