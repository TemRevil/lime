import { describe, expect, it } from "vitest";
import {
  MCP_TOOL_COUNT,
  MCP_TOOL_GROUPS,
  claudeDesktopSnippet,
  generateMcpToken,
  localMcpJsonSnippet,
  mcpHeaderValue,
} from "./catalog";

describe("MCP catalogue", () => {
  it("lists every tool the server registers, no duplicates", () => {
    const names = MCP_TOOL_GROUPS.flatMap((group) => group.tools.map((tool) => tool.name));
    expect(MCP_TOOL_COUNT).toBe(28);
    expect(names).toHaveLength(28);
    expect(new Set(names).size).toBe(28);
    expect(names).toContain("create_project");
    expect(names).toContain("delete_project");
    expect(names).toContain("list_clients");
    expect(names).toContain("confirm_booking");
  });

  it("builds snippets with the real token, or an honest placeholder without one", () => {
    const url = "https://lime.vercel.app/api/mcp";
    expect(mcpHeaderValue("abc123")).toBe("Bearer abc123");
    expect(mcpHeaderValue(null)).toBe("Bearer <MCP_TOKEN>");
    expect(claudeDesktopSnippet(url, "abc123")).toContain(url);
    expect(claudeDesktopSnippet(url, "abc123")).toContain("Bearer abc123");
    expect(claudeDesktopSnippet(url, null)).not.toContain("Bearer abc");
    expect(localMcpJsonSnippet(url)).toContain("${MCP_TOKEN}");
    expect(localMcpJsonSnippet(url)).toContain(url);
  });

  it("generates 64-hex tokens that differ from each other", () => {
    const a = generateMcpToken();
    const b = generateMcpToken();
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(b).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toBe(b);
  });
});
