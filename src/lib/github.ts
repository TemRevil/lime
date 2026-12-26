import { streakOf, type Day } from "./activity";

export type Repo = { name: string; url: string; about: string; stars: number; forks: number; language: string };
export type Developer = {
  handle: string;
  url: string;
  stars: number;
  forks: number;
  repos: number;
  followers: number;
  /** Every calendar year since the account was opened, oldest first, one entry a day. */
  years: { year: number; days: Day[] }[];
  streak: number;
  featured: Repo[];
};

export class GithubError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GithubError";
  }
}

type Options = { username: string | undefined; token: string | undefined; now: Date };
type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

const FEATURED = 3;

const QUERY = `query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
    }
  }
}`;

/**
 * What the Developer section shows, read from GitHub. A token raises GitHub's limits and is used when there is one; without
 * it the same numbers come from what GitHub shows everybody. There are no made-up numbers to fall back on.
 */
export async function getDeveloper({ username, token, now }: Options, fetchImpl: FetchLike = fetch): Promise<Developer> {
  if (!username) throw new GithubError("GITHUB_USERNAME is not set");
  const headers: Record<string, string> = { "User-Agent": "portfolio", ...(token ? { Authorization: `Bearer ${token}` } : null) };
  const ask = async (url: string, init?: RequestInit) => {
    const res = await fetchImpl(url, { ...init, headers: { ...headers, ...init?.headers } });
    if (!res.ok) throw new GithubError(`GitHub answered ${res.status}`);
    return res;
  };
  const login = encodeURIComponent(username);
  const [user, all] = await Promise.all([
    ask(`https://api.github.com/users/${login}`).then((r) => r.json()),
    ask(`https://api.github.com/users/${login}/repos?per_page=100&sort=pushed`).then((r) => r.json()),
  ]);

  const today = now.toISOString().slice(0, 10);
  const first = Math.min(now.getUTCFullYear(), new Date(user.created_at).getUTCFullYear());
  const years = await Promise.all(
    Array.from({ length: now.getUTCFullYear() - first + 1 }, async (_, i) => {
      const year = first + i;
      const days = token
        ? await fromApi(username, year, ask)
        : parseCalendar(await ask(`https://github.com/users/${login}/contributions?from=${year}-01-01&to=${year}-12-31`).then((r) => r.text()));
      if (!days.length) throw new GithubError(`No contributions found for "${username}"`);
      return { year, days: days.sort((a, b) => a.date.localeCompare(b.date)) };
    }),
  );

  const own = (all as RawRepo[]).filter((r) => !r.fork);
  return {
    handle: user.login,
    url: user.html_url,
    stars: own.reduce((n, r) => n + r.stargazers_count, 0),
    forks: own.reduce((n, r) => n + r.forks_count, 0),
    repos: own.length,
    followers: user.followers ?? 0,
    years,
    streak: streakOf(years.flatMap((y) => y.days), today),
    featured: featured(own, user.login),
  };
}

type RawRepo = {
  name: string;
  html_url: string;
  description: string | null;
  homepage: string | null;
  stargazers_count: number;
  forks_count: number;
  language: string | null;
  fork: boolean;
  archived: boolean;
  pushed_at: string;
};

/** The most starred, then the most recently worked on; not the profile page's own repository, nor what has been put away. */
function featured(own: RawRepo[], login: string): Repo[] {
  return own
    .filter((r) => !r.archived && r.name.toLowerCase() !== login.toLowerCase())
    .sort((a, b) => b.stargazers_count - a.stargazers_count || b.pushed_at.localeCompare(a.pushed_at))
    .slice(0, FEATURED)
    .map((r) => ({
      name: r.name,
      url: r.html_url,
      // With nothing written about it, where it runs says more than "No description".
      about: (r.description?.trim() || r.homepage?.replace(/^https?:\/\/|\/$/g, "") || "").replaceAll(" \u2014 ", " - "),
      stars: r.stargazers_count,
      forks: r.forks_count,
      language: r.language ?? "",
    }));
}

async function fromApi(username: string, year: number, ask: (url: string, init?: RequestInit) => Promise<Response>): Promise<Day[]> {
  const variables = { login: username, from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` };
  const res = await ask("https://api.github.com/graphql", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: QUERY, variables }),
  });
  const body = await res.json();
  if (body.errors?.length) throw new GithubError(body.errors[0].message ?? "GitHub returned an error");
  const weeks: { contributionDays: { date: string; contributionCount: number }[] }[] =
    body.data?.user?.contributionsCollection?.contributionCalendar?.weeks ?? [];
  return weeks.flatMap((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount })));
}

/** Each day is a cell with its date, and its count is in the words of the tooltip that points at the cell. */
export function parseCalendar(html: string): Day[] {
  const counts = new Map<string, number>();
  for (const [, tag, text] of html.matchAll(/<tool-tip\b([^>]*)>([^<]*)</g)) {
    const cell = /\bfor="([^"]+)"/.exec(tag)?.[1];
    const count = /^\s*(No|[\d,]+) contributions?\b/.exec(text)?.[1];
    if (cell && count) counts.set(cell, count === "No" ? 0 : Number(count.replaceAll(",", "")));
  }
  const days: Day[] = [];
  for (const [tag] of html.matchAll(/<td\b[^>]*\bdata-date="[^>]*>/g)) {
    const date = /\bdata-date="(\d{4}-\d{2}-\d{2})"/.exec(tag)?.[1];
    const count = counts.get(/\bid="([^"]+)"/.exec(tag)?.[1] ?? "");
    // A day we cannot read is an error, not a quiet day.
    if (!date || count === undefined) throw new GithubError("GitHub's calendar could not be read");
    days.push({ date, count });
  }
  return days;
}
