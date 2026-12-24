import "server-only";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { countBy, bucketViewport, sectionTime } from "@/lib/analytics/audience";
import { getAudienceRows, getProjectViewRows, getVisitDayRows } from "@/lib/analytics/queries";
import { countVisitsByDay, sumViewsByDay } from "@/lib/analytics/visits";
import { getBookings, type Booking } from "@/lib/bookings/queries";
import { hoursToRecord, normalizeAvailability, parseHours, weekdayOf } from "@/lib/calendar/availability";
import { getAvailability } from "@/lib/calendar/queries";
import { libraryImages } from "@/lib/projects/media";
import {
  getAllProjects,
  getProjectViewTotals,
} from "@/lib/projects/queries";
import {
  PROJECT_CATEGORIES,
  PROJECT_STATUSES,
  normalizeProjectInput,
  projectInputSchema,
  projectToInput,
  slugify,
  type Project,
  type ProjectInput,
} from "@/lib/projects/schema";
import { PROJECT_IMAGE_BUCKET, supabaseDashboard } from "@/lib/supabase/dashboard";
import { getAllTags } from "@/lib/tags/queries";
import { normalizeTagInput, type TagInput } from "@/lib/tags/schema";
import { groupClients, projectInputFromCreate, projectInputFromPatch } from "./helpers";

/**
 * The Lime dashboard as MCP tools, served at `/api/mcp` (see
 * `src/app/api/mcp/route.ts` and `docs/mcp.md`).
 *
 * Everything runs with the server-only Supabase secret key, exactly like the
 * dashboard's server actions, and writes go through the same zod schemas and
 * normalizers, so what Claude saves here is what `/dashboard` would save.
 * Edits are patches: send only the fields that change. Deletes and bulk
 * deletes require `confirm: true`, so a stray tool call cannot remove work.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type JsonResult =
  | { content: { type: "text"; text: string }[] }
  | { content: { type: "text"; text: string }[]; isError: true };

function json(data: unknown): JsonResult {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
}

function failure(error: unknown): JsonResult {
  const message = error instanceof Error ? error.message : "Something went wrong";
  const hint = /does not exist|42P01|schema cache/i.test(message)
    ? " A table may be missing: apply the migrations in supabase/migrations (see docs/dashboard-*.md), then retry."
    : "";
  return { content: [{ type: "text", text: `Error: ${message}.${hint}` }], isError: true };
}

function invalidate(...paths: string[]) {
  for (const path of paths) {
    try {
      revalidatePath(path);
    } catch {
      // Outside a request (tests, tooling) there is nothing to revalidate.
    }
  }
}

function parseProject(input: ProjectInput) {
  const result = projectInputSchema.safeParse(input);
  if (result.success) return normalizeProjectInput(result.data);
  const detail = result.error.issues.map((i) => `${i.path.join(".") || "project"}: ${i.message}`).join("; ");
  throw new Error(`Check the project fields - ${detail}`);
}

async function uniqueSlug(base: string, exceptId?: string): Promise<string> {
  const db = supabaseDashboard();
  const slug = slugify(base) || "project";
  let candidate = slug;
  for (let n = 2; n < 50; n++) {
    const { data } = await db.from("projects").select("id").eq("slug", candidate).maybeSingle();
    if (!data || data.id === exceptId) return candidate;
    candidate = `${slug}-${n}`;
  }
  return `${slug}-${Date.now()}`;
}

/** Find one project by id or by its current slug (the two handles Claude has). */
async function findProject(selector: { id?: string; current_slug?: string }): Promise<Project> {
  const db = supabaseDashboard();
  let query = db.from("projects").select("*");
  if (selector.id) query = query.eq("id", selector.id);
  else if (selector.current_slug) query = query.eq("slug", selector.current_slug);
  else throw new Error("Give either `id` or `current_slug` to identify the project.");
  const { data, error } = await query.maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("No project matches that id/slug.");
  return data as Project;
}

