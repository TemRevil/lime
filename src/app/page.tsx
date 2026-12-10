import { existsSync } from "node:fs";
import path from "node:path";
import { connection } from "next/server";
import { Suspense } from "react";
import { Deck } from "@/components/Deck";
import { ErrorScreen } from "@/components/errors/ErrorScreen";
import { ContentError, getContent } from "@/lib/content";
import { ERRORS } from "@/lib/errors";

export default function Home() {
  return (
    <main>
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

  let content;
  try {
    content = await getContent();
  } catch (e) {
    // Visitors get the designed page; the cause and the fix are for the developer's own screen only.
    const message = e instanceof ContentError ? e.message : "Unexpected error while loading content";
    const detail =
      process.env.NODE_ENV === "development" ? `${message}. Start the local database with "npx supabase start" and reload.` : undefined;
    return <ErrorScreen info={ERRORS[503]} detail={detail} />;
  }

  // A real portrait at public/portrait.webp replaces the visible placeholder automatically.
  const portraitSrc = existsSync(path.join(process.cwd(), "public", "portrait.webp")) ? "/portrait.webp" : null;

  return <Deck content={content} portraitSrc={portraitSrc} />;
}
