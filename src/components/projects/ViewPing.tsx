"use client";

import { useEffect } from "react";

/** Slugs already pinged by this page instance (a dev double-effect must not count twice). */
const sent = new Set<string>();

/**
 * Counts one view of a project page, once per tab session.
 *
 * Renders nothing. It runs on the client on purpose: the server render of a
 * project page also happens for link prefetches and metadata, which would count
 * viewers who never saw it. Failures are ignored: a counter is never worth an error.
 */
export function ViewPing({ slug }: { slug: string }) {
  useEffect(() => {
    if (sent.has(slug)) return;
    sent.add(slug);
    try {
      const key = `lime:viewed:${slug}`;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Storage may be unavailable (privacy modes); the page instance still counts once.
    }
    void fetch("/api/views", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slug }),
      keepalive: true,
    }).catch(() => {});
  }, [slug]);
  return null;
}
