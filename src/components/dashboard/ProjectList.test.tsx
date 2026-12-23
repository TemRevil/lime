import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { deleteProject } from "@/app/dashboard/projects/actions";
import type { Project } from "@/lib/projects/schema";
import { ProjectList } from "./ProjectList";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/app/dashboard/projects/actions", () => ({
  createProject: vi.fn(),
  updateProject: vi.fn(),
  uploadProjectImage: vi.fn(),
  deleteProject: vi.fn(),
  reorderProjects: vi.fn(),
  setProjectFlags: vi.fn(),
}));

const deleteMock = vi.mocked(deleteProject);

const project: Project = {
  id: "p1",
  slug: "sunfall-dash",
  title: "Sunfall Dash",
  tagline: "A dashboard for sunsets",
  description: "",
  cover_url: null,
  gallery: [],
  mobile_screens: [],
  category: "web",
  tech: ["Next.js"],
  status: "mvp",
  live_url: null,
  repo_url: null,
  role: "",
  year: "",
  problem: "",
  solution: "",
  features: [],
  result: "",
  learnings: "",
  featured: false,
  published: false,
  sort_order: 0,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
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

beforeEach(() => {
  deleteMock.mockResolvedValue({ ok: true });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  document.documentElement.style.overflow = "";
});

describe("ProjectList dialogs", () => {
  it("opens the edit form in a dialog on the same page, prefilled with the project", () => {
    render(<ProjectList initial={[project]} usedTags={[]} views={{}} />);

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));

    expect(screen.getByRole("dialog", { name: "Sunfall Dash" }).hasAttribute("open")).toBe(true);
    expect((screen.getByLabelText(/^Title/) as HTMLInputElement).value).toBe("Sunfall Dash");
    expect((screen.getByLabelText(/^Slug/) as HTMLInputElement).value).toBe("sunfall-dash");
    expect(document.documentElement.style.overflow).toBe("hidden");
  });

  it("closes the form dialog and gives the page back", async () => {
    render(<ProjectList initial={[project]} usedTags={[]} views={{}} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));

    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    await waitFor(() => expect(screen.queryByLabelText(/^Title/)).toBeNull());
    expect(document.querySelector("dialog[open]")).toBeNull();
    expect(document.documentElement.style.overflow).toBe("");
  });

  it("asks before deleting, keeps the row on cancel, and removes it after confirming", async () => {
    render(<ProjectList initial={[project]} usedTags={[]} views={{}} />);

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByRole("dialog", { name: "Delete project?" }).hasAttribute("open")).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Delete project?" })).toBeNull());
    expect(screen.getByRole("button", { name: "Sunfall Dash" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete project" }));

    await waitFor(() => expect(deleteMock).toHaveBeenCalledWith("p1"));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Sunfall Dash" })).toBeNull());
    expect(screen.getByText("Deleted “Sunfall Dash”.")).toBeTruthy();
  });
});

describe("ProjectList table", () => {
  it("starts on the table and shows each project's total views", () => {
    render(<ProjectList initial={[project]} usedTags={[]} views={{ p1: 1234 }} />);

    expect(screen.getByRole("table", { name: "Projects" })).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Views" })).toBeTruthy();
    expect(screen.getByText("1,234")).toBeTruthy();
  });

  it("shows zero views for a project with no rows yet", () => {
    render(<ProjectList initial={[project]} usedTags={[]} views={{}} />);

    expect(screen.getByText("0")).toBeTruthy();
  });

  it("switches between the table and the card grid", () => {
    render(<ProjectList initial={[project]} usedTags={[]} views={{}} />);

    fireEvent.click(screen.getByRole("button", { name: "Cards" }));
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByRole("list", { name: "Projects" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Table" }));
    expect(screen.getByRole("table", { name: "Projects" })).toBeTruthy();
  });
});
