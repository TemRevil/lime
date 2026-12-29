import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { publicKeys, SESSION_COOKIE } from "@/lib/auth/config";
import { isErrorCode } from "@/lib/errors";

const LOGIN = "/dashboard/login";

/**
 * Runs before two kinds of address, where the answer has to be settled before the page starts streaming (with Cache
 * Components the shell goes out as a 200 before a page can call `notFound()` or `redirect()`):
 * `/error/<code>`, where an address that is not one of our codes gets a real 404, and `/dashboard`, where someone who is not
 * signed in is sent to the sign-in page.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) return dashboard(request);
  const code = pathname.split("/")[2] ?? "";
  if (isErrorCode(code)) return NextResponse.next();
  return NextResponse.rewrite(new URL("/_no-such-page", request.url));
}

/**
 * Keeps the session fresh (a page cannot write cookies itself) and turns strangers away early. It is only the first door:
 * the dashboard's layout checks the person is an owner, and the database checks it again on every read and write.
 */
async function dashboard(request: NextRequest) {
  let response = NextResponse.next({ request });
  let signedIn = false;
  const keys = publicKeys();
  if (keys) {
    const db = createServerClient(keys.url, keys.key, {
      cookieOptions: SESSION_COOKIE,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (all, headers) => {
          for (const { name, value } of all) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of all) response.cookies.set(name, value, options);
          for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
        },
      },
    });
    const { data } = await db.auth.getClaims();
    signedIn = Boolean(data?.claims);
  }
  const { pathname } = request.nextUrl;
  if (pathname === LOGIN || (signedIn && pathname !== "/dashboard")) return response;

  // The dashboard itself is only its first section's address.
  const away = NextResponse.redirect(new URL(signedIn ? "/dashboard/projects" : LOGIN, request.url));
  // Whatever happened to the session (refreshed, or over and cleared) goes with them.
  for (const cookie of response.cookies.getAll()) away.cookies.set(cookie);
  return away;
}

export const config = {
  matcher: ["/error/:path*", "/dashboard/:path*"],
};
