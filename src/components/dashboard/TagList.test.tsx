import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { deleteTag } from "@/app/dashboard/tags/actions";
import type { Tag } from "@/lib/tags/schema";
import { TagList } from "./TagList";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/app/dashboard/tags/actions", () => ({
  createTag: vi.fn(),
  updateTag: vi.fn(),
  deleteTag: vi.fn(),
}));

const deleteMock = vi.mocked(deleteTag);

const tag = (over: Partial<Tag>): Tag => ({
  id: "t1",
  name: "React",
  color: "#61dafb",
  sort_order: 0,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  ...over,
});

const rows = [tag({}), tag({ id: "t2", name: "Supabase", color: "#3ecf8e" })];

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
});

describe("TagList", () => {
  it("shows a card per tag with its color and actions", () => {
    render(<TagList initial={rows} />);
    expect(screen.getByRole("heading", { name: "React" })).toBeTruthy();
    expect(screen.getByText("#61dafb")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Edit Supabase" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete Supabase" })).toBeTruthy();
  });

  it("filters by name or color", () => {
    render(<TagList initial={rows} />);
    const search = screen.getByLabelText("Search tags");
    fireEvent.change(search, { target: { value: "supa" } });
    expect(screen.queryByRole("heading", { name: "React" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Supabase" })).toBeTruthy();
    fireEvent.change(search, { target: { value: "#61da" } });
    expect(screen.getByRole("heading", { name: "React" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Supabase" })).toBeNull();
  });

  it("the contributors tab is an honest empty state", () => {
    render(<TagList initial={rows} />);
    fireEvent.click(screen.getByRole("button", { name: /Contributors/ }));
    expect(screen.getByText("No contributors yet")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Tags \(/ }));
    expect(screen.getByRole("heading", { name: "React" })).toBeTruthy();
  });

  it("deletes a tag from its card after confirmation", async () => {
    render(<TagList initial={rows} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete React" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete tag" }));
    await waitFor(() => expect(deleteMock).toHaveBeenCalledWith("t1"));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "React" })).toBeNull());
    expect(screen.getByText("Deleted “React”.")).toBeTruthy();
  });

  it("keeps the tag and shows the error when the delete fails", async () => {
    deleteMock.mockResolvedValueOnce({ ok: false, error: "Could not delete the tag" });
    render(<TagList initial={rows} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete React" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete tag" }));
    expect(await screen.findByText("Could not delete the tag")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "React" })).toBeTruthy();
  });
});
