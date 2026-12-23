import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DashboardGate } from "@/components/dashboard/SetupNotice";
import { AudienceView } from "@/components/dashboard/AudienceView";
import { getAudienceRows, rollupVisits } from "@/lib/analytics/queries";
import type { AudienceRow } from "@/lib/analytics/audience";
import styles from "@/components/dashboard/projects.module.css";

export const metadata: Metadata = {
  title: "Audience · Dashboard",
  robots: { index: false, follow: false },
};

const DAYS = 30;

async function AudiencePage() {
  // The window ends today, so the page is request-time only.
  await connection();
  // Keep the raw events to 90 days: fold what is older into the daily totals.
  // A database without the function yet only means the migration is not applied.
  await rollupVisits().catch(() => undefined);

  let rows: AudienceRow[];
  try {
    rows = await getAudienceRows(DAYS);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!message.includes("does not exist")) throw error;
    return (
      <div className={styles.shell}>
        <h1 className={styles.title}>Audience</h1>
        <p className={styles.notice}>
          Audience needs the <code>visitor_events</code> migration (see{" "}
          <code>docs/dashboard-audience.md</code>).
        </p>
      </div>
    );
  }

  return (
    <div className={styles.shell}>
      <AudienceView rows={rows} />
    </div>
  );
}

// Blank on --bg until the content streams in (see AGENTS.md: nothing typed before the loader pattern).
export default function Page() {
  return (
    <Suspense fallback={<main style={{ minHeight: "100dvh" }} />}>
      <DashboardGate>
        <AudiencePage />
      </DashboardGate>
    </Suspense>
  );
}
