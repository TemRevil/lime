/**
 * Env the dashboard needs before it can do anything. Names only, never values:
 * the setup notice on the dashboard and sign-in pages lists whatever is missing.
 *
 * - `DATABASE_URL`: Supabase Postgres, used by Better Auth (server only).
 * - `BETTER_AUTH_SECRET`: signs the session cookies (32+ random chars).
 * - `DASHBOARD_EMAIL`: the one owner account allowed in.
 * - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`: the Google OAuth client (Google Cloud console).
 * - `DASHBOARD_OWNER_SECRET`: the `x-owner-secret` header RLS checks for writes.
 */
const REQUIRED = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "DATABASE_URL",
  "BETTER_AUTH_SECRET",
  "DASHBOARD_EMAIL",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "DASHBOARD_OWNER_SECRET",
] as const;

export function missingDashboardEnv(): string[] {
  const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const missing: string[] = REQUIRED.filter((name) => !process.env[name]?.trim());
  if (publishable?.trim() && missing.includes("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY")) {
    missing.splice(missing.indexOf("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), 1);
  }
  return missing;
}

export const dashboardConfigured = () => missingDashboardEnv().length === 0;
