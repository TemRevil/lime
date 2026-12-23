import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DashboardGate } from "@/components/dashboard/SetupNotice";
import { Overview } from "@/components/dashboard/Overview";
import { getVisitDayRows, getProjectViewRows } from "@/lib/analytics/queries";
import { countVisitsByDay, sumViewsByDay, type DayCount } from "@/lib/analytics/visits";
import { getAllProjects, getProjectViewTotals } from "@/lib/projects/queries";
import { getAllTags } from "@/lib/tags/queries";
import styles from "@/components/dashboard/projects.module.css";

export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false, follow: false },
};

const DAYS = 30;

/**
 * Visits for the chart. A missing `visitor_events` relation only means its
 * migration is not applied yet: the overview says so instead of the page
 * failing. Any other error (an outage, a bad key) still surfaces.
 */
async function loadVisits(days: number, today: Date): Promise<{ series: DayCount[]; available: boolean }> {
  try {
    return { series: countVisitsByDay(await getVisitDayRows(days, today), days, today), available: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!message.includes("does not exist")) throw error;
    return { series: countVisitsByDay([], days, today), available: false };
  }
}

async function DashboardHome() {
  // The range is counted from today, so the page is request-time only (like the homepage).
  await connection();
  const today = new Date();
  const [projects, views, viewRows, visits, tags] = await Promise.all([
    getAllProjects(),
    getProjectViewTotals(),
    getProjectViewRows(DAYS, today),
    loadVisits(DAYS, today),
    getAllTags(),
  ]);
  return (
    <div className={styles.shell}>
      <Overview
        projects={projects}
        views={views}
        viewSeries={sumViewsByDay(viewRows, DAYS, today)}
        visitSeries={visits.series}
        visitsAvailable={visits.available}
        tagCount={tags.length}
      />
    </div>
  );
}

// Blank on --bg until the content streams in (see AGENTS.md: nothing typed before the loader pattern).
export default function DashboardPage() {
  return (
    <Suspense fallback={<main style={{ minHeight: "100dvh" }} />}>
      <DashboardGate>
        <DashboardHome />
      </DashboardGate>
    </Suspense>
  );
}
