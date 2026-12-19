import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isErrorCode } from "@/lib/errors";
import { isAdminEmail } from "@/lib/dashboard/adminEmails";

/**
 * `/error/<code>` is a page for a status the app does not send itself. With Cache Components the shell streams out with a
 * 200 before a page can call `notFound()`, so an address that is not one of our codes is turned away here, before streaming
 * starts, and answers a real 404 with the not-found page.
 */
function errorGate(request: NextRequest) {
  const code = request.nextUrl.pathname.split("/")[2] ?? "";
  if (isErrorCode(code)) return NextResponse.next();
  return NextResponse.rewrite(new URL("/_no-such-page", request.url));
}

/**
 * /dashboard is owner-only (Supabase Auth magic link + email allowlist):
 * signed-out visitors go to /sign-in, signed-in non-owners get the shared 403 screen.
 * Every server action re-checks the same allowlist (lib/dashboard/admin.ts) — this is UX, not the boundary.
 * Runs only on /dashboard and /error (see matcher), so the public site pays nothing.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/error/")) return errorGate(request);
  if (!pathname.startsWith("/dashboard")) return NextResponse.next();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next(); // setup notice page explains what is missing

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const signIn = new URL("/sign-in", request.url);
    signIn.searchParams.set("next", pathname);
    return NextResponse.redirect(signIn);
  }
  if (!isAdminEmail(user.email)) {
    return NextResponse.rewrite(new URL("/error/403", request.url));
  }
  return response;
}

export const config = {
  matcher: ["/dashboard/:path*", "/error/:path*"],
};
