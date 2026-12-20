import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { ProjectCard } from "@/lib/projects/portfolio";
import { ProjectModal } from "./ProjectModal";

const project: ProjectCard = {
  id: "p1",
  title: "Lime Portfolio",
  tagline: "A calm one-page portfolio.",
  year: "2026",
  tech: ["Next.js", "Supabase"],
  coverUrl: "https://example.com/cover.webp",
  details: {
    category: "web",
    status: "live",
    description: "## Overview\n\nA **calm** page with [source](https://example.com).",
    gallery: ["https://example.com/g1.webp", "https://example.com/g2.webp"],
    liveUrl: "https://example.com",
    repoUrl: "https://github.com/example/lime",
    role: "Designer & developer",
    problem: "Too many templates.",
    solution: "One calm page.",
    features: ["Water transitions", "Dashboard"],
    learnings: "Ship small.",
  },
};

beforeAll(() => {
  // jsdom may not implement the modal dialog methods; a minimal open/close is enough here.
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    };
  }
  if (!HTMLDialogElement.prototype.close) {
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.removeAttribute("open");
    };
  }
});

afterEach(() => {
  cleanup();
  document.documentElement.style.overflow = "";
});describe("ProjectModal", () => {
  it("opens as a modal dialog and shows the project's full details", () => {
    render(<ProjectModal project={project} locale="en" onClose={() => undefined} />);

    const dialog = screen.getByRole("dialog", { name: "Lime Portfolio" });
    expect(dialog.hasAttribute("open")).toBe(true);
    expect(dialog.parentElement).toBe(document.body);

    for (const text of [
      "Lime Portfolio",
      "A calm one-page portfolio.",
      "Next.js",
      "Supabase",
      "Live site",
      "Source code",
      "The problem",
      "Too many templates.",
      "The solution",
      "One calm page.",
      "Key features",
      "Water transitions",
      "What I learned",
      "Ship small.",
      "Overview",
    ]) {
      expect(screen.getByText(text)).toBeTruthy();
    }

    // Markdown in the description is rendered as elements, links included.
    expect(screen.getByText("calm").tagName).toBe("STRONG");
    const source = screen.getByRole("link", { name: "source" });
    expect(source.getAttribute("href")).toBe("https://example.com");
    expect(source.getAttribute("rel")).toBe("noopener noreferrer");

    expect(screen.getByRole("link", { name: /Live site/ }).getAttribute("href")).toBe("https://example.com");
    expect(screen.getByRole("link", { name: /Source code/ }).getAttribute("href")).toBe("https://github.com/example/lime");
    expect(screen.getAllByRole("img").map((img) => img.getAttribute("alt"))).toEqual([
      "Preview of Lime Portfolio",
      "Lime Portfolio, image 1",
      "Lime Portfolio, image 2",
    ]);

    // Page scroll is locked while the modal is open.
    expect(document.documentElement.style.overflow).toBe("hidden");
  });

  it("closes from the close button and from a click on the backdrop, and unlocks scroll on unmount", () => {
    const onClose = vi.fn();
    const { unmount } = render(<ProjectModal project={project} locale="en" onClose={onClose} />);
    const dialog = screen.getByRole("dialog");

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);

    // A click inside the panel must not close it; only the dialog (backdrop) itself does.
    fireEvent.click(screen.getByText("Lime Portfolio"));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(2);

    unmount();
    expect(document.documentElement.style.overflow).toBe("");
  });

  it("closes on Escape via the dialog's cancel event", () => {
    const onClose = vi.fn();
    render(<ProjectModal project={project} locale="en" onClose={onClose} />);
    const dialog = screen.getByRole("dialog");
    const cancel = new Event("cancel", { bubbles: true, cancelable: true });
    fireEvent(dialog, cancel);
    expect(cancel.defaultPrevented).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("returns focus to the card that opened it when it closes", () => {
    const trigger = document.createElement("button");
    trigger.textContent = "Card";
    document.body.append(trigger);
    trigger.focus();
    expect(document.activeElement).toBe(trigger);

    const { unmount } = render(<ProjectModal project={project} locale="en" onClose={() => undefined} />);
    // Initial focus goes to the modal's scroll area, not the trigger behind it.
    expect(document.activeElement).not.toBe(trigger);
    expect(document.activeElement?.closest("dialog")).not.toBeNull();

    unmount();
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });

  it("omits empty optional sections", () => {
    render(
      <ProjectModal
        project={{
          ...project,
          coverUrl: null,
          details: {
            ...project.details!,
            description: "",
            gallery: [],
            liveUrl: null,
            repoUrl: null,
            role: "",
            problem: "",
            solution: "",
            features: [],
            learnings: "",
          },
        }}
        locale="en"
        onClose={() => undefined}
      />,
    );
    expect(screen.queryByText("The problem")).toBeNull();
    expect(screen.queryByText("Key features")).toBeNull();
    expect(screen.queryByText("Gallery")).toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
  });
});
