import { countryFromHeaders, normalizeSectionEvent, normalizeVisit } from "@/lib/analytics/visits";
import { supabaseDashboard } from "@/lib/supabase/dashboard";

function badRequest() {
  return Response.json({ ok: false, error: "Missing path" }, { status: 400 });
}

/**
 * Record one anonymous event: a page visit, or a section dwell.
 *
 * `TrackVisit` posts the path, the viewport size, the referrer and the tab's
 * session id; `SectionDwell` posts which section was on screen and for how
 * long. The country comes from the host's geo header here, as a two-letter
 * code - the IP is never read or stored. `visitor_events` has no policy for the
 * public keys, so only the dashboard's secret key can read the rows back.
 */
export async function POST(request: Request) {
  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    // A malformed body is the same as a missing path.
  }

  try {
    if ((body as { kind?: unknown } | null)?.kind === "section") {
      const row = normalizeSectionEvent(body);
      if (!row) return badRequest();
      const { error } = await supabaseDashboard().from("visitor_events").insert(row);
      if (error) throw new Error(error.message);
      return Response.json({ ok: true });
    }

    const row = normalizeVisit(body, countryFromHeaders(request.headers));
    if (!row) return badRequest();
    const { error } = await supabaseDashboard().from("visitor_events").insert(row);
    if (error) throw new Error(error.message);
    return Response.json({ ok: true });
  } catch {
    // A counter that fails must never break the page it counts.
    return Response.json({ ok: false }, { status: 500 });
  }
}
