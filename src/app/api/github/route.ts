import { cacheLife } from "next/cache";
import { connection } from "next/server";
import { getDeveloper, GithubError } from "@/lib/github";

export async function GET() {
  // Never part of the build: a build GitHub does not answer would keep its error on the page.
  await connection();
  try {
    return Response.json(await developer());
  } catch (e) {
    const error = e instanceof GithubError ? e.message : "Could not read GitHub";
    return Response.json({ error }, { status: 502 });
  }
}

/** Read again every hour, and never shown more than half a day old: an old copy would call a running streak broken. */
async function developer() {
  "use cache";
  cacheLife({ stale: 300, revalidate: 3600, expire: 43200 });
  return getDeveloper({ username: process.env.GITHUB_USERNAME, token: process.env.GITHUB_TOKEN, now: new Date() });
}
