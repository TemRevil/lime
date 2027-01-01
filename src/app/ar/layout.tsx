import type { ReactNode } from "react";
import { ArabicDocument } from "@/components/ArabicDocument";
import { ibmPlexSansArabic } from "../fonts";

/**
 * The Arabic document inside the shared English `<html>`: `lang`/`dir` and IBM Plex Sans Arabic live on this wrapper
 * (`.arLocale` in `globals.css` swaps the body font to it for everything within). English keeps
 * `/` exactly as it was; only `/ar` is Arabic.
 */
export default function ArLayout({ children }: { children: ReactNode }) {
  return (
    <div lang="ar" dir="rtl" className={`arLocale ${ibmPlexSansArabic.variable}`}>
      <ArabicDocument />
      {children}
    </div>
  );
}
