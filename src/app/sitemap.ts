import type { MetadataRoute } from "next";
import { getPublishedProjects } from "@/lib/projects/public";

/** The canonical origin; set NEXT_PUBLIC_SITE_URL in production (Vercel URLs are inferred). */
const origin = (
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ??
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")
).replace(/\/$/, "");

/**
 * The bilingual sitemap: the two homes and every published project in both languages, with the
 * en/ar alternates. The database is optional here — without it only the two homes are listed.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    {
      url: `${origin}/`,
      alternates: { languages: { en: `${origin}/`, ar: `${origin}/ar` } },
    },
    {
      url: `${origin}/ar`,
      alternates: { languages: { en: `${origin}/`, ar: `${origin}/ar` } },
    },
  ];

  try {
    const projects = await getPublishedProjects();
    for (const project of projects) {
      const en = `${origin}/projects/${project.slug}`;
      const ar = `${origin}/ar/projects/${project.slug}`;
      entries.push(
        { url: en, alternates: { languages: { en, ar } } },
        { url: ar, alternates: { languages: { en, ar } } },
      );
    }
  } catch {
    // No public database in this environment: the static routes above are enough.
  }

  return entries;
}
