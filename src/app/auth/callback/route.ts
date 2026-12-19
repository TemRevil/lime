import { NextResponse, type NextRequest } from "next/server";
import { isAdminEmail } from "@/lib/dashboard/adminEmails";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * Magic-link landing: exchange the code for a session cookie, then check the
 * allowlist — a non-owner who somehow got a link is signed straight back out.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const requested = searchParams.get("next") ?? "/dashboard/projects";
  const next = requested.startsWith("/dashboard") ? requested : "/dashboard/projects";

  if (!code) {
    return NextResponse.redirect(`${origin}/sign-in?error=missing-code`);
  }

  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) {
    return NextResponse.redirect(`${origin}/sign-in?error=sign-in-failed`);
  }
  if (!isAdminEmail(data.user.email)) {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/sign-in?error=not-allowed`);
  }
  return NextResponse.redirect(`${origin}${next}`);
}
