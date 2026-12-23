import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTag, updateTag } from "@/app/dashboard/tags/actions";
import { emptyTagInput, type Tag } from "@/lib/tags/schema";
import { TagForm } from "./TagForm";

vi.mock("@/app/dashboard/tags/actions", () => ({
  createTag: vi.fn(),
  updateTag: vi.fn(),
}));

const createMock = vi.mocked(createTag);
const updateMock = vi.mocked(updateTag);

const saved: Tag = {
  id: "t1",
  name: "Next.js",
  color: "#c7d8f5",
  sort_order: 0,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

beforeEach(() => {
  createMock.mockResolvedValue({ ok: true, tag: saved });
  updateMock.mockResolvedValue({ ok: true, tag: saved });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("TagForm", () => {
  it("requires a name before it can add a tag", async () => {
    render(<TagForm initial={emptyTagInput} />);
    fireEvent.click(screen.getByRole("button", { name: "Add tag" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Give the tag a name");
    expect(createMock).not.toHaveBeenCalled();
  });

  it("rejects a color that is not six-digit hex", async () => {
    render(<TagForm initial={{ ...emptyTagInput, name: "React" }} />);
    fireEvent.change(screen.getByLabelText("Color *"), { target: { value: "#12" } });
    fireEvent.click(screen.getByRole("button", { name: "Add tag" }));
    expect(await screen.findByText("Use a hex color like #cdff41")).toBeTruthy();
    expect(createMock).not.toHaveBeenCalled();
  });

  it("adds the tag with the trimmed name and lowercase color, then hands the row back", async () => {
    const onSaved = vi.fn();
    render(<TagForm initial={emptyTagInput} onSaved={onSaved} />);
    fireEvent.change(screen.getByLabelText("Name *"), { target: { value: "  Next.js " } });
    fireEvent.change(screen.getByLabelText("Color *"), { target: { value: "#C7D8F5" } });
    fireEvent.click(screen.getByRole("button", { name: "Add tag" }));
    await waitFor(() => expect(createMock).toHaveBeenCalledWith({ name: "Next.js", color: "#c7d8f5" }));
    expect(onSaved).toHaveBeenCalledWith(saved);
  });

  it("edits an existing tag through updateTag and maps a server issue to its field", async () => {
    updateMock.mockResolvedValueOnce({
      ok: false,
      error: "That name is already used by another tag.",
      issues: { name: "Already in use" },
    });
    render(<TagForm initial={{ name: "React", color: "#61dafb" }} tagId="t1" />);
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(updateMock).toHaveBeenCalledWith("t1", { name: "React", color: "#61dafb" }));
    expect(await screen.findByText("Already in use")).toBeTruthy();
    expect(screen.getByText("That name is already used by another tag.")).toBeTruthy();
  });

  it("a suggested swatch sets the color", () => {
    render(<TagForm initial={emptyTagInput} />);
    fireEvent.click(screen.getByRole("button", { name: "Use #61dafb" }));
    expect((screen.getByLabelText("Color *") as HTMLInputElement).value).toBe("#61dafb");
  });
});
