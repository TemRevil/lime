import { describe, expect, it } from "vitest";
import { getDeveloper, GithubError, parseCalendar } from "./github";

const user = { login: "Some-One", html_url: "https://github.com/Some-One", followers: 4, created_at: "2025-11-20T10:00:00Z" };
const repo = (name: string, over = {}) => ({
  name,
  html_url: `https://github.com/Some-One/${name}`,
  description: null,
  homepage: null,
  stargazers_count: 0,
  forks_count: 0,
  language: "TypeScript",
  fork: false,
  archived: false,
  pushed_at: "2026-01-01T00:00:00Z",
  ...over,
});
const repos = [
  repo("some-one", { pushed_at: "2026-12-30T00:00:00Z", stargazers_count: 9 }), // the profile page's own
  repo("borrowed", { fork: true, stargazers_count: 500, forks_count: 70 }),
  repo("put-away", { archived: true, stargazers_count: 8 }),
  repo("old"),
  repo("new", { pushed_at: "2026-12-01T00:00:00Z", homepage: "https://new.example.com/" }),
  repo("loved", { stargazers_count: 3, forks_count: 2, description: "Orders \u2014 without the mess" }),
  repo("middle", { pushed_at: "2026-06-01T00:00:00Z" }),
];

const cell = (date: string) => `<td tabindex="0" style="width: 10px" data-date="${date}" id="d-${date}" data-level="1" role="gridcell"></td>`;
const tip = (date: string, text: string) => `<tool-tip id="t" for="d-${date}" popover="manual" class="sr-only">${text}</tool-tip>`;
// The profile's table goes weekday by weekday, so its days are not in order.
const pages: Record<string, string> = {
  "2025": cell("2025-12-31") + tip("2025-12-31", "2 contributions on December 31st.") + cell("2025-12-30") + tip("2025-12-30", "No contributions on December 30th."),
  "2026": cell("2026-01-02") + tip("2026-01-02", "1,204 contributions on January 2nd.") + cell("2026-01-01") + tip("2026-01-01", "1 contribution on January 1st."),
};

function github(over: Record<string, () => Response> = {}) {
  const asked: { url: string; init?: RequestInit }[] = [];
  const answer = async (url: string, init?: RequestInit) => {
    asked.push({ url, init });
    for (const [part, make] of Object.entries(over)) if (url.includes(part)) return make();
    if (url.endsWith("/users/Some-One")) return Response.json(user);
    if (url.includes("/repos?")) return Response.json(repos);
    if (url.includes("/contributions?")) return new Response(pages[/from=(\d+)/.exec(url)![1]]);
    if (url.endsWith("/graphql")) {
      const year = JSON.parse(String(init!.body)).variables.from.slice(0, 4);
      const contributionDays = [{ date: `${year}-01-01`, contributionCount: 5 }];
      return Response.json({ data: { user: { contributionsCollection: { contributionCalendar: { weeks: [{ contributionDays }] } } } } });
    }
    throw new Error(`unexpected ${url}`);
  };
  return { asked, answer };
}
const now = new Date("2026-01-02T15:00:00Z");
const ask = { username: "Some-One", token: undefined, now };

describe("getDeveloper", () => {
  it("counts only their own repositories, and every year since the account was opened", async () => {
    const { answer } = github();
    const dev = await getDeveloper(ask, answer);
    expect(dev).toMatchObject({ handle: "Some-One", followers: 4, repos: 6, stars: 20, forks: 2, streak: 3 });
    expect(dev.years).toEqual([
      { year: 2025, days: [{ date: "2025-12-30", count: 0 }, { date: "2025-12-31", count: 2 }] },
      { year: 2026, days: [{ date: "2026-01-01", count: 1 }, { date: "2026-01-02", count: 1204 }] },
    ]);
  });

  it("features the most starred, then the most recent, and never the profile page, a fork or something put away", async () => {
    const { featured } = await getDeveloper(ask, github().answer);
    expect(featured.map((r) => r.name)).toEqual(["loved", "new", "middle"]);
    expect(featured.map((r) => r.about)).toEqual(["Orders - without the mess", "new.example.com", ""]);
  });

  it("asks the API for the days when it has a token, and sends the token nowhere without one", async () => {
    const withToken = github();
    const dev = await getDeveloper({ ...ask, token: "t" }, withToken.answer);
    expect(dev.years.map((y) => y.days[0])).toEqual([{ date: "2025-01-01", count: 5 }, { date: "2026-01-01", count: 5 }]);
    expect(withToken.asked.some((a) => a.url.includes("/contributions?"))).toBe(false);
    const without = github();
    await getDeveloper(ask, without.answer);
    expect(JSON.stringify(without.asked)).not.toContain("Authorization");
  });

  it("fails rather than show invented or partial numbers", async () => {
    await expect(getDeveloper({ ...ask, username: undefined }, github().answer)).rejects.toThrow(/GITHUB_USERNAME/);
    await expect(getDeveloper(ask, github({ "/repos?": () => new Response("no", { status: 403 }) }).answer)).rejects.toThrow(/403/);
    await expect(getDeveloper(ask, github({ "/contributions?": () => new Response("<p>hi</p>") }).answer)).rejects.toBeInstanceOf(GithubError);
    const refused = github({ "/graphql": () => Response.json({ errors: [{ message: "Bad credentials" }] }) });
    await expect(getDeveloper({ ...ask, token: "t" }, refused.answer)).rejects.toThrow(/Bad credentials/);
  });
});

describe("parseCalendar", () => {
  it("does not take a day it cannot read for a quiet one", () => {
    expect(() => parseCalendar(cell("2026-12-06") + tip("2026-12-06", "Something else"))).toThrow(GithubError);
  });
});
