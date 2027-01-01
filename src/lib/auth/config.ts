/** Credentials configured in `.env.local` (or the deployment environment) for signing into `/dashboard`. */
export function ownerCredentials(): { email: string; password: string } | null {
  const email = process.env.LOCAL_OWNER_EMAIL?.trim() ?? "";
  const password = process.env.LOCAL_OWNER_PASSWORD ?? "";
  return email && password ? { email, password } : null;
}

export const SESSION_COOKIE_NAME = "lime-dashboard-auth-token";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

/** The session cookie: sent only to the dashboard, and never readable by a script in the page. */
export const SESSION_COOKIE = {
  path: "/dashboard",
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
};
