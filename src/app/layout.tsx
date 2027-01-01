import { Suspense } from "react";
import type { Metadata } from "next";
import { TrackVisit } from "@/components/analytics/TrackVisit";
import { SkipLink } from "@/components/SkipLink";
import { ibmPlexSansArabic, interTight, spaceGrotesk } from "./fonts";
import "./globals.css";
import "@/styles/utilities.css";

/** The canonical site origin; set NEXT_PUBLIC_SITE_URL in production (Vercel URLs are inferred). */
const siteOrigin =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ??
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined);

export const metadata: Metadata = {
  ...(siteOrigin ? { metadataBase: new URL(siteOrigin) } : {}),
  title: "Mohand's Portfolio | Software Engineer",
  description: "Developer portfolio.",
  manifest: "/site.webmanifest",
};

export const viewport = { themeColor: "#ebeee0" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${interTight.variable} ${spaceGrotesk.variable} ${ibmPlexSansArabic.variable}`}
    >
      {/* Browser extensions (e.g. Grammarly) add data-* attributes to <body> before hydration. */}
      <body suppressHydrationWarning>
        {/* usePathname inside SkipLink is unknown only on dynamic routes (e.g. a project page): stream it there, prerender it elsewhere. */}
        <Suspense fallback={null}>
          <SkipLink />
        </Suspense>
        {/* The audience counter; it skips the dashboard itself and renders nothing. */}
        <Suspense fallback={null}>
          <TrackVisit />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
