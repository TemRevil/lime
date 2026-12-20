"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UI } from "@/lib/i18n";

/**
 * The root layout's own chrome: the skip link and the language switch. They follow the route's language,
 * read from the pathname, because the one shared `<html lang="en">` cannot say which language `/ar` is in
 * (the Arabic wrapper inside carries `lang="ar" dir="rtl"` instead).
 */
export function SkipLink() {
  const pathname = usePathname();
  const arabic = pathname === "/ar" || pathname.startsWith("/ar/");
  const t = arabic ? UI.ar : UI.en;
  return (
    <>
      <a className="skipLink" href="#main">
        {t.skipToContent}
      </a>
      {arabic ? (
        <Link className="localeSwitch" href="/" lang="en">
          English
        </Link>
      ) : (
        <Link className="localeSwitch" href="/ar/" lang="ar">
          العربية
        </Link>
      )}
    </>
  );
}
