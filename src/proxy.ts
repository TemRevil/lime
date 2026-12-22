import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { isErrorCode } from "@/lib/errors";
import { dashboardConfigured } from "@/lib/dashboard/env";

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
 * /dashboard is owner-only. Here we only check that a Better Auth session
 * cookie exists (optimistic, instant redirect); the real session is validated
 * against the database on every page (`lib/dashboard/admin.ts` -> isAdmin) and
 * again in every server action (requireAdmin). Runs only on /dashboard and
 * /error (see matcher), so the public site pays nothing.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/error/")) return errorGate(request);
  if (!pathname.startsWith("/dashboard")) return NextResponse.next();

  if (!dashboardConfigured()) return NextResponse.next(); // setup notice page explains what is missing

  if (!getSessionCookie(request)) {
    const signIn = new URL("/sign-in", request.url);
    signIn.searchParams.set("next", pathname);
    return NextResponse.redirect(signIn);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/error/:path*"],
};
