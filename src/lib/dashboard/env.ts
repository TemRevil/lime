/**
 * Env the dashboard needs before it can do anything. Names only, never values:
 * the setup notice on the dashboard pages lists whatever is missing.
 *
 * - `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: the public client.
 * - `SUPABASE_SECRET_KEY`: the server-only key dashboard writes and uploads use.
 */
export function missingDashboardEnv(): string[] {
  const missing: string[] = [];
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  const publishable =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!publishable?.trim()) missing.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret?.trim()) missing.push("SUPABASE_SECRET_KEY");
  return missing;
}

export const dashboardConfigured = () => missingDashboardEnv().length === 0;
