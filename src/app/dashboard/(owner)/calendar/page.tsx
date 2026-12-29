import type { Metadata } from "next";
import { Empty, SectionHead } from "@/components/dashboard/Section";

export const metadata: Metadata = { title: "Calendar | Dashboard", robots: { index: false, follow: false } };

export default function CalendarPage() {
  return (
    <>
      <SectionHead title="Calendar" icon="calendar" />
      <Empty icon="calendar" title="Nothing here yet" text="This section is not built yet." />
    </>
  );
}
