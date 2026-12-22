import { NextResponse, type NextRequest } from "next/server";
import { isErrorCode } from "@/lib/errors";

/**
 * `/error/<code>` is a page for a status the app does not send itself. With Cache Components the shell streams out with a
 * 200 before a page can call `notFound()`, so an address that is not one of our codes is turned away here, before streaming
 * starts, and answers a real 404 with the not-found page.
 */
export function proxy(request: NextRequest) {
  const code = request.nextUrl.pathname.split("/")[2] ?? "";
  if (isErrorCode(code)) return NextResponse.next();
  return NextResponse.rewrite(new URL("/_no-such-page", request.url));
}

export const config = {
  matcher: ["/error/:path*"],
};
