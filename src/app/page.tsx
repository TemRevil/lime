import { existsSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Deck } from "@/components/Deck";
import { ErrorScreen } from "@/components/errors/ErrorScreen";
import { ContentError, getContent, type Content } from "@/lib/content";
import { ERRORS } from "@/lib/errors";
import { toProjectSummary, type ProjectSummaryRecord } from "@/lib/projects/portfolio";
import { getPublishedProjects } from "@/lib/projects/public";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
    languages: {
      en: "/",
      ar: "/ar",
    },
  },
};

export default function Home() {
  return (
    <main id="main">
      {/* Nothing while the content streams in: the page colour alone, then the hand-written loader. */}
      <Suspense fallback={null}>
        <Portfolio />
      </Suspense>
    </main>
  );
}

// Content is read per request so edits in the database show up without a rebuild.
async function Portfolio() {
  await connection();

  // About and stack still come from `entries`; projects come from the
  // published rows of the `projects` table (its unpublished drafts never reach the public key).
  let content: Content;
  let published: ProjectSummaryRecord[];
  try {
    [content, published] = await Promise.all([getContent(), getPublishedProjects()]);
  } catch (e) {
    // Visitors get the designed page; the cause and the fix are for the developer's own screen only.
    const message = e instanceof ContentError ? e.message : "Unexpected error while loading content";
    const detail =
      process.env.NODE_ENV === "development" ? `${message}. Start the local database with "npx supabase start" and reload.` : undefined;
    return <ErrorScreen info={ERRORS[503]} detail={detail} />;
  }

  // A real portrait at public/portrait.webp replaces the visible placeholder automatically.
  const portraitSrc = existsSync(path.join(process.cwd(), "public", "portrait.webp")) ? "/portrait.webp" : null;

  return <Deck content={content} projects={published.map((row) => toProjectSummary(row))} portraitSrc={portraitSrc} />;
}
