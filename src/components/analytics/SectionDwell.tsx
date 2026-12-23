"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { tabSessionId } from "@/lib/analytics/session";

/** A glance shorter than this is not a visit (it also hides React's dev double-effect). */
const MIN_DWELL_MS = 250;

/**
 * Records how long each deck section stays on screen, for the dashboard's
 * "which section holds people" numbers. Renders nothing.
 *
 * The deck passes the section on screen (`null` while the loader is up, so the
 * loading time is not counted) and this posts the previous section's dwell when
 * it changes, or when the page goes away. Failures are ignored: a counter is
 * never worth an error.
 */
export function SectionDwell({ section }: { section: string | null }) {
  const pathname = usePathname();

  useEffect(() => {
    if (!section) return;
    const enteredAt = Date.now();
    return () => {
      const dwellMs = Date.now() - enteredAt;
      if (dwellMs < MIN_DWELL_MS) return;
      void fetch("/api/track", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind: "section",
          path: pathname,
          section,
          dwellMs,
          sessionId: tabSessionId(),
        }),
        keepalive: true,
      }).catch(() => {});
    };
  }, [pathname, section]);

  return null;
}
