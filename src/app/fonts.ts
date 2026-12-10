import { Inter_Tight } from "next/font/google";

/** One font config, shared by the root layout and by `global-error` (which replaces the layout and needs its own <html>). */
export const interTight = Inter_Tight({
  variable: "--font-inter-tight",
  subsets: ["latin"],
  weight: ["400", "500", "700", "800"],
});
