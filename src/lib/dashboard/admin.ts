import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "./session";

/** Env vars the dashboard needs before it can do anything. Names only — never values. */
export function missingDashboardEnv(): string[] {
  const required = [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "DASHBOARD_PASSWORD",
  ] as const;
  const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const missing: string[] = required.filter((name) => !process.env[name]?.trim());
  if (publishable?.trim() && missing.includes("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY")) {
    missing.splice(missing.indexOf("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), 1);
  }
  return missing;
}

export const dashboardConfigured = () => missingDashboardEnv().length === 0;

async function hasOwnerSession(): Promise<boolean> {
  const secret = process.env.DASHBOARD_PASSWORD;
  if (!secret) return false;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return verifySessionToken(token, secret);
}

/**
 * The single door to every dashboard write. The proxy keeps anonymous visitors
 * out of /dashboard, but server actions are POST endpoints anyone can call, so
 * each action re-verifies the signed owner-session cookie here.
 */
export async function requireAdmin(): Promise<string> {
  const missing = missingDashboardEnv();
  if (missing.length > 0) {
    throw new Error(`Dashboard is not configured yet (missing: ${missing.join(", ")})`);
  }
  if (!(await hasOwnerSession())) throw new Error("Forbidden: owner sign-in required");
  return "owner";
}

/** For pages: true only with a valid owner session. Signed-out visitors never reach here (proxy redirects). */
export async function isAdmin(): Promise<boolean> {
  try {
    return await hasOwnerSession();
  } catch {
    return false;
  }
}
