import { describe, expect, it } from "vitest";
import { ContentError } from "@/lib/content";
import type { ProjectRecord } from "./portfolio";
import {
  getPublishedProject,
  getPublishedProjects,
  PROJECT_SUMMARY_COLUMNS,
  PUBLIC_PROJECT_COLUMNS,
} from "./public";

const row: ProjectRecord = {
  id: "p1",
  slug: "lime",
  title: "Lime",
  tagline: "Calm portfolio",
  cover_url: null,
  category: "web",
  tech: ["Next.js"],
  status: "live",
  year: "2026",
  sort_order: 0,
  created_at: "2026-01-01T00:00:00Z",
  description: "",
  gallery: [],
  problem_image: null,
  solution_image: null,
  mobile_screens: [],
  live_url: null,
  repo_url: null,
  role: "",
  problem: "",
  solution: "",
  features: [],
  result: "",
  learnings: "",
};

function fakeClient(result: { data: ProjectRecord[] | null; error: { message: string } | null }) {
  const calls: string[] = [];
  const client = {
    from(table: string) {
      calls.push(`from:${table}`);
      return {
        select(columns: string) {
          calls.push(`select:${columns}`);
          return {
            eq(column: string, value: boolean) {
              calls.push(`eq:${column}:${value}`);
              return {
                order(column: string, options: { ascending: boolean }) {
                  calls.push(`order:${column}:${options.ascending}`);
                  return {
                    order(column2: string, options2: { ascending: boolean }) {
                      calls.push(`order:${column2}:${options2.ascending}`);
                      return Promise.resolve(result);
                    },
                  };
                },
              };
            },
          };
        },
      };
    },
  };
  return { client, calls };
}

describe("getPublishedProjects", () => {
  it("asks for published projects only, in dashboard order, with the summary columns", async () => {
    const { client, calls } = fakeClient({ data: [row], error: null });
    const projects = await getPublishedProjects(client);
    expect(projects).toEqual([row]);
    expect(calls).toEqual([
      "from:projects",
      `select:${PROJECT_SUMMARY_COLUMNS}`,
      "eq:published:true",
      "order:sort_order:true",
      "order:created_at:true",
    ]);
    // The section needs the slug to link, but not the owner-only flags or the long text.
    expect(PROJECT_SUMMARY_COLUMNS).toContain("slug");
    expect(PROJECT_SUMMARY_COLUMNS).not.toContain("published");
    expect(PROJECT_SUMMARY_COLUMNS).not.toContain("description");
    expect(PUBLIC_PROJECT_COLUMNS).not.toContain("published");
  });

  it("returns an empty list when nothing is published yet", async () => {
    const { client } = fakeClient({ data: null, error: null });
    await expect(getPublishedProjects(client)).resolves.toEqual([]);
  });

  it("throws ContentError carrying the database message when the query fails", async () => {
    const { client } = fakeClient({ data: null, error: { message: "connection refused" } });
    await expect(getPublishedProjects(client)).rejects.toThrow(/connection refused/);
    await expect(getPublishedProjects(client)).rejects.toBeInstanceOf(ContentError);
  });
});

describe("getPublishedProject", () => {
  const second = { ...row, id: "p2", slug: "talab", title: "Talab", sort_order: 1 };
  const third = { ...row, id: "p3", slug: "mint", title: "Mint", sort_order: 2 };

  it("finds one project by slug and hands back its neighbours in display order", async () => {
    const { client, calls } = fakeClient({ data: [row, second, third], error: null });
    const found = await getPublishedProject("talab", client);
    expect(found?.project.title).toBe("Talab");
    expect(found?.previous).toEqual({
      slug: "lime",
      title: "Lime",
      coverUrl: null,
      tagline: "Calm portfolio",
      category: "web",
      position: 1,
    });
    expect(found?.next).toEqual({
      slug: "mint",
      title: "Mint",
      coverUrl: null,
      tagline: "Calm portfolio",
      category: "web",
      position: 3,
    });
    expect(found?.position).toBe(2);
    expect(found?.total).toBe(3);
    expect(calls).toContain(`select:${PUBLIC_PROJECT_COLUMNS}`);
    expect(calls).toContain("eq:published:true");
  });

  it("wraps the neighbours around the ends of the published list", async () => {
    const { client } = fakeClient({ data: [row, second], error: null });
    expect((await getPublishedProject("lime", client))?.previous?.slug).toBe("talab");
    expect((await getPublishedProject("talab", client))?.next?.slug).toBe("lime");
  });

  it("has no neighbour when it is the only published project", async () => {
    const { client } = fakeClient({ data: [row], error: null });
    const found = await getPublishedProject("lime", client);
    expect(found?.previous).toBeNull();
    expect(found?.next).toBeNull();
  });

  it("returns null for a slug no published project has, so the page can 404", async () => {
    const { client } = fakeClient({ data: [row], error: null });
    await expect(getPublishedProject("gone", client)).resolves.toBeNull();
  });

  it("throws ContentError when the query fails", async () => {
    const { client } = fakeClient({ data: null, error: { message: "boom" } });
    await expect(getPublishedProject("lime", client)).rejects.toBeInstanceOf(ContentError);
  });
});
