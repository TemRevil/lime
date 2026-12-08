import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false, follow: false },
};

// A clean page on the site's background colour; the dashboard is built here.
export default function DashboardPage() {
  return <main style={{ minHeight: "100dvh" }} />;
}
