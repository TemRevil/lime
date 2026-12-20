import { describe, expect, it } from "vitest";
import { ContentError } from "@/lib/content";
import type { ProjectRecord } from "./portfolio";
import { getPublishedProjects, PUBLIC_PROJECT_COLUMNS } from "./public";

const row: ProjectRecord = {
  id: "p1",
  title: "Lime",
  tagline: "Calm portfolio",
  description: "",
  cover_url: null,
  gallery: [],
  category: "web",
  tech: ["Next.js"],
  status: "live",
  live_url: null,
  repo_url: null,
  role: "",
  year: "2026",
  problem: "",
  solution: "",
  features: [],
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
  it("asks for published projects only, in dashboard order", async () => {
    const { client, calls } = fakeClient({ data: [row], error: null });
    const projects = await getPublishedProjects(client);
    expect(projects).toEqual([row]);
    expect(calls).toEqual([
      "from:projects",
      `select:${PUBLIC_PROJECT_COLUMNS}`,
      "eq:published:true",
      "order:sort_order:true",
      "order:created_at:true",
    ]);
    // The owner-only columns and the owner secret are not part of the public read.
    expect(PUBLIC_PROJECT_COLUMNS).not.toContain("published");
    expect(PUBLIC_PROJECT_COLUMNS).not.toContain("slug");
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
