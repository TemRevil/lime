import { describe, expect, it } from "vitest";
import { getGraph, GithubError, sampleGraph } from "./github";

const calendar = {
  data: {
    user: {
      contributionsCollection: {
        contributionCalendar: {
          weeks: [
            { contributionDays: [{ date: "2026-12-01", contributionCount: 3 }, { date: "2026-12-02", contributionCount: 0 }] },
          ],
        },
      },
    },
  },
};

const ok = (body: unknown) => async () => new Response(JSON.stringify(body), { status: 200 });

describe("getGraph", () => {
  it("maps the contributions calendar into weeks of days", async () => {
    const graph = await getGraph({ username: "u", token: "t", env: "production" }, ok(calendar));
    expect(graph.sample).toBe(false);
    expect(graph.weeks[0].days).toEqual([
      { date: "2026-12-01", count: 3 },
      { date: "2026-12-02", count: 0 },
    ]);
  });

  it("throws GithubError when GitHub reports a GraphQL error", async () => {
    await expect(
      getGraph({ username: "u", token: "t", env: "production" }, ok({ errors: [{ message: "Bad credentials" }] })),
    ).rejects.toThrow(/Bad credentials/);
  });

  it("throws GithubError when the user does not exist", async () => {
    await expect(
      getGraph({ username: "nobody", token: "t", env: "production" }, ok({ data: { user: null } })),
    ).rejects.toBeInstanceOf(GithubError);
  });

  it("throws GithubError on a non-200 answer", async () => {
    await expect(
      getGraph({ username: "u", token: "t", env: "production" }, async () => new Response("no", { status: 503 })),
    ).rejects.toThrow(/503/);
  });

  it("without a token returns visibly sample data in development", async () => {
    const graph = await getGraph({ username: undefined, token: undefined, env: "development" }, ok({}));
    expect(graph.sample).toBe(true);
    expect(graph.weeks).toHaveLength(53);
    expect(graph.weeks.every((w) => w.days.length === 7)).toBe(true);
  });

  it("without a token fails in production instead of showing invented numbers", async () => {
    await expect(getGraph({ username: undefined, token: undefined, env: "production" }, ok({}))).rejects.toThrow(
      /GITHUB_TOKEN/,
    );
  });
});

describe("sampleGraph", () => {
  it("is deterministic so screenshots and tests are stable", () => {
    expect(sampleGraph()).toEqual(sampleGraph());
  });
});
