import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createProject, listProjectImages, uploadProjectImage } from "@/app/dashboard/projects/actions";
import { emptyProjectInput, type Project, type ProjectInput } from "@/lib/projects/schema";
import { ProjectForm } from "./ProjectForm";

vi.mock("@/app/dashboard/projects/actions", () => ({
  createProject: vi.fn(),
  updateProject: vi.fn(),
  uploadProjectImage: vi.fn(),
  listProjectImages: vi.fn(),
}));

const uploadMock = vi.mocked(uploadProjectImage);
const createMock = vi.mocked(createProject);
const libraryMock = vi.mocked(listProjectImages);

const base: ProjectInput = {
  ...emptyProjectInput,
  title: "Lime Portfolio",
  slug: "lime-portfolio",
  tagline: "A calm portfolio that moves like water",
  tech: ["Next.js"],
};

const image = (name: string) => new File(["image"], name, { type: "image/png" });

function renderForm(overrides: Partial<ProjectInput> = {}) {
  return render(<ProjectForm initial={{ ...base, ...overrides }} usedTags={[]} />);
}

beforeEach(() => {
  let n = 0;
  uploadMock.mockImplementation(async () => ({ ok: true, url: `https://cdn.example/${++n}.webp` }));
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ProjectForm media", () => {
  it("reuses an uploaded image from the media library as the cover", async () => {
    libraryMock.mockResolvedValue({
      ok: true,
      images: [{ url: "https://cdn.example/lib-1.webp", name: "lib-1.webp" }],
    });
    renderForm();

    fireEvent.click(screen.getByRole("button", { name: "Choose cover from library" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Use lib-1.webp" })).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Use lib-1.webp" }));

    expect(screen.getByAltText(/Cover preview/).getAttribute("src")).toBe("https://cdn.example/lib-1.webp");
  });

  it("adds a gallery image from the media library", async () => {
    libraryMock.mockResolvedValue({
      ok: true,
      images: [{ url: "https://cdn.example/lib-1.webp", name: "lib-1.webp" }],
    });
    renderForm();

    fireEvent.click(screen.getByRole("button", { name: "Add gallery images from library" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Use lib-1.webp" })).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Use lib-1.webp" }));

    await waitFor(() => expect(screen.getAllByRole("img", { name: /^Gallery image / })).toHaveLength(1));
  });

  it("uploads gallery images one at a time and silently skips files beyond the 12 image cap", async () => {
    renderForm();
    const input = screen.getByLabelText("Choose gallery images") as HTMLInputElement;
    const files = Array.from({ length: 14 }, (_, i) => image(`shot-${i + 1}.png`));

    fireEvent.change(input, { target: { files } });

    await waitFor(() => {
      expect(screen.getAllByRole("button", { name: /^Remove image / })).toHaveLength(12);
    });
    expect(uploadMock).toHaveBeenCalledTimes(12);
    expect(input.value).toBe("");
    expect(screen.getByLabelText("12 of 12 gallery images").textContent).toBe("12 / 12");
    expect(screen.queryByRole("button", { name: /Add gallery images/ })).toBeNull();
    expect(screen.getByText(/Gallery is full/)).toBeTruthy();
    expect(screen.getByText(/2 images skipped — the gallery holds up to 12/)).toBeTruthy();
  });

  it("skips non-image files with an inline error while keeping valid uploads", async () => {
    renderForm();
    const pdf = new File(["pdf"], "notes.pdf", { type: "application/pdf" });
    fireEvent.change(screen.getByLabelText("Choose gallery images"), {
      target: { files: [pdf, image("valid.png")] },
    });

    await waitFor(() => {
      expect(screen.getAllByRole("button", { name: /^Remove image / })).toHaveLength(1);
    });
    expect(uploadMock).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert").textContent).toMatch(/“notes\.pdf” is not an image and was skipped/);
  });

  it("reorders and removes gallery images from visible action buttons and keeps focus in the grid", async () => {
    renderForm({
      gallery: [
        { url: "https://cdn.example/1.webp", caption: "" },
        { url: "https://cdn.example/2.webp", caption: "" },
        { url: "https://cdn.example/3.webp", caption: "" },
      ],
    });

    fireEvent.click(screen.getByRole("button", { name: "Move image 2 earlier" }));
    await waitFor(() => {
      expect(screen.getByAltText("Gallery image 1").getAttribute("src")).toBe("https://cdn.example/2.webp");
    });
    expect(screen.getByAltText("Gallery image 2").getAttribute("src")).toBe("https://cdn.example/1.webp");
    expect(screen.getByRole("button", { name: "Move image 1 earlier" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("button", { name: "Move image 3 later" }).hasAttribute("disabled")).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Remove image 2" }));
    await waitFor(() => {
      expect(screen.getAllByRole("img", { name: /^Gallery image / })).toHaveLength(2);
    });
    expect(screen.getByAltText("Gallery image 1").getAttribute("src")).toBe("https://cdn.example/2.webp");
    expect(screen.getByAltText("Gallery image 2").getAttribute("src")).toBe("https://cdn.example/3.webp");
    // The page outline in the preview follows the same chapters as the public page.
    const outline = screen.getByRole("list", { name: "Project page chapters" });
    expect(within(outline).getByText("Screens").closest("li")?.getAttribute("data-filled")).toBe("true");
    expect(within(outline).getByText("Phone app").closest("li")?.getAttribute("data-filled")).toBe("false");
  });

  it("caps phone screenshots at five and says which list is full", async () => {
    renderForm();
    const input = screen.getByLabelText("Choose phone screenshots") as HTMLInputElement;
    const files = Array.from({ length: 8 }, (_, i) => image(`phone-${i + 1}.png`));

    fireEvent.change(input, { target: { files } });

    await waitFor(() => {
      expect(screen.getAllByRole("button", { name: /^Remove phone screen / })).toHaveLength(5);
    });
    expect(uploadMock).toHaveBeenCalledTimes(5);
    expect(screen.getByLabelText("5 of 5 phone screens").textContent).toBe("5 / 5");
    expect(screen.getByText(/3 images skipped — the phone strip holds up to 5/)).toBeTruthy();
  });

  it("uploads phone screenshots, keeps their captions through a reorder, and removes them", async () => {
    renderForm();
    const input = screen.getByLabelText("Choose phone screenshots") as HTMLInputElement;

    fireEvent.change(input, { target: { files: [image("phone-1.png"), image("phone-2.png")] } });
    await waitFor(() => {
      expect(screen.getAllByRole("button", { name: /^Remove phone screen / })).toHaveLength(2);
    });
    expect(screen.getByLabelText("2 of 5 phone screens").textContent).toBe("2 / 5");

    fireEvent.change(screen.getByLabelText("Caption for phone screen 1"), { target: { value: "The orders list" } });
    expect((screen.getByLabelText("Caption for phone screen 1") as HTMLInputElement).value).toBe("The orders list");

    fireEvent.click(screen.getByRole("button", { name: "Move phone screen 2 earlier" }));
    await waitFor(() => {
      expect((screen.getByLabelText("Caption for phone screen 2") as HTMLInputElement).value).toBe("The orders list");
    });

    fireEvent.click(screen.getByRole("button", { name: "Remove phone screen 1" }));
    await waitFor(() => {
      expect(screen.getAllByRole("button", { name: /^Remove phone screen / })).toHaveLength(1);
    });
    expect((screen.getByLabelText("Caption for phone screen 1") as HTMLInputElement).value).toBe("The orders list");
  });

  it("lets the same cover file be picked again after removing it", async () => {
    renderForm();
    const input = screen.getByLabelText("Choose cover image") as HTMLInputElement;

    fireEvent.change(input, { target: { files: [image("cover.png")] } });
    await waitFor(() => {
      expect(screen.getByAltText("Cover preview for Lime Portfolio")).toBeTruthy();
    });
    expect(input.value).toBe("");
    expect(screen.queryByText("Uploading cover…")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Remove cover" }));
    await waitFor(() => {
      expect(screen.queryByAltText("Cover preview for Lime Portfolio")).toBeNull();
    });
    expect(screen.getByRole("button", { name: /Add a cover image/ })).toBeTruthy();

    fireEvent.change(input, { target: { files: [image("cover.png")] } });
    await waitFor(() => {
      expect(uploadMock).toHaveBeenCalledTimes(2);
    });
  });

  it("disables save and publish while an upload is running, then re-enables them", async () => {
    let finish!: (value: { ok: true; url: string }) => void;
    uploadMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    renderForm();

    fireEvent.change(screen.getByLabelText("Choose cover image"), {
      target: { files: [image("cover.png")] },
    });
    await waitFor(() => {
      expect(screen.getByText("Uploading cover…")).toBeTruthy();
    });
    expect((screen.getByRole("button", { name: "Publish" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Save as draft" }) as HTMLButtonElement).disabled).toBe(true);

    finish({ ok: true, url: "https://cdn.example/cover.webp" });
    await waitFor(() => {
      expect(screen.getByAltText("Cover preview for Lime Portfolio")).toBeTruthy();
    });
    expect((screen.getByRole("button", { name: "Publish" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("turns an RLS upload rejection into an inline, actionable error beside the cover field", async () => {
    uploadMock.mockResolvedValueOnce({
      ok: false,
      error: "new row violates row-level security policy",
    });
    renderForm();

    fireEvent.change(screen.getByLabelText("Choose cover image"), {
      target: { files: [image("cover.png")] },
    });
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toMatch(/Supabase rejected the upload/i);
    });
    expect(screen.getByRole("alert").textContent).toMatch(/SUPABASE_SECRET_KEY/);
    expect(screen.queryByAltText("Cover preview for Lime Portfolio")).toBeNull();
  });
});

describe("ProjectForm progress and saving", () => {
  it("shows required-field progress and completes it when a cover is added", async () => {
    renderForm();
    const meter = () => screen.getByRole("progressbar", { name: "Project completeness" });

    // Title, slug, tagline and tech are filled by `base`; the cover is the publish-only one.
    expect(meter().getAttribute("aria-valuenow")).toBe("80");
    expect(meter().getAttribute("aria-valuetext")).toBe("4 of 5 required fields");
    expect(screen.getByText("Ready to save as draft")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Choose cover image"), {
      target: { files: [image("cover.png")] },
    });

    await waitFor(() => expect(meter().getAttribute("aria-valuenow")).toBe("100"));
    expect(screen.getByText("Ready to publish")).toBeTruthy();
  });

  it("hands the saved row to the dashboard instead of navigating away", async () => {
    const onSaved = vi.fn();
    const saved: Project = {
      id: "p9",
      ...base,
      cover_url: null,
      live_url: null,
      repo_url: null,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    };
    createMock.mockResolvedValueOnce({ ok: true, project: saved });
    render(<ProjectForm initial={base} usedTags={[]} onSaved={onSaved} />);

    fireEvent.click(screen.getByRole("button", { name: "Save as draft" }));

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
  });

  it("calls onCancel from the Cancel button", () => {
    const onCancel = vi.fn();
    render(<ProjectForm initial={base} usedTags={[]} onCancel={onCancel} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
