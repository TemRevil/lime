import { existsSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Deck } from "@/components/Deck";
import { AR_CONTENT } from "@/lib/i18n";
import { staticProjectCards } from "@/lib/projects/portfolio";

export const metadata: Metadata = {
  title: "محفظة مهند درويش | مطوّر برمجيات",
  description: "محفظة أعمال مطوّر برمجيات.",
  alternates: {
    canonical: "/ar/",
    languages: { en: "/", ar: "/ar/" },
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
 * Arabic content comes from `lib/i18n.ts`, not the database: the rows are English, and `/ar/` shows only
 * Arabic. The portrait follows the same rule as `/`: a real `public/portrait.webp` replaces the placeholder.
 */
function PortfolioAr() {
  const portraitSrc = existsSync(path.join(process.cwd(), "public", "portrait.webp")) ? "/portrait.webp" : null;
  return (
    <Deck
      content={AR_CONTENT}
      projects={staticProjectCards(AR_CONTENT.projects)}
      portraitSrc={portraitSrc}
      locale="ar"
    />
  );
}
