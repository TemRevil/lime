import { supabaseDashboard } from "@/lib/supabase/dashboard";

/**
 * Count one view of a published project.
 *
 * The project page pings this once per tab session (`ViewPing`); the database
 * function ignores every slug that is not a published project. The counter is
 * private: `project_views` has no policy for the public keys, so only the
 * dashboard's secret key can read it back.
 */
export async function POST(request: Request) {
  let slug = "";
  try {
    const body = (await request.json()) as { slug?: unknown };
    if (typeof body.slug === "string") slug = body.slug.trim();
  } catch {
    // A malformed body is the same as a missing slug.
  }
  if (!slug) return Response.json({ ok: false, error: "Missing slug" }, { status: 400 });

  try {
    const { error } = await supabaseDashboard().rpc("record_project_view", { p_slug: slug });
    if (error) throw new Error(error.message);
    return Response.json({ ok: true });
  } catch {
    // A counter that fails must never break the page it counts.
    return Response.json({ ok: false }, { status: 500 });
  }
}
