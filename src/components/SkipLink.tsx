"use client";

import { usePathname } from "next/navigation";
import { UI } from "@/lib/i18n";

/**
 * The first thing a keyboard user meets: jump past the dock straight into the content. It follows the
 * route's language, read from the pathname, because the one shared `<html lang="en">` cannot say which
 * language `/ar` is in (the Arabic wrapper inside carries `lang="ar" dir="rtl"` instead).
 */
export function SkipLink() {
  const pathname = usePathname();
  const arabic = pathname === "/ar" || pathname.startsWith("/ar/");
  return (
    <a
      className="skipLink"
      href="#main"
      // It renders outside the Arabic route wrapper, so carry its language and direction itself.
      {...(arabic ? { lang: "ar", dir: "rtl" } : {})}
    >
      {(arabic ? UI.ar : UI.en).skipToContent}
    </a>
  );
}
