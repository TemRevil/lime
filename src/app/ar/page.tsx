import { existsSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Deck } from "@/components/Deck";
import { AR_CONTENT } from "@/lib/i18n";
import { staticProjectCards, toProjectSummary } from "@/lib/projects/portfolio";
import { getPublishedProjects } from "@/lib/projects/public";

export const metadata: Metadata = {
  title: "محفظة مهند درويش | مطوّر برمجيات",
  description: "محفظة أعمال مطوّر برمجيات.",
  alternates: {
    canonical: "/ar",
    languages: { en: "/", ar: "/ar" },
  },
};

export default function HomeAr() {
  return (
    <main id="main">
      {/* Same contract as the English home: nothing while the content streams in, only the page colour. */}
      <Suspense fallback={null}>
        <PortfolioAr />
      </Suspense>
    </main>
  );
}

/**
 * The about/stack copy stays the hand-kept Arabic counterpart in `lib/i18n.ts` (those `entries` rows have
 * no Arabic columns). The project index mirrors the English home: it reads the same published `projects`
 * rows and maps their `*_ar` fields (the mapper falls back to English for a blank Arabic field). When the
 * database is unavailable or has no published rows, the hand-written Arabic cards keep the slide populated.
 * The portrait follows the same rule as `/`: a real `public/portrait.webp` replaces the placeholder.
 */
async function PortfolioAr() {
  await connection();
  const portraitSrc = existsSync(path.join(process.cwd(), "public", "portrait.webp")) ? "/portrait.webp" : null;

  let projects = staticProjectCards(AR_CONTENT.projects);
  try {
    const rows = await getPublishedProjects();
    if (rows.length > 0) projects = rows.map((row) => toProjectSummary(row, "ar"));
  } catch {
    // No database configured, or a local one without the rows: the static Arabic index is the fallback.
  }

  return <Deck content={AR_CONTENT} projects={projects} portraitSrc={portraitSrc} locale="ar" />;
}