/** Resolve a bare string the way a person would say it: a UUID is an id, anything else a slug. */
async function findProjectLoose(value: string): Promise<Project> {
  return findProject(UUID.test(value) ? { id: value } : { current_slug: value });
}

function brief(project: Project, views: Record<string, number>) {
  return {
    id: project.id,
    slug: project.slug,
    title: project.title,
    tagline: project.tagline,
    category: project.category,
    tech: project.tech,
    status: project.status,
    published: project.published,
    featured: project.featured,
    sort_order: project.sort_order,
    cover_url: project.cover_url,
    live_url: project.live_url,
    repo_url: project.repo_url,
    views: views[project.id] ?? 0,
    updated_at: project.updated_at,
  };
}

const url = z.string().trim().max(2048).describe("http(s) URL, or empty to clear");
const dayHours = z.object({ start: z.string(), end: z.string() }).nullable();

/** Every editable project field, optional: create fills the gaps, update patches. */
const projectFields = {
  title: z.string().trim().min(2).max(120).optional(),
  slug: z.string().trim().min(2).max(100).optional().describe("URL slug; derived from the title when omitted on create"),
  tagline: z.string().trim().max(180).optional(),
  summary: z.string().trim().max(1000).optional().describe("One or two sentences under the title on the project page"),
  description: z.string().max(20000).optional().describe("Markdown body of the project page"),
  cover_url: url.optional().describe("Cover image URL (required to publish). Use list_project_images/upload_project_image."),
  hero_phone_image: url.optional().describe("One phone screenshot overlapping the cover. Use list_project_images/upload_project_image."),
  gallery: z
    .array(z.object({ url: z.string().trim().url(), caption: z.string().trim().max(160), captionAr: z.string().trim().max(160).optional() }))
    .max(12)
    .optional()
    .describe("Desktop screenshots with English and optional Arabic captions"),
  problem_image: url.optional().describe("Screenshot inside the problem chapter. Use list_project_images/upload_project_image."),
  solution_image: url.optional().describe("Screenshot inside the solution chapter. Use list_project_images/upload_project_image."),
  mobile_screens: z
    .array(z.object({ url: z.string().trim().url(), caption: z.string().trim().max(160), captionAr: z.string().trim().max(160).optional() }))
    .max(5)
    .optional(),
  category: z.enum(PROJECT_CATEGORIES).optional(),
  tech: z.array(z.string().trim().min(1).max(80)).max(40).optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
  live_url: url.optional(),
  repo_url: url.optional(),
  role: z.string().trim().max(120).optional(),
  year: z.string().trim().max(4).optional().describe("4-digit year, or empty"),
  problem: z.string().max(5000).optional(),
  solution: z.string().max(5000).optional(),
  features: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  result: z.string().max(5000).optional().describe('The short "what changed" line on the project page'),
  title_ar: z.string().trim().max(120).optional(),
  tagline_ar: z.string().trim().max(180).optional(),
  summary_ar: z.string().trim().max(1000).optional(),
  description_ar: z.string().max(20000).optional(),
  problem_ar: z.string().max(5000).optional(),
  solution_ar: z.string().max(5000).optional(),
  features_ar: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  result_ar: z.string().max(5000).optional(),
  learnings: z.string().max(5000).optional(),
  featured: z.boolean().optional(),
  published: z.boolean().optional(),
  sort_order: z.number().int().min(0).max(100000).optional(),
};

const selector = {
  id: z.string().optional().describe("Project id (uuid)"),
  current_slug: z.string().optional().describe("The project's current slug, e.g. \"my-app\""),
};

const readOnly = { readOnlyHint: true, openWorldHint: false } as const;
const write = { readOnlyHint: false, openWorldHint: false } as const;
const destructive = { readOnlyHint: false, destructiveHint: true, openWorldHint: false } as const;

