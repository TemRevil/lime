/**
 * What the MCP server offers, as plain data for the Settings → MCP tab:
 * the tool catalogue shown there, plus the copy-ready connection snippets
 * (Claude.ai header, Claude Desktop config, local `.mcp.json`).
 *
 * Pure and browser-safe on purpose — the tab builds snippets from the token
 * the visitor chose to reveal, and the executable registrations themselves
 * stay in `src/lib/mcp/server.ts`. Keep names here in step with that server;
 * `catalog.test.ts` counts them.
 */

export type McpToolGroup = { label: string; tools: { name: string; description: string }[] };

export const MCP_TOOL_GROUPS: McpToolGroup[] = [
  {
    label: "Projects",
    tools: [
      { name: "list_projects", description: "List projects with view counts; filter by search, published or category" },
      { name: "get_project", description: "One full project by id or slug" },
      { name: "create_project", description: "Add a project — slug derived from the title when omitted" },
      { name: "update_project", description: "Patch a project: only the changed fields" },
      { name: "delete_project", description: "Remove a project (needs confirm: true)" },
      { name: "duplicate_project", description: "Copy a project into a new unpublished draft" },
      { name: "set_project_published", description: "Publish or unpublish one project" },
      { name: "bulk_set_project_published", description: "Publish or unpublish several at once" },
      { name: "bulk_delete_projects", description: "Remove several at once (needs confirm: true)" },
      { name: "reorder_projects", description: "Set the homepage display order" },
      { name: "list_project_images", description: "Images already in the library, ready to reuse by URL" },
      { name: "upload_project_image", description: "Upload a base64 image, get its public URL back" },
    ],
  },
  {
    label: "Bookings & clients",
    tools: [
      { name: "list_bookings", description: "Booking requests from /book, soonest first" },
      { name: "list_clients", description: "Clients grouped by email, with counts and next visit" },
      { name: "get_booking", description: "One booking request by id" },
      { name: "confirm_booking", description: "Accept a booking; the slot stays held" },
      { name: "cancel_booking", description: "Drop a booking; the slot frees up again" },
      { name: "set_booking_status", description: "Set pending / confirmed / cancelled directly" },
    ],
  },
  {
    label: "Tags",
    tools: [
      { name: "list_tags", description: "Every dashboard tag with its color" },
      { name: "create_tag", description: "Add a tag (names unique ignoring case)" },
      { name: "update_tag", description: "Rename or recolour a tag" },
      { name: "delete_tag", description: "Remove a tag (needs confirm: true)" },
    ],
  },
  {
    label: "Calendar",
    tools: [
      { name: "get_availability", description: "Working hours, timezone, slot length, days off" },
      { name: "set_availability", description: "Change hours/timezone/slots — merges over saved settings" },
      { name: "set_day_off", description: "Mark a day off, or open it again" },
    ],
  },
  {
    label: "Stats",
    tools: [
      { name: "get_overview", description: "Counts, top projects, pending bookings, recent visits" },
      { name: "get_analytics", description: "Visits and project views per day, per-project totals" },
      { name: "get_audience", description: "Pages, language, country, device, time per section" },
    ],
  },
];

export const MCP_TOOL_COUNT = MCP_TOOL_GROUPS.reduce((sum, group) => sum + group.tools.length, 0);

/** A fresh 64-hex token (32 random bytes), generated in the browser. */
export function generateMcpToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Shown in snippets until a token is revealed/generated: honest placeholder, never a fake value. */
export const MCP_TOKEN_PLACEHOLDER = "<MCP_TOKEN>";

/** The Authorization header value for Claude's connector form. */
export function mcpHeaderValue(token: string | null): string {
  return `Bearer ${token?.trim() ? token.trim() : MCP_TOKEN_PLACEHOLDER}`;
}

/** Claude Desktop's `claude_desktop_config.json` entry (remote URL + header). */
export function claudeDesktopSnippet(url: string, token: string | null): string {
  return JSON.stringify(
    {
      mcpServers: {
        "lime-portfolio": {
          type: "http",
          url,
          headers: { Authorization: mcpHeaderValue(token) },
        },
      },
    },
    null,
    2,
  );
}

/** The repo's `.mcp.json` shape for local dev / Claude Code (token from the shell env). */
export function localMcpJsonSnippet(url: string): string {
  return JSON.stringify(
    {
      mcpServers: {
        "lime-portfolio": {
          type: "http",
          url,
          headers: { Authorization: `Bearer \${MCP_TOKEN}` },
        },
      },
    },
    null,
    2,
  );
}
