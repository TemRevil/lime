import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  bulkDeleteProjects,
  bulkSetPublished,
  deleteProject,
  duplicateProject,
  setProjectFlags,
} from "@/app/dashboard/projects/actions";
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
  bulkSetPublished: vi.fn(),
  bulkDeleteProjects: vi.fn(),
  duplicateProject: vi.fn(),
}));

const deleteMock = vi.mocked(deleteProject);
const flagsMock = vi.mocked(setProjectFlags);
const bulkPublishMock = vi.mocked(bulkSetPublished);
const bulkDeleteMock = vi.mocked(bulkDeleteProjects);
const duplicateMock = vi.mocked(duplicateProject);

const project: Project = {
  id: "p1",
  slug: "sunfall-dash",
  title: "Sunfall Dash",
  tagline: "A dashboard for sunsets",
  summary: "",
  description: "",
  cover_url: null,
  hero_phone_image: null,
  gallery: [],
  problem_image: null,
  solution_image: null,
  mobile_screens: [],
  title_ar: "",
  tagline_ar: "",
  summary_ar: "",
  description_ar: "",
  problem_ar: "",
  solution_ar: "",
  features_ar: [],
  result_ar: "",
  category: "web",
  tech: ["Next.js", "React"],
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

const other: Project = {
  ...project,
  id: "p2",
  slug: "moon-notes",
  title: "Moon Notes",
  tagline: "Notes after dark",
  tech: ["React"],
};

/** The ⋮ button opens the row's action bar. */
function openActions(title = "Sunfall Dash") {
  fireEvent.click(screen.getByRole("button", { name: `Actions for ${title}` }));
}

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
  flagsMock.mockResolvedValue({ ok: true });
  bulkPublishMock.mockResolvedValue({ ok: true });
  bulkDeleteMock.mockResolvedValue({ ok: true });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  document.documentElement.style.overflow = "";
});

