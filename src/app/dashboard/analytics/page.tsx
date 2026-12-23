import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DashboardGate } from "@/components/dashboard/SetupNotice";
import { AnalyticsView, type AnalyticsRow } from "@/components/dashboard/AnalyticsView";
import { getProjectViewRows } from "@/lib/analytics/queries";
import { sumViewsByDay } from "@/lib/analytics/visits";
import { getAllProjects } from "@/lib/projects/queries";
import { sumViewTotals } from "@/lib/projects/views";
import styles from "@/components/dashboard/projects.module.css";

export const metadata: Metadata = {
  title: "Analytics · Dashboard",
  robots: { index: false, follow: false },
};

const RANGES = [7, 30, 90] as const;

async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const params = await searchParams;
  const days = RANGES.find((range) => String(range) === params.days) ?? 30;
  // The range ends today, so the page is request-time only; awaiting searchParams can still resolve prerendering.
  await connection();
  const today = new Date();
  // The window just before the current one, for the change figure.
  const previousEnd = new Date(today.getTime() - days * 86_400_000);

  const [projects, currentRows, previousRows] = await Promise.all([
    getAllProjects(),
    getProjectViewRows(days, today),
    getProjectViewRows(days, previousEnd),
  ]);
  const current = sumViewTotals(currentRows);
  const previous = sumViewTotals(previousRows);

  const rows: AnalyticsRow[] = projects.map((project) => ({
    project: { id: project.id, title: project.title, published: project.published },
    current: current[project.id] ?? 0,
    previous: previous[project.id] ?? 0,
    series: sumViewsByDay(
      currentRows.filter((row) => row.project_id === project.id),
      days,
      today,
    ).map((day) => day.count),
  }));

  return (
    <div className={styles.shell}>
      <AnalyticsView days={days} rows={rows} />
    </div>
  );
}

// Blank on --bg until the content streams in (see AGENTS.md: nothing typed before the loader pattern).
export default function Page(props: PageProps<"/dashboard/analytics">) {
  return (
    <Suspense fallback={<main style={{ minHeight: "100dvh" }} />}>
      <DashboardGate>
        <AnalyticsPage searchParams={props.searchParams} />
      </DashboardGate>
    </Suspense>
  );
}
