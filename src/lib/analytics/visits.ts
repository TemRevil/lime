/**
 * Which language of the site a path belongs to.
 *
 * `/ar` is a real route prefix (Arabic is a concrete route, not a `[lang]`
 * segment), so only `/ar` itself and paths under it are Arabic; `/arabic` is not.
 */
export function langFromPath(path: string): "en" | "ar" {
  return path === "/ar" || path.startsWith("/ar/") ? "ar" : "en";
}

/** One bar of a daily chart: the day (`YYYY-MM-DD`) and its count. */
export type DayCount = { day: string; count: number };

/** A `YYYY-MM-DD` Postgres date, or "" when it is not a real day. */
function dayOf(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  return Number.isNaN(Date.parse(`${value}T00:00:00Z`)) ? "" : value;
}

/**
 * The last `days` days ending at `today`, oldest first, every day present.
 *
 * Days are counted in UTC so the chart is the same whatever timezone the
 * dashboard is opened in; `viewed_on` is a plain date from Postgres.
 */
function series(byDay: Map<string, number>, days: number, today: Date): DayCount[] {
  if (!Number.isFinite(days) || days < 1) return [];
  const end = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const out: DayCount[] = [];
  for (let offset = days - 1; offset >= 0; offset--) {
    const day = new Date(end - offset * 86_400_000).toISOString().slice(0, 10);
    out.push({ day, count: byDay.get(day) ?? 0 });
  }
  return out;
}

/** Visits per day over the last `days` days, from one row per visit. */
export function countVisitsByDay(
  rows: readonly { viewed_on: string }[],
  days: number,
  today: Date,
): DayCount[] {
  const byDay = new Map<string, number>();
  for (const row of rows) {
    const day = dayOf(row.viewed_on);
    if (!day) continue;
    byDay.set(day, (byDay.get(day) ?? 0) + 1);
  }
  return series(byDay, days, today);
}

/** Project views per day over the last `days` days, from the per-day rows. */
export function sumViewsByDay(
  rows: readonly { viewed_on: string; count: number | string }[],
  days: number,
  today: Date,
): DayCount[] {
  const byDay = new Map<string, number>();
  for (const row of rows) {
    const day = dayOf(row.viewed_on);
    const count = Number(row.count);
    if (!day || !Number.isFinite(count) || count <= 0) continue;
    byDay.set(day, (byDay.get(day) ?? 0) + count);
  }
  return series(byDay, days, today);
}

/** One accepted visit, shaped for the `visitor_events` row. */
export type VisitInsert = {
  path: string;
  lang: "en" | "ar";
  viewport_width: number | null;
  viewport_height: number | null;
  country: string | null;
  referrer: string | null;
  session_id: string | null;
};

/** One accepted section dwell, shaped for the `visitor_events` row. */
export type SectionInsert = {
  path: string;
  lang: "en" | "ar";
  section: string;
  dwell_ms: number | null;
  session_id: string | null;
};

const MAX_PATH = 300;
const MAX_REFERRER = 500;
const MAX_SECTION = 40;
const MAX_VIEWPORT = 10_000;
const MAX_DWELL_MS = 86_400_000;

/**
 * The visitor's country, as a two-letter code, from the host's geo header.
 *
 * Only the code is ever kept: the IP itself is never read or stored.
 * Vercel sends `x-vercel-ip-country`; Cloudflare sends `cf-ipcountry`.
 */
export function countryFromHeaders(headers: Headers): string | null {
  const raw = headers.get("x-vercel-ip-country") ?? headers.get("cf-ipcountry") ?? "";
  const code = raw.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(code) ? code : null;
}

function countryCode(value: string | null): string | null {
  const code = value?.trim().toUpperCase() ?? "";
  return /^[A-Z]{2}$/.test(code) ? code : null;
}

function viewport(value: unknown): number | null {
  const size = typeof value === "number" ? value : Number.NaN;
  return Number.isInteger(size) && size > 0 && size <= MAX_VIEWPORT ? size : null;
}

/** A random tab-session id, as the tracker makes it: short, lowercase, no spaces. */
function sessionId(value: unknown): string | null {
  return typeof value === "string" && /^[a-z0-9-]{8,64}$/i.test(value) ? value : null;
}

/** The path every event carries: trimmed, capped, or "" when there is none. */
function cleanPath(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, MAX_PATH) : "";
}

/**
 * Validates what a browser sent and shapes it for the `visitor_events` row.
 *
 * Never trusts the body: the language is derived from the path (so an Arabic
 * page cannot be posted as English), text is capped and sizes must be real
 * numbers. Returns null when there is nothing worth recording.
 */
export function normalizeVisit(input: unknown, country: string | null): VisitInsert | null {
  if (!input || typeof input !== "object") return null;
  const body = input as Record<string, unknown>;
  const path = cleanPath(body.path);
  if (!path) return null;
  const referrer =
    typeof body.referrer === "string" && body.referrer.trim()
      ? body.referrer.trim().slice(0, MAX_REFERRER)
      : null;
  return {
    path,
    lang: langFromPath(path),
    viewport_width: viewport(body.viewportWidth),
    viewport_height: viewport(body.viewportHeight),
    country: countryCode(country),
    referrer,
    session_id: sessionId(body.sessionId),
  };
}

/**
 * Validates one section dwell: which section was on screen and for how long.
 *
 * The country and screen size belong to the page view that opened the
 * session, so a dwell only carries the path, the section, the time and the
 * session id that ties the events together.
 */
export function normalizeSectionEvent(input: unknown): SectionInsert | null {
  if (!input || typeof input !== "object") return null;
  const body = input as Record<string, unknown>;
  const path = cleanPath(body.path);
  const section = typeof body.section === "string" ? body.section.trim().slice(0, MAX_SECTION) : "";
  if (!path || !section) return null;
  const dwell = typeof body.dwellMs === "number" ? body.dwellMs : Number.NaN;
  return {
    path,
    lang: langFromPath(path),
    section,
    dwell_ms: Number.isInteger(dwell) && dwell >= 0 && dwell <= MAX_DWELL_MS ? dwell : null,
    session_id: sessionId(body.sessionId),
  };
}