describe("ProjectList dialogs", () => {
  it("opens the edit form in a dialog on the same page, prefilled with the project", () => {
    render(<ProjectList initial={[project]} usedTags={[]} views={{}} />);

    openActions();
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));

    expect(screen.getByRole("dialog", { name: "Sunfall Dash" }).hasAttribute("open")).toBe(true);
    expect((screen.getByLabelText("Title *") as HTMLInputElement).value).toBe("Sunfall Dash");
    expect((screen.getByLabelText(/^Slug/) as HTMLInputElement).value).toBe("sunfall-dash");
    expect(document.documentElement.style.overflow).toBe("hidden");
  });

  it("closes the form dialog and gives the page back", async () => {
    render(<ProjectList initial={[project]} usedTags={[]} views={{}} />);
    openActions();
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));

    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    await waitFor(() => expect(screen.queryByLabelText("Title *")).toBeNull());
    expect(document.querySelector("dialog[open]")).toBeNull();
    expect(document.documentElement.style.overflow).toBe("");
  });

  it("asks before deleting, keeps the row on cancel, and removes it after confirming", async () => {
    render(<ProjectList initial={[project]} usedTags={[]} views={{}} />);

    openActions();
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(screen.getByRole("dialog", { name: "Delete project?" }).hasAttribute("open")).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Delete project?" })).toBeNull());
    expect(screen.getByRole("button", { name: "Sunfall Dash" })).toBeTruthy();

    openActions();
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete project" }));

    await waitFor(() => expect(deleteMock).toHaveBeenCalledWith("p1"));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Sunfall Dash" })).toBeNull());
    expect(screen.getByText("Deleted “Sunfall Dash”.")).toBeTruthy();
  });

  it("offers view, edit and the project's own links in the row actions", () => {
    const linked: Project = {
      ...project,
      repo_url: "https://github.com/example/sunfall",
      live_url: "https://sunfall.example",
    };
    render(<ProjectList initial={[linked]} usedTags={[]} views={{}} />);

    openActions();
    expect(screen.getByRole("link", { name: "View" }).getAttribute("href")).toBe("/projects/sunfall-dash");
    expect(screen.getByRole("button", { name: "Edit" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "View Code" }).getAttribute("href")).toBe(
      "https://github.com/example/sunfall",
    );
    expect(screen.getByRole("link", { name: "Visit Live" }).getAttribute("href")).toBe("https://sunfall.example");
    expect(screen.getByRole("button", { name: "Remove" })).toBeTruthy();
  });

  it("disables the code and live actions when the project has no links", () => {
    render(<ProjectList initial={[project]} usedTags={[]} views={{}} />);

    openActions();
    expect(screen.getByRole("button", { name: "View Code" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("button", { name: "Visit Live" }).hasAttribute("disabled")).toBe(true);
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

  it("filters rows with the search field", () => {
    render(<ProjectList initial={[project, other]} usedTags={[]} views={{}} />);
    expect(screen.getByRole("button", { name: "Moon Notes" })).toBeTruthy();

    fireEvent.change(screen.getByRole("searchbox", { name: "Search projects" }), {
      target: { value: "sunset" },
    });

    expect(screen.getByRole("button", { name: "Sunfall Dash" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Moon Notes" })).toBeNull();
  });

  it("shows a way back when nothing matches", () => {
    render(<ProjectList initial={[project]} usedTags={[]} views={{}} />);

    fireEvent.change(screen.getByRole("searchbox", { name: "Search projects" }), {
      target: { value: "zzz" },
    });
    expect(screen.getByText("No matches")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.getByRole("button", { name: "Sunfall Dash" })).toBeTruthy();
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

describe("ProjectList productivity", () => {
  it("filters to drafts", () => {
    render(<ProjectList initial={[project, { ...other, published: true }]} usedTags={[]} views={{}} />);

    fireEvent.click(screen.getByRole("button", { name: "Drafts (1)" }));
    expect(screen.getByRole("button", { name: "Sunfall Dash" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Moon Notes" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Published (1)" }));
    expect(screen.queryByRole("button", { name: "Sunfall Dash" })).toBeNull();
    expect(screen.getByRole("button", { name: "Moon Notes" })).toBeTruthy();
  });

  it("publishes a row from the table without opening the form", async () => {
    render(<ProjectList initial={[project]} usedTags={[]} views={{}} />);

    fireEvent.click(screen.getByRole("button", { name: "Publish Sunfall Dash" }));
    await waitFor(() => expect(flagsMock).toHaveBeenCalledWith("p1", { published: true }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Unpublish Sunfall Dash" })).toBeTruthy());
  });

  it("publishes every selected project at once", async () => {
    render(<ProjectList initial={[project, other]} usedTags={[]} views={{}} />);

    fireEvent.click(screen.getByRole("checkbox", { name: "Select Sunfall Dash" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Moon Notes" }));
    expect(screen.getByText("2 selected")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Publish selected" }));
    await waitFor(() => expect(bulkPublishMock).toHaveBeenCalledWith(["p1", "p2"], true));
  });

  it("asks once more before deleting the selection", async () => {
    render(<ProjectList initial={[project, other]} usedTags={[]} views={{}} />);

    fireEvent.click(screen.getByRole("checkbox", { name: "Select Sunfall Dash" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete selected" }));
    expect(bulkDeleteMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }));
    await waitFor(() => expect(bulkDeleteMock).toHaveBeenCalledWith(["p1"]));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Sunfall Dash" })).toBeNull());
    expect(screen.getByRole("button", { name: "Moon Notes" })).toBeTruthy();
  });

  it("duplicates a project as a new draft", async () => {
    duplicateMock.mockResolvedValue({
      ok: true,
      project: { ...project, id: "p3", slug: "sunfall-dash-copy", title: "Sunfall Dash (copy)" },
    });
    render(<ProjectList initial={[project]} usedTags={[]} views={{}} />);

    openActions();
    fireEvent.click(screen.getByRole("button", { name: "Duplicate" }));

    await waitFor(() => expect(duplicateMock).toHaveBeenCalledWith("p1"));
    await waitFor(() => expect(screen.getByRole("button", { name: "Sunfall Dash (copy)" })).toBeTruthy());
  });
});
