import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { MCP_TOKEN_ENV, mcpTokenFromHeaders, tokensMatch } from "@/lib/mcp/helpers";
import { createMcpServer } from "@/lib/mcp/server";

/**
 * The portfolio MCP endpoint: `POST /api/mcp`, Streamable HTTP, stateless so
 * it works on serverless (Vercel) with no session store.
 *
 * Locked by a bearer token: set MCP_TOKEN in the deployment's environment
 * (Vercel → Settings → Environment Variables) to a long random string, and
 * present it as `Authorization: Bearer <token>` (or `x-mcp-token`). With no
 * token configured the endpoint fails closed (503) rather than exposing the
 * dashboard's secret Supabase key to whoever finds the URL. See docs/mcp.md.
 *
 * `GET /api/mcp?health=1` answers without a token so the setup can be probed
 * from a browser; it reveals nothing but the service name.
 */

// No `runtime` export: Cache Components forbids it, and Node.js is the default.

const jsonRpcError = (id: unknown, code: number, message: string, status: number) =>
  Response.json(
    { jsonrpc: "2.0", id: id ?? null, error: { code, message } },
    { status, headers: { "WWW-Authenticate": 'Bearer realm="lime-mcp"' } },
  );

async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);
  if (request.method === "GET" && url.searchParams.get("health") === "1") {
    return Response.json({ ok: true, service: "lime-portfolio-mcp", transport: "streamable-http" });
  }

  const expected = process.env[MCP_TOKEN_ENV]?.trim();
  if (!expected) {
    return jsonRpcError(null, -32001, `MCP is not configured: set ${MCP_TOKEN_ENV} in the server environment.`, 503);
  }
  if (!tokensMatch(mcpTokenFromHeaders(request.headers), expected)) {
    return jsonRpcError(null, -32001, "Unauthorized: missing or wrong MCP token.", 401);
  }

  const server = createMcpServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
    // upload_project_image carries base64, so allow a little more than the 4 MiB default.
    maxRequestBodySize: 8 * 1024 * 1024,
  });
  await server.connect(transport);
  return transport.handleRequest(request);
}

export function GET(request: Request) {
  return handle(request);
}

export function POST(request: Request) {
  return handle(request);
}

export function DELETE(request: Request) {
  return handle(request);
}
