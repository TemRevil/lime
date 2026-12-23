"use server";

import { MCP_TOKEN_ENV } from "@/lib/mcp/helpers";

export type McpTokenResult = { ok: true; token: string } | { ok: false; error: string };

/**
 * Reveal the server's MCP token for the Settings → MCP tab's copy button.
 *
 * On-demand by design: the token is not in the page payload, it only reaches
 * the browser when the owner clicks Reveal here. The dashboard has no sign-in
 * (see docs/dashboard-projects.md), so treat the dashboard URL as the secret
 * it already is — anyone who can open this tab can already edit everything.
 */
export async function revealMcpToken(): Promise<McpTokenResult> {
  const token = process.env[MCP_TOKEN_ENV]?.trim();
  if (!token) {
    return {
      ok: false,
      error: `No ${MCP_TOKEN_ENV} is set on the server, so /api/mcp answers 503. Set it in Vercel (Settings → Environment Variables) or in .env.local, then redeploy/restart.`,
    };
  }
  return { ok: true, token };
}
