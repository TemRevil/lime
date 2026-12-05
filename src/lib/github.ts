export type Day = { date: string; count: number };
export type Graph = { weeks: { days: Day[] }[]; sample: boolean };

export class GithubError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GithubError";
  }
}

type Options = { username: string | undefined; token: string | undefined; env: string };
type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

const QUERY = `query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
    }
  }
}`;

export async function getGraph({ username, token, env }: Options, fetchImpl: FetchLike = fetch): Promise<Graph> {
  if (!token || !username) {
    // Invented numbers are only ever shown in development, and the interface marks them as sample data.
    if (env === "development") return sampleGraph();
    throw new GithubError("GITHUB_USERNAME and GITHUB_TOKEN are not set");
  }

  const res = await fetchImpl("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": "portfolio" },
    body: JSON.stringify({ query: QUERY, variables: { login: username } }),
    // Refreshed once a day.
    next: { revalidate: 86400 },
  } as RequestInit);
  if (!res.ok) throw new GithubError(`GitHub answered ${res.status}`);

  const body = await res.json();
  if (body.errors?.length) throw new GithubError(body.errors[0].message ?? "GitHub returned an error");
  const weeks = body.data?.user?.contributionsCollection?.contributionCalendar?.weeks;
  if (!weeks) throw new GithubError(`No contributions found for "${username}"`);

  return {
    sample: false,
    weeks: weeks.map((w: { contributionDays: { date: string; contributionCount: number }[] }) => ({
      days: w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount })),
    })),
  };
}

/** 53 weeks of deterministic pseudo-random activity ending on a fixed date. */
export function sampleGraph(): Graph {
  let seed = 7;
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const start = Date.UTC(2025, 11, 7);
  const weeks = Array.from({ length: 53 }, (_, w) => ({
    days: Array.from({ length: 7 }, (_, d) => {
      const r = next();
      const weekend = d === 0 || d === 6;
      const count = r < (weekend ? 0.6 : 0.2) ? 0 : Math.floor(next() * (weekend ? 5 : 14)) + 1;
      return { date: new Date(start + (w * 7 + d) * 86400000).toISOString().slice(0, 10), count };
    }),
  }));
  return { sample: true, weeks };
}
