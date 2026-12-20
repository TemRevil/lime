import type { ReactNode } from "react";
import { lemonada } from "../fonts";

/**
 * The Arabic document inside the shared English `<html>`: `lang`/`dir` and Lemonada live on this wrapper
 * (`.arLocale` in `globals.css` swaps the body font to Lemonada for everything within). English keeps
 * `/` exactly as it was; only `/ar` is Arabic.
 */
export default function ArLayout({ children }: { children: ReactNode }) {
  return (
    <div lang="ar" dir="rtl" className={`arLocale ${lemonada.variable}`}>
      {children}
    </div>
  );
}
