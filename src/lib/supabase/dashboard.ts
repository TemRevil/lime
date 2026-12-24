import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * The owner's DB client (MCP tools, bookings, counters): the server-only Supabase secret (service role) key.
 *
 * The secret key bypasses RLS, so the server can read drafts, write rows and
 * upload images without any owner header. The browser only ever gets the
 * publishable key, and public pages see published rows alone.
 * Server-only by construction: never import it from client code.
 */
let client: SupabaseClient | null = null;

export function supabaseDashboard(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL must be set (see .env.example)");
  }
  if (!key) {
    throw new Error("SUPABASE_SECRET_KEY must be set (see .env.example)");
  }
  client ??= createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

export const PROJECT_IMAGE_BUCKET = "project-images";
