/**
 * Env the dashboard needs before it can do anything. Names only, never values:
 * the setup notice on the dashboard pages lists whatever is missing.
 *
 * - `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: the Supabase client.
 * - `DASHBOARD_OWNER_SECRET`: the `x-owner-secret` header RLS checks for writes.
 */
const REQUIRED = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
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
