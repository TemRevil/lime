import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardGate } from "@/components/dashboard/SetupNotice";
import { TagList } from "@/components/dashboard/TagList";
import { getAllTags } from "@/lib/tags/queries";
import styles from "@/components/dashboard/tags.module.css";

export const metadata: Metadata = {
  title: "Tags · Dashboard",
  robots: { index: false, follow: false },
};

async function TagsPage() {
  const tags = await getAllTags();
  return (
    <div className={styles.shell}>
      <TagList initial={tags} />
    </div>
  );
}

// Blank on --bg until the tags read streams in (see AGENTS.md: nothing typed before the loader pattern).
export default function Page() {
  return (
    <Suspense fallback={<main style={{ minHeight: "100dvh" }} />}>
      <DashboardGate>
        <TagsPage />
      </DashboardGate>
    </Suspense>
  );
}
