import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SettingsView } from "./SettingsView";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("SettingsView", () => {
  it("opens on Availability with the slider, the clock and the time zone", () => {
    render(<SettingsView />);
    expect(screen.getByRole("heading", { name: "Availability Settings" })).toBeTruthy();
    expect(screen.getByLabelText("Current Availability")).toBeTruthy();
    expect(screen.getByText("Current Time")).toBeTruthy();
    expect(screen.getByLabelText("Time zone")).toBeTruthy();
  });

  it("moves the percentage with the slider and remembers it", () => {
    render(<SettingsView />);
    fireEvent.change(screen.getByLabelText("Current Availability"), { target: { value: "40" } });
    expect(screen.getByText("40%")).toBeTruthy();
    expect(window.localStorage.getItem("lime.settings.availability")).toBe("40");
  });

  it("restores a saved availability after mount", async () => {
    window.localStorage.setItem("lime.settings.availability", "25");
    render(<SettingsView />);
    expect(await screen.findByText("25%")).toBeTruthy();
  });

  it("switches tabs and each unfilled tab is an honest empty state", () => {
    render(<SettingsView />);
    fireEvent.click(screen.getByRole("button", { name: /Tech Stack/ }));
    expect(screen.getByText("Nothing to configure yet")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /MCP/ }));
    expect(screen.getByText("No MCP servers yet")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Availability/ }));
    expect(screen.getByRole("heading", { name: "Availability Settings" })).toBeTruthy();
  });
});
