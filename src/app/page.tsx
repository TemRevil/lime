import { existsSync } from "node:fs";
import path from "node:path";
import { connection } from "next/server";
import { Suspense } from "react";
import { Deck } from "@/components/Deck";
import { ContentError, getContent } from "@/lib/content";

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
    const message = e instanceof ContentError ? e.message : "Unexpected error while loading content";
    return (
      <div style={{ padding: "var(--pad)" }} role="alert">
        <h1>Content is unavailable</h1>
        <p>{message}</p>
        <p>
          Start the local database with <code>npx supabase start</code> and reload.
        </p>
      </div>
    );
  }

  // A real portrait at public/portrait.webp replaces the visible placeholder automatically.
  const portraitSrc = existsSync(path.join(process.cwd(), "public", "portrait.webp")) ? "/portrait.webp" : null;

  return <Deck content={content} portraitSrc={portraitSrc} />;
}
