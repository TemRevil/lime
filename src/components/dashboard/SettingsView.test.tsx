import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SettingsView } from "./SettingsView";

vi.mock("@/app/dashboard/settings/actions", () => ({
  revealMcpToken: vi.fn(async () => ({ ok: true, token: "test-token-xyz" })),
}));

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
    fireEvent.click(screen.getByRole("button", { name: /Availability/ }));
    expect(screen.getByRole("heading", { name: "Availability Settings" })).toBeTruthy();
  });

  it("the MCP tab shows the endpoint, connection snippets and the tool catalogue", async () => {
    render(<SettingsView mcp={{ url: "https://lime.example/api/mcp", configured: true }} />);
    fireEvent.click(screen.getByRole("button", { name: /MCP/ }));
    expect(screen.getByRole("heading", { name: "MCP Server" })).toBeTruthy();
    expect(screen.getByText("https://lime.example/api/mcp")).toBeTruthy();
    expect(screen.getByText(/Authorization header/)).toBeTruthy();
    expect(screen.getByText(/claude_desktop_config\.json/)).toBeTruthy();
    expect(screen.getByText("list_clients")).toBeTruthy();
    expect(screen.getByText("create_project")).toBeTruthy();
    // The token stays hidden until the owner reveals it.
    expect(screen.queryByText("test-token-xyz")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Reveal & copy" }));
    expect(await screen.findByText("test-token-xyz")).toBeTruthy();
    expect(screen.getAllByText(/Bearer test-token-xyz/).length).toBeGreaterThan(0);
  });

  it("generating a token shows a fresh 64-hex value with install steps", async () => {
    render(<SettingsView mcp={{ url: "https://lime.example/api/mcp", configured: false }} />);
    fireEvent.click(screen.getByRole("button", { name: /MCP/ }));
    fireEvent.click(screen.getByRole("button", { name: "Generate a new one" }));
    expect(await screen.findByText(/New token generated/)).toBeTruthy();
    expect(screen.getByLabelText("MCP token").textContent).toMatch(/^[0-9a-f]{64}$/);
  });
});
