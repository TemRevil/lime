import { getGraph, GithubError } from "@/lib/github";

export async function GET() {
  try {
    const graph = await getGraph({
      username: process.env.GITHUB_USERNAME,
      token: process.env.GITHUB_TOKEN,
      env: process.env.NODE_ENV,
    });
    return Response.json(graph);
  } catch (e) {
    const error = e instanceof GithubError ? e.message : "Could not read GitHub";
    return Response.json({ error }, { status: 502 });
  }
}
