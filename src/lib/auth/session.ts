import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { cache } from "react";
import { publicKeys, SESSION_COOKIE } from "./config";

/**
 * The database as the signed-in person, not as the server: the publishable key plus their session, so the database's own
 * rules decide what they may read and change. The dashboard uses this and never `supabaseDashboard()`, which skips those rules.
 */
export async function supabaseSession(): Promise<SupabaseClient> {
  const keys = publicKeys();
  if (!keys) throw new Error("NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be set (see .env.example)");
  // The session is checked against the clock, so it belongs to a request, never to a prerender.
  await connection();
  const jar = await cookies();
  return createServerClient(keys.url, keys.key, {
    cookieOptions: SESSION_COOKIE,
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (all) => {
        try {
          for (const { name, value, options } of all) jar.set(name, value, options);
        } catch {
          // A page cannot set cookies, only an action can; `src/proxy.ts` keeps the session fresh for pages.
        }
      },
    },
  });
}

export type Member = { id: string; email: string };

/**
 * The person at the dashboard, or null. Signed in is not enough: anyone can register an account, so they must also be in
 * `dashboard_members`. Asked afresh on every request, so someone removed is out at once.
 */
export const getMember = cache(async (): Promise<Member | null> => {
  const db = await supabaseSession();
  const { data } = await db.auth.getUser();
  if (!data.user) return null;
  const { data: row, error } = await db.from("dashboard_members").select("user_id").eq("user_id", data.user.id).maybeSingle();
  if (error) throw new Error(error.message);
  return row ? { id: data.user.id, email: data.user.email ?? "" } : null;
});
