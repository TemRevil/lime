import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, SESSION_COOKIE_NAME } from "@/lib/auth/config";
import { verifySessionToken } from "@/lib/auth/token";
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
 * Turns strangers away early using the signed session cookie. It is only the first door: the dashboard's layout,
 * queries, and actions verify the session again on every request.
 */
function dashboard(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const signedIn = Boolean(verifySessionToken(token));
  const { pathname } = request.nextUrl;
  if (pathname === LOGIN || (signedIn && pathname !== "/dashboard")) return NextResponse.next({ request });

  // The dashboard itself is only its first section's address.
  const away = NextResponse.redirect(new URL(signedIn ? "/dashboard/projects" : LOGIN, request.url));
  if (!signedIn && token) away.cookies.set(SESSION_COOKIE_NAME, "", { ...SESSION_COOKIE, maxAge: 0 });
  return away;
}

export const config = {
  matcher: ["/error/:path*", "/dashboard/:path*"],
};
