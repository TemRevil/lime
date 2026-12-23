"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { tabSessionId } from "@/lib/analytics/session";

/** Paths that are never audience: the dashboard itself, the API and error screens. */
const PRIVATE = ["/dashboard", "/api", "/error"];

function isAudience(path: string): boolean {
  return !PRIVATE.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

/**
 * Counts one visit per page and tab session, for the dashboard's audience
 * numbers. Renders nothing; failures are ignored (a counter never breaks a page).
 *
 * It sends only what the plan allows: the path, the viewport size and the
 * referrer. The language is derived from the path server-side, and the country
 * from the host's geo header - never the IP.
 */
export function TrackVisit() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || !isAudience(pathname)) return;
    try {
      const key = `lime:tracked:${pathname}`;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Storage may be unavailable (privacy modes); the page instance still counts once.
    }
    void fetch("/api/track", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        path: pathname,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        referrer: document.referrer,
        sessionId: tabSessionId(),
      }),
      keepalive: true,
    }).catch(() => {});
  }, [pathname]);

  return null;
}
