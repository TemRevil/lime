import { IBM_Plex_Sans_Arabic, Inter_Tight, Space_Grotesk } from "next/font/google";

/** One font config, shared by the root layout and by `global-error` (which replaces the layout and needs its own <html>). */
export const interTight = Inter_Tight({
  variable: "--font-inter-tight",
  subsets: ["latin"],
  weight: ["400", "500", "700", "800"],
});

export const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

/** Arabic for `/ar` (see `app/ar/layout.tsx`): IBM Plex Sans Arabic carries both Arabic and Latin, so tech names stay in it too. */
export const ibmPlexSansArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-ibm-plex-arabic",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
});
