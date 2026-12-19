import "server-only";
import { supabaseServer } from "@/lib/supabase/server";
import { isAdminEmail } from "./adminEmails";

/** Env vars the dashboard needs before it can do anything. Names only — never values. */
export function missingDashboardEnv(): string[] {
  const required = [
    "NEXT_PUBLIC_SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
  ] as const;
  const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const missing: string[] = required.filter((name) => !process.env[name]?.trim());
  if (!publishable?.trim()) missing.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  return missing;
}

export const dashboardConfigured = () => missingDashboardEnv().length === 0;

/** The signed-in user if (and only if) their email is allowlisted. getUser() revalidates with Supabase. */
async function adminUser() {
  if (!dashboardConfigured()) return null;
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user && isAdminEmail(user.email) ? user : null;
}

/**
 * The single door to every dashboard write. The proxy keeps anonymous visitors
 * out of /dashboard, but server actions are POST endpoints anyone can call, so
 * each action re-checks the Supabase session + email allowlist here.
 */
export async function requireAdmin(): Promise<string> {
  const missing = missingDashboardEnv();
  if (missing.length > 0) {
    throw new Error(`Dashboard is not configured yet (missing: ${missing.join(", ")})`);
  }
  const user = await adminUser();
  if (!user) throw new Error("Forbidden: owner sign-in required");
  return user.email ?? user.id;
}

/** For pages: true only when signed in as an allowlisted owner. Signed-out visitors never reach here (proxy redirects). */
export async function isAdmin(): Promise<boolean> {
  try {
    return (await adminUser()) !== null;
  } catch {
    return false;
  }
}
