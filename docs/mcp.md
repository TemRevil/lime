# MCP — manage the portfolio from Claude

The whole dashboard is also exposed as an MCP server at **`/api/mcp`**
(Streamable HTTP), so you can ask Claude things like:

- “Add a project called … with tech X and Y, as a draft”
- “Publish my-app” / “Unpublish it” / “Delete the old portfolio project”
- “Who booked this week?” / “Confirm Mona's booking” / “Cancel Omar's”
- “Show my clients” / “How many views did each project get this month?”
- “Make Friday a day off” / “Add a tag called Astro coloured #a855f7”

It runs with the same server-only Supabase secret key as `/dashboard`, and
writes go through the same validation — nothing here can save a row the
dashboard would reject. The site itself is unchanged.

## 1. Set the token (once)

The endpoint is locked by one shared token. Without it, it answers `503` and
stays closed — there is no mode where the MCP is open to the internet.

1. Generate a long random token, e.g. `openssl rand -hex 32`.
2. Put it in `.env.local` locally and in **Vercel → Project → Settings →
   Environment Variables** as `MCP_TOKEN` (Production, and Preview if you want
   MCP against previews). Redeploy after setting it.
   It is *not* your Supabase key: this token only unlocks `/api/mcp`.
3. Check it works: open `https://<your-site>/api/mcp?health=1` — you should get
   `{"ok": true, "service": "lime-portfolio-mcp", ...}`. A plain
   `GET /api/mcp` without the token answers `401`.

> **In the dashboard:** `/dashboard/settings` → **MCP tab** has all of this in
> one panel — this deployment's endpoint URL with a live health check, the
> token (Reveal & copy, or generate a new one to rotate), copy-ready snippets
> for Claude.ai / Claude Desktop / Claude Code, and the tool catalogue.
> The token is only sent to the browser when you click Reveal there.

## 2. Connect Claude

### Claude.ai (hosted — uses the deployed URL)

Settings → **Connectors** → add a custom connector:

- **URL:** `https://<your-site>/api/mcp`
- **Header auth** (if your plan's connector form offers it): header
  `Authorization`, value `Bearer <MCP_TOKEN>`.

> Note: whether the custom-connector form is available, and in what shape,
> depends on your Claude plan — it is not part of the free web tier in every
> region. If there is no header field, use Claude Desktop below (free) with
> the same deployed URL; the header is one line of JSON.

### Claude Desktop (free app, deployed or local URL)

Edit `claude_desktop_config.json` (Settings → Developer → Edit Config):

```json
{
  "mcpServers": {
    "lime-portfolio": {
      "type": "http",
      "url": "https://<your-site>/api/mcp",
      "headers": { "Authorization": "Bearer <MCP_TOKEN>" }
    }
  }
}
```

### Claude Code / local dev

The repo ships `.mcp.json` pointing at `http://localhost:3000/api/mcp` with the
token taken from your shell env:

```powershell
$env:MCP_TOKEN = "<your token>"; npm run dev   # then run `claude` in lime/
```

For the deployed site instead, change the `url` in `.mcp.json` to
`https://<your-site>/api/mcp`.

## 3. Tools

Projects: `list_projects`, `get_project`, `create_project`, `update_project`
(patch — only changed fields, find by `id` or `current_slug`),
`delete_project` (`confirm: true`), `duplicate_project`,
`set_project_published`, `bulk_set_project_published`, `bulk_delete_projects`,
`reorder_projects`, `list_project_images`, `upload_project_image` (base64 →
public URL; prefer reusing library images).

Bookings & clients: `list_bookings`, `list_clients` (everyone grouped by
email, with counts and next visit), `get_booking`, `confirm_booking`,
`cancel_booking`, `set_booking_status`.

Tags: `list_tags`, `create_tag`, `update_tag`, `delete_tag` (confirm).

Calendar: `get_availability`, `set_availability` (partial — merges over the
saved hours), `set_day_off`.

Stats: `get_overview`, `get_analytics` (visits + project views per day),
`get_audience` (pages, language, country, device, section time).

Guardrails worth knowing:

- **Deletes need `confirm: true`.** Claude is instructed to ask you first.
- **Publishing needs a cover.** `set_project_published`/`create_project` with
  `published: true` refuse a project with no `cover_url`; fetch
  `list_project_images` or `upload_project_image`, then set it.
- **Edits are patches.** You never have to repeat a whole project to change
  one line — but list fields (`tech`, `gallery`, `features`, …) replace
  wholesale, so include the full new list.
- **Slugs are URLs.** Renaming a slug changes `/projects/<slug>`; the old
  address stops working. Creates derive the slug from the title.

## Troubleshooting

- **`503` “MCP is not configured”**: `MCP_TOKEN` is missing in the
  environment serving the request (local `.env.local` *and* a running dev
  server started after the change, or the Vercel variable + redeploy).
- **`401`**: the token Claude sends does not match `MCP_TOKEN` exactly
  (check for a trailing space or quotes in the value).
- **“table does not exist”**: apply the missing migration from
  `supabase/migrations/` (see `docs/dashboard-*.md`); the error says which.
- **Tools list empty in Claude**: the connector URL must be exactly
  `https://<your-site>/api/mcp` (no trailing path), and Claude must reach it
  over https — `localhost` URLs only work for the desktop app on this PC.
