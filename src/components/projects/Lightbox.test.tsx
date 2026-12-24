import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ZoomImage, type ZoomItem, type ZoomStrings } from "./Lightbox";

const items: ZoomItem[] = [
  { url: "https://example.com/one.webp", caption: "First screen" },
  { url: "https://example.com/two.webp", caption: "Second screen" },
];
const strings: ZoomStrings = {
  enlarge: "Enlarge:",
  close: "Close",
  previous: "Previous image",
  next: "Next image",
};

function renderZoom() {
  return render(
    <ZoomImage items={items} index={0} strings={strings} rtl={false} buttonClassName="" alt="First screen" />,
  );
}

afterEach(cleanup);

describe("ProjectLightbox (via ZoomImage)", () => {
  it("opens on the picture, moves focus into the dialog, and steps with the arrow keys without losing focus", () => {
    renderZoom();
    fireEvent.click(screen.getByRole("button", { name: "Enlarge: First screen" }));

    const dialog = screen.getByRole("dialog", { name: "First screen" });
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Close");
    expect(document.body.style.overflow).toBe("hidden");

    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByRole("dialog", { name: "Second screen" })).toBeTruthy();
    // Stepping must not bounce focus out to the opener behind the modal.
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.body.style.overflow).toBe("hidden");
  });

  it("traps Tab inside the dialog instead of letting focus escape behind it", () => {
    renderZoom();
    fireEvent.click(screen.getByRole("button", { name: "Enlarge: First screen" }));

    const close = screen.getByRole("button", { name: "Close" });
    expect(document.activeElement).toBe(close);

    // Tabbing past the last control wraps to the first.
    fireEvent.keyDown(close, { key: "Tab" });
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Previous image");

    // Shift+Tabbing before the first wraps to the last.
    const previous = screen.getByRole("button", { name: "Previous image" });
    fireEvent.keyDown(previous, { key: "Tab", shiftKey: true });
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Close");
  });

  it("closes on Escape and returns focus to the opener", () => {
    renderZoom();
    const opener = screen.getByRole("button", { name: "Enlarge: First screen" });
    opener.focus(); // a real click focuses the button first; fireEvent does not
    fireEvent.click(opener);
    expect(screen.getByRole("dialog")).toBeTruthy();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
    expect(document.body.style.overflow).toBe("");
  });
});