export function createMcpServer(): McpServer {
  const server = new McpServer(
    { name: "lime-portfolio", version: "1.0.0" },
    {
      instructions:
        "Manage the Lime portfolio dashboard: projects (add/edit/remove/publish/reorder), " +
        "booking clients (list, confirm, cancel), tags, calendar availability, images and analytics. " +
        "Project edits are patches - send only changed fields, identifying the project by `id` or `current_slug`. " +
        "Publishing a project requires a cover_url. Deletes require confirm:true. " +
        "Say what you changed, with the new values, never the secret token.",
    },
  );

  const tool = <Args extends Record<string, z.ZodTypeAny>>(
    name: string,
    description: string,
    shape: Args | undefined,
    annotations: typeof readOnly | typeof write | typeof destructive,
    handler: (args: { [K in keyof Args]: z.infer<Args[K]> }) => Promise<unknown>,
  ) => {
    const run = async (args: unknown) => {
      try {
        return json(await handler(args as { [K in keyof Args]: z.infer<Args[K]> }));
      } catch (error) {
        return failure(error);
      }
    };
    if (shape) server.registerTool(name, { description, inputSchema: shape, annotations }, run as never);
    else server.registerTool(name, { description, annotations }, run as never);
  };

  // ---- Overview -----------------------------------------------------------

  tool("get_overview", "Dashboard summary: project counts, total views, pending/upcoming bookings, tags, recent visits.", undefined, readOnly, async () => {
    const now = new Date();
    const [projects, views, tags, bookings, visitRows] = await Promise.all([
      getAllProjects(),
      getProjectViewTotals(),
      getAllTags().catch(() => []),
      getBookings(new Date(now.getTime() - 86_400_000).toISOString()).catch(() => [] as Booking[]),
      getVisitDayRows(30, now).catch(() => null),
    ]);
    const visits = visitRows ? countVisitsByDay(visitRows, 30, now) : [];
    const upcoming = bookings
      .filter((b) => b.status !== "cancelled" && Date.parse(b.starts_at) >= now.getTime())
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    return {
      projects: {
        total: projects.length,
        published: projects.filter((p) => p.published).length,
        drafts: projects.filter((p) => !p.published).length,
        featured: projects.filter((p) => p.featured).length,
      },
      total_project_views: Object.values(views).reduce((sum, n) => sum + n, 0),
      top_projects: [...projects]
        .sort((a, b) => (views[b.id] ?? 0) - (views[a.id] ?? 0) || a.title.localeCompare(b.title))
        .slice(0, 5)
        .map((p) => ({ title: p.title, slug: p.slug, views: views[p.id] ?? 0 })),
      bookings: {
        pending: bookings.filter((b) => b.status === "pending").length,
        confirmed_upcoming: upcoming.filter((b) => b.status === "confirmed").length,
        next_up: upcoming.slice(0, 5),
      },
      tags: tags.length,
      visits_last_30d: visits.reduce((sum, d) => sum + d.count, 0),
      visits_available: visitRows !== null,
    };
  });

  // ---- Projects -----------------------------------------------------------

  tool("list_projects", "List projects (drafts included) with view counts. Filter by search text, published state or category.", {
    search: z.string().optional().describe("Match against title, slug, tagline and tech"),
    published: z.boolean().optional().describe("true = published only, false = drafts only"),
    category: z.enum(PROJECT_CATEGORIES).optional(),
    limit: z.number().int().min(1).max(100).optional(),
  }, readOnly, async ({ search, published, category, limit }) => {
    const [projects, views] = await Promise.all([getAllProjects(), getProjectViewTotals()]);
    const needle = search?.trim().toLowerCase();
    const rows = projects.filter(
      (p) =>
        (published === undefined || p.published === published) &&
        (!category || p.category === category) &&
        (!needle ||
          [p.title, p.slug, p.tagline, ...p.tech].some((field) => field.toLowerCase().includes(needle))),
    );
    return { count: rows.length, projects: rows.slice(0, limit ?? 100).map((p) => brief(p, views)) };
  });

  tool("get_project", "Get one full project row by id or current slug, including its total views.", selector, readOnly, async (args) => {
    const project = await findProject(args);
    const views = await getProjectViewTotals();
    return { ...project, views: views[project.id] ?? 0 };
  });

  tool(
    "create_project",
    "Add a project. Only title, tagline and one tech tag are required; slug is derived from the title, everything else has a dashboard default. Set published:true only with a cover_url (use list_project_images or upload_project_image first).",
    {
      ...projectFields,
      title: z.string().trim().min(2).max(120),
      tagline: z.string().trim().min(1).max(180),
      tech: z.array(z.string().trim().min(1).max(80)).min(1).max(40),
    },
    write,
    async (args) => {
      const input = projectInputFromCreate(args);
      const data = parseProject(input);
      const db = supabaseDashboard();
      const { count } = await db.from("projects").select("id", { count: "exact", head: true });
      const { data: row, error } = await db
        .from("projects")
        .insert({ ...data, slug: await uniqueSlug(data.slug), sort_order: data.sort_order || (count ?? 0) })
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      invalidate("/dashboard/projects", "/");
      return { created: row, url: `/projects/${(row as Project).slug}` };
    },
  );

  tool(
    "update_project",
    "Edit a project: identify it by id or current_slug, then send only the fields to change. To rename the URL pass a new `slug`.",
    { ...selector, ...projectFields },
    write,
    async ({ id, current_slug, ...patch }) => {
      const existing = await findProject({ id, current_slug });
      const data = parseProject(projectInputFromPatch(projectToInput(existing), patch));
      if (data.slug !== existing.slug) data.slug = await uniqueSlug(data.slug, existing.id);
      const { data: row, error } = await supabaseDashboard()
        .from("projects")
        .update(data)
        .eq("id", existing.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      invalidate("/dashboard/projects", "/", `/projects/${existing.slug}`);
      return { updated: row };
    },
  );

  tool("delete_project", "Remove a project for good. Requires confirm:true - ask the user first, then call again with it.", {
    ...selector,
    confirm: z.literal(true).describe("Must be true: the user has confirmed this deletion"),
  }, destructive, async ({ confirm, ...sel }) => {
    void confirm;
    const existing = await findProject(sel);
    const { error } = await supabaseDashboard().from("projects").delete().eq("id", existing.id);
    if (error) throw new Error(error.message);
    invalidate("/dashboard/projects", "/");
    return { deleted: { id: existing.id, slug: existing.slug, title: existing.title } };
  });

  tool("duplicate_project", "Copy a project into a new unpublished draft with a unique slug and a \"(copy)\" title.", selector, write, async (args) => {
    const source = await findProject(args);
    const copy: Record<string, unknown> = { ...(source as unknown as Record<string, unknown>) };
    delete copy.id; delete copy.created_at; delete copy.updated_at;
    const db = supabaseDashboard();
    const { count } = await db.from("projects").select("id", { count: "exact", head: true });
    const { data: row, error } = await db
      .from("projects")
      .insert({
        ...copy,
        slug: await uniqueSlug(`${source.slug}-copy`),
        title: `${source.title} (copy)`.slice(0, 120),
        published: false,
        featured: false,
        sort_order: count ?? 0,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    invalidate("/dashboard/projects", "/");
    return { duplicated: row };
  });

  tool("set_project_published", "Publish or unpublish one project (publishing requires a cover image).", {
    ...selector,
    published: z.boolean(),
  }, write, async ({ published, ...sel }) => {
    const existing = await findProject(sel);
    if (published && !existing.cover_url) {
      throw new Error("This project has no cover image yet. Add one with update_project (cover_url) before publishing.");
    }
    const { error } = await supabaseDashboard().from("projects").update({ published }).eq("id", existing.id);
    if (error) throw new Error(error.message);
    invalidate("/dashboard/projects", "/", `/projects/${existing.slug}`);
    return { slug: existing.slug, published };
  });

  tool("bulk_set_project_published", "Publish or unpublish several projects at once, by id or slug.", {
    projects: z.array(z.string()).min(1).max(200).describe("Ids or slugs"),
    published: z.boolean(),
  }, write, async ({ projects, published }) => {
    const rows = [];
    for (const value of projects) rows.push(await findProjectLoose(value));
    const unpublished = rows.filter((p) => published && !p.cover_url).map((p) => p.slug);
    if (unpublished.length) throw new Error(`No cover image yet, cannot publish: ${unpublished.join(", ")}`);
    const { error } = await supabaseDashboard()
      .from("projects")
      .update({ published })
      .in("id", rows.map((p) => p.id));
    if (error) throw new Error(error.message);
    invalidate("/dashboard/projects", "/");
    return { updated: rows.map((p) => p.slug), published };
  });

  tool("bulk_delete_projects", "Remove several projects at once. Requires confirm:true - ask the user first.", {
    projects: z.array(z.string()).min(1).max(200).describe("Ids or slugs"),
    confirm: z.literal(true),
  }, destructive, async ({ projects, confirm }) => {
    void confirm;
    const rows = [];
    for (const value of projects) rows.push(await findProjectLoose(value));
    const { error } = await supabaseDashboard()
      .from("projects")
      .delete()
      .in("id", rows.map((p) => p.id));
    if (error) throw new Error(error.message);
    invalidate("/dashboard/projects", "/");
    return { deleted: rows.map((p) => p.slug) };
  });

  tool("reorder_projects", "Set the display order: pass every project id/slug in the new order; the homepage follows it.", {
    order: z.array(z.string()).min(1).max(500),
  }, write, async ({ order }) => {
    const db = supabaseDashboard();
    const rows = [];
    for (const value of order) rows.push(await findProjectLoose(value));
    for (const [index, project] of rows.entries()) {
      const { error } = await db.from("projects").update({ sort_order: index }).eq("id", project.id);
      if (error) throw new Error(error.message);
    }
    invalidate("/dashboard/projects", "/");
    return { order: rows.map((p) => p.slug) };
  });

  // ---- Images -------------------------------------------------------------

  tool("list_project_images", "List images already uploaded to the project-images bucket, so covers/gallery can reuse them by URL.", {
    limit: z.number().int().min(1).max(200).optional(),
  }, readOnly, async ({ limit }) => {
    const storage = supabaseDashboard().storage.from(PROJECT_IMAGE_BUCKET);
    const { data, error } = await storage.list("", { limit: limit ?? 200, sortBy: { column: "created_at", order: "desc" } });
    if (error) throw new Error(error.message);
    return { images: libraryImages(data ?? [], (name) => storage.getPublicUrl(name).data.publicUrl) };
  });

  tool("upload_project_image", "Upload one image (base64, optionally a data: URI) to the project-images bucket and get its public URL for cover_url/gallery. Max 5 MB decoded. Prefer reusing list_project_images when the picture already exists.", {
    image_base64: z.string().min(1).describe("Base64 image bytes, or a data:image/...;base64,… URI"),
    content_type: z.enum(["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"]).optional(),
    filename: z.string().optional().describe("Only used to pick the extension when content_type is omitted"),
  }, write, async ({ image_base64, content_type, filename }) => {
    const dataUri = /^data:([^;,]+)(?:;[^,]*)?,([\s\S]*)$/.exec(image_base64.trim());
    const type = content_type ?? dataUri?.[1] ?? "";
    const bytes = Buffer.from(dataUri ? dataUri[2] : image_base64, "base64");
    if (!type.startsWith("image/")) throw new Error("That is not an image: give content_type like image/png or a data: URI.");
    if (bytes.length === 0) throw new Error("The image data decoded to nothing.");
    if (bytes.length > 5_000_000) throw new Error("Image is larger than 5 MB. Resize/compress it first, then upload again.");
    const extByType: Record<string, string> = {
      "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif",
    };
    const ext = extByType[type] ?? (/\.(\w+)$/.exec(filename ?? "")?.[1] ?? "jpg").toLowerCase();
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error } = await supabaseDashboard().storage
      .from(PROJECT_IMAGE_BUCKET)
      .upload(path, bytes, { contentType: type, upsert: false });
    if (error) throw new Error(error.message);
    const { data } = supabaseDashboard().storage.from(PROJECT_IMAGE_BUCKET).getPublicUrl(path);
    return { url: data.publicUrl, name: path, content_type: type, bytes: bytes.length };
  });

  // ---- Bookings & clients ---------------------------------------------------

  const bookingFilters = {
    status: z.enum(["pending", "confirmed", "cancelled", "all"]).optional(),
    from: z.string().optional().describe("ISO date/time, bookings starting at or after this"),
    to: z.string().optional().describe("ISO date/time, bookings starting before this"),
    search: z.string().optional().describe("Name or email text"),
    limit: z.number().int().min(1).max(200).optional(),
  };

  type BookingFilterArgs = {
    status?: "pending" | "confirmed" | "cancelled" | "all";
    from?: string;
    to?: string;
    search?: string;
    limit?: number;
  };

  async function bookingsFiltered(args: BookingFilterArgs) {
    const from = args.from ?? new Date(Date.now() - 86_400_000).toISOString();
    let rows = await getBookings(from);
    if (args.to) rows = rows.filter((b) => b.starts_at < args.to!);
    if (args.status && args.status !== "all") rows = rows.filter((b) => b.status === args.status);
    const needle = args.search?.trim().toLowerCase();
    if (needle) {
      rows = rows.filter((b) => b.name.toLowerCase().includes(needle) || b.email.toLowerCase().includes(needle));
    }
    return rows.slice(0, args.limit ?? 50);
  }

  tool("list_bookings", "List booking requests from /book (the clients who picked a time), soonest first. Defaults to from yesterday on, pending+confirmed+cancelled.", bookingFilters, readOnly, async (args) => {
    const rows = await bookingsFiltered(args);
    return { count: rows.length, bookings: rows };
  });

  tool("list_clients", "The clients behind the bookings: everyone grouped by email, with booking counts by status, their next upcoming visit and full booking history.", {
    ...bookingFilters,
    include_cancelled_only: z.boolean().optional().describe("If true, only clients whose bookings are all cancelled"),
  }, readOnly, async (args) => {
    const { include_cancelled_only, ...filters } = args;
    const from = filters.from ?? "2000-01-01T00:00:00.000Z";
    let rows = await getBookings(from);
    if (filters.to) rows = rows.filter((b) => b.starts_at < filters.to!);
    let clients = groupClients(rows);
    if (filters.status && filters.status !== "all") {
      clients = clients.filter((c) => c.bookings.some((b) => b.status === filters.status));
    }
    if (include_cancelled_only) clients = clients.filter((c) => c.cancelled === c.total);
    const needle = filters.search?.trim().toLowerCase();
    if (needle) clients = clients.filter((c) => c.name.toLowerCase().includes(needle) || c.email.includes(needle));
    return { count: clients.length, clients: clients.slice(0, filters.limit ?? 100) };
  });

  tool("get_booking", "One booking request by id, with the client's details.", {
    id: z.string(),
  }, readOnly, async ({ id }) => {
    const { data, error } = await supabaseDashboard().from("bookings").select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new Error("No booking with that id.");
    return data;
  });

  const setStatus = async (id: string, status: Booking["status"]) => {
    if (!UUID.test(id)) throw new Error("Unknown booking id.");
    const db = supabaseDashboard();
    const { data: existing, error } = await db.from("bookings").select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!existing) throw new Error("No booking with that id.");
    const { data: row, error: updateError } = await db
      .from("bookings")
      .update({ status })
      .eq("id", id)
      .select("*")
      .single();
    if (updateError) throw new Error(updateError.message);
    invalidate("/dashboard/calendar", "/book");
    return { booking: row, client: { name: (row as Booking).name, email: (row as Booking).email } };
  };

  tool("confirm_booking", "Accept a booking request: the client keeps the slot and can be answered at their email.", {
    id: z.string().describe("Booking id from list_bookings/list_clients"),
  }, write, async ({ id }) => setStatus(id, "confirmed"));

  tool("cancel_booking", "Cancel a booking request: the slot becomes free on /book again.", {
    id: z.string().describe("Booking id from list_bookings/list_clients"),
  }, write, async ({ id }) => setStatus(id, "cancelled"));

  tool("set_booking_status", "Set a booking to pending, confirmed or cancelled by id.", {
    id: z.string(),
    status: z.enum(["pending", "confirmed", "cancelled"]),
  }, write, async ({ id, status }) => setStatus(id, status));

  // ---- Tags ---------------------------------------------------------------

  tool("list_tags", "List dashboard tags (name + hex color), in display order.", undefined, readOnly, async () => {
    return { tags: await getAllTags() };
  });

  async function findTag(selectorValue: { id?: string; name?: string }) {
    const db = supabaseDashboard();
    let query = db.from("tags").select("*");
    if (selectorValue.id) query = query.eq("id", selectorValue.id);
    else if (selectorValue.name) query = query.ilike("name", selectorValue.name);
    else throw new Error("Give either `id` or `name` to identify the tag.");
    const { data, error } = await query.maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new Error("No tag matches that id/name.");
    return data as { id: string; name: string; color: string };
  }

  const tagInput = {
    name: z.string().trim().min(1).max(40),
    color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).describe("Hex color like #cdff41"),
  };

  tool("create_tag", "Add a tag. Names are unique ignoring case.", tagInput, write, async (args) => {
    const data: TagInput = normalizeTagInput(args);
    const db = supabaseDashboard();
    const { count } = await db.from("tags").select("id", { count: "exact", head: true });
    const { data: row, error } = await db.from("tags").insert({ ...data, sort_order: count ?? 0 }).select("*").single();
    if (error) throw new Error(error.code === "23505" ? "That name is already used by another tag." : error.message);
    invalidate("/dashboard/tags");
    return { tag: row };
  });

  tool("update_tag", "Rename/recolour a tag, identified by id or current name.", {
    id: z.string().optional(),
    current_name: z.string().optional(),
    ...tagInput,
  }, write, async ({ id, current_name, ...args }) => {
    const existing = await findTag({ id, name: current_name });
    const data: TagInput = normalizeTagInput(args);
    const { data: row, error } = await supabaseDashboard().from("tags").update(data).eq("id", existing.id).select("*").single();
    if (error) throw new Error(error.code === "23505" ? "That name is already used by another tag." : error.message);
    invalidate("/dashboard/tags");
    return { tag: row };
  });

  tool("delete_tag", "Remove a tag by id or name. Requires confirm:true.", {
    id: z.string().optional(),
    name: z.string().optional(),
    confirm: z.literal(true),
  }, destructive, async ({ confirm, ...sel }) => {
    void confirm;
    const existing = await findTag(sel);
    const { error } = await supabaseDashboard().from("tags").delete().eq("id", existing.id);
    if (error) throw new Error(error.message);
    invalidate("/dashboard/tags");
    return { deleted: existing };
  });

  // ---- Calendar / availability ---------------------------------------------

  tool("get_availability", "Working hours, timezone, slot length and days off, as saved in /dashboard/calendar.", undefined, readOnly, async () => {
    return getAvailability();
  });

  tool("set_availability", "Change booking availability. All fields merge over the saved settings: pass only what changes. hours is a record keyed by weekday \"0\" (Sunday) to \"6\" (Saturday) with {start,end} \"HH:MM\", or null for a day off; an array of 7 also works.", {
    timezone: z.string().optional().describe("IANA zone, e.g. Africa/Cairo or UTC"),
    slot_minutes: z.number().int().min(10).max(240).optional(),
    hours: z.union([z.record(z.string(), dayHours), z.array(dayHours).length(7)]).optional(),
  }, write, async ({ timezone, slot_minutes, hours }) => {
    const current = await getAvailability();
    const mergedRecord: Record<string, { start: string; end: string } | null> = { ...hoursToRecord(current.hours) };
    if (hours) {
      const record = Array.isArray(hours)
        ? Object.fromEntries(hours.map((day, i) => [String(i), day]))
        : hours;
      for (const [day, value] of Object.entries(record)) {
        if (value === null) delete mergedRecord[day];
        else mergedRecord[day] = value;
      }
    }
    const input = normalizeAvailability({
      timezone: timezone ?? current.timezone,
      slotMinutes: slot_minutes ?? current.slotMinutes,
      hours: parseHours(mergedRecord),
    });
    if (timezone) {
      try {
        new Intl.DateTimeFormat("en-US", { timeZone: input.timezone });
      } catch {
        throw new Error(`"${timezone}" is not a real timezone name.`);
      }
    }
    const { error } = await supabaseDashboard()
      .from("availability")
      .upsert({ id: 1, timezone: input.timezone, slot_minutes: input.slotMinutes, hours: hoursToRecord(input.hours) }, { onConflict: "id" });
    if (error) throw new Error(error.message);
    invalidate("/dashboard/calendar", "/book");
    return getAvailability();
  });

  tool("set_day_off", "Mark one calendar day (YYYY-MM-DD) as a day off, or open it again (off:false).", {
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    off: z.boolean(),
  }, write, async ({ date, off }) => {
    if (weekdayOf(date) < 0) throw new Error("That is not a real day.");
    const db = supabaseDashboard();
    const { data } = await db.from("availability").select("days_off").eq("id", 1).maybeSingle();
    const current = (data?.days_off as string[] | null) ?? [];
    const next = off
      ? [...new Set([...current, date])].sort()
      : current.filter((day) => day !== date);
    const { error } = await db.from("availability").upsert({ id: 1, days_off: next }, { onConflict: "id" });
    if (error) throw new Error(error.message);
    invalidate("/dashboard/calendar", "/book");
    return { date, off: next.includes(date), days_off: next };
  });

  // ---- Analytics ------------------------------------------------------------

  tool("get_analytics", "Visits and project views per day for the last N days (default 30), plus per-project totals.", {
    days: z.number().int().min(1).max(365).optional(),
  }, readOnly, async ({ days }) => {
    const range = days ?? 30;
    const today = new Date();
    const [visitRows, viewRows, projects, totals] = await Promise.all([
      getVisitDayRows(range, today).catch(() => null),
      getProjectViewRows(range, today),
      getAllProjects(),
      getProjectViewTotals(),
    ]);
    const titleById = new Map(projects.map((p) => [p.id, p.title]));
    return {
      days: range,
      visits_available: visitRows !== null,
      visits_by_day: visitRows ? countVisitsByDay(visitRows, range, today) : [],
      project_views_by_day: sumViewsByDay(viewRows, range, today),
      project_totals: Object.entries(totals)
        .map(([id, views]) => ({ project: titleById.get(id) ?? id, views }))
        .sort((a, b) => b.views - a.views),
    };
  });

  tool("get_audience", "Who visits: counts by page, language, country and device, and time spent per section, for the last N days (default 30).", {
    days: z.number().int().min(1).max(365).optional(),
  }, readOnly, async ({ days }) => {
    const rows = await getAudienceRows(days ?? 30).catch(() => null);
    if (!rows) return { available: false, note: "visitor_events table missing or unreadable." };
    return {
      available: true,
      events: rows.length,
      by_path: countBy(rows, (r) => r.path || null),
      by_language: countBy(rows, (r) => r.lang || null),
      by_country: countBy(rows, (r) => r.country),
      by_device: countBy(rows, (r) => bucketViewport(r.viewport_width)),
      section_time_ms: sectionTime(rows),
    };
  });

  return server;
}
