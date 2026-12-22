import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Dashboard DB client: the existing publishable key plus the `x-owner-secret`
 * header (DASHBOARD_OWNER_SECRET, a separate server-only value from the
 * Google sign-in credentials), which the RLS policies check
 * (see supabase/migrations/20261220000000_projects_owner_header_rls.sql).
 * Server-only by construction; callers must pass requireAdmin() first.
 */
let client: SupabaseClient | null = null;

export function supabaseDashboard(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const secret = process.env.DASHBOARD_OWNER_SECRET;
  if (!url || !key) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be set (see .env.example)");
  }
  if (!secret) {
    throw new Error("DASHBOARD_OWNER_SECRET must be set (see .env.example)");
  }
  client ??= createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "x-owner-secret": secret } },
  });
  return client;
}

export const PROJECT_IMAGE_BUCKET = "project-images";
