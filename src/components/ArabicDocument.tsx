"use client";

import { useEffect } from "react";

/**
 * The one shared `<html>` in the root layout is English in the server markup, so the Arabic route
 * carries its language and direction on an inner wrapper. This also sets the document element itself
 * while `/ar` is mounted, so the browser, translation and assistive tech read the whole document as
 * Arabic. On the way out (the language switch is client-side) it restores the English defaults, so
 * `/` is untouched.
 *
 * It changes no component styles: every layout rule already resolves RTL from the wrapper's `dir`.
 * The post-hydration attribute does not move the viewport scrollbar's already-laid-out side, which is
 * intentionally left as it was so the change carries no visual shift.
 */
export function ArabicDocument() {
  useEffect(() => {
    const root = document.documentElement;
    const previousLang = root.getAttribute("lang");
    const previousDir = root.getAttribute("dir");
    root.setAttribute("lang", "ar");
    root.setAttribute("dir", "rtl");
    return () => {
      if (previousLang === null) root.removeAttribute("lang");
      else root.setAttribute("lang", previousLang);
      if (previousDir === null) root.removeAttribute("dir");
      else root.setAttribute("dir", previousDir);
    };
  }, []);

  return null;
}
