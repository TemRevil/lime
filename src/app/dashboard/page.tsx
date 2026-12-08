import type { Metadata } from "next";
import { Aside } from "@/components/dashboard/Aside";

export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false, follow: false },
};

// The dashboard is built here: a floating aside on the site's background colour, the page itself still empty.
export default function DashboardPage() {
  return (
    <>
      <Aside />
      <main style={{ minHeight: "100dvh" }} />
    </>
  );
}
