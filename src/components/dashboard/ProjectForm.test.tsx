import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { uploadProjectImage } from "@/app/dashboard/projects/actions";
import { emptyProjectInput, type ProjectInput } from "@/lib/projects/schema";
import { ProjectForm } from "./ProjectForm";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/app/dashboard/projects/actions", () => ({
  createProject: vi.fn(),
  updateProject: vi.fn(),
  uploadProjectImage: vi.fn(),
}));

const uploadMock = vi.mocked(uploadProjectImage);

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
      gallery: ["https://cdn.example/1.webp", "https://cdn.example/2.webp", "https://cdn.example/3.webp"],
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
    expect(screen.getByText("2 gallery images in the modal")).toBeTruthy();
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
      expect(screen.getByRole("alert").textContent).toMatch(/latest dashboard migration/i);
    });
    expect(screen.getByRole("alert").textContent).toMatch(/DASHBOARD_OWNER_SECRET/);
    expect(screen.queryByAltText("Cover preview for Lime Portfolio")).toBeNull();
  });
});
