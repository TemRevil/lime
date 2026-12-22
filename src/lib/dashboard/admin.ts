import "server-only";
import { headers } from "next/headers";
import { getAuth } from "@/lib/auth";
import { missingDashboardEnv } from "./env";
import { isOwnerEmail } from "./owner";

export { missingDashboardEnv } from "./env";

/** The current Better Auth session, but only when it belongs to the one owner email. */
async function ownerSession() {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session || !isOwnerEmail(session.user.email, process.env.DASHBOARD_EMAIL)) return null;
  return session;
}

/**
 * The single door to every dashboard write. The proxy keeps visitors without a
 * session cookie out of /dashboard, but server actions are POST endpoints
 * anyone can call, so each action re-verifies the session here and checks the
 * owner email again.
 */
export async function requireAdmin(): Promise<string> {
  const missing = missingDashboardEnv();
  if (missing.length > 0) {
    throw new Error(`Dashboard is not configured yet (missing: ${missing.join(", ")})`);
  }
  const session = await ownerSession();
  if (!session) throw new Error("Forbidden: owner sign-in required");
  return session.user.id;
}

/** For pages: true only with a valid session for the owner email. */
export async function isAdmin(): Promise<boolean> {
  try {
    if (missingDashboardEnv().length > 0) return false;
    return Boolean(await ownerSession());
  } catch {
    return false;
  }
}
