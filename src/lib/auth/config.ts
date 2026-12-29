/** The public address and key of the database, or null when the app has not been set up. */
export function publicKeys(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
}

/** The session cookie: sent only to the dashboard, and never readable by a script in the page. */
export const SESSION_COOKIE = {
  path: "/dashboard",
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
};
