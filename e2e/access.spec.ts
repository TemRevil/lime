import { expect, test } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { localAdmin, localEnv } from "../scripts/local";
import { OWNER, STRANGER } from "./accounts";

// The database's own rules, without the site in between: what someone with the public key and an account can do.
const env = localEnv();
const admin = localAdmin(env);
const DRAFT = "e2e-access-draft";
const PIXEL = new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" });

async function as(account: { email: string; password: string } | null): Promise<SupabaseClient> {
  const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  if (account) {
    const { error } = await db.auth.signInWithPassword(account);
    expect(error).toBeNull();
  }
  return db;
}

async function clean() {
  await admin.from("projects").delete().like("slug", "e2e-access-%");
  await admin.from("contributors").delete().like("name", "e2e-access-%");
  await admin.from("tags").delete().like("name", "e2e-access-%");
}
const save = (db: SupabaseClient, id: string | null, slug: string, contributors: string[] = [], more = {}) =>
  db.rpc("save_project", {
    p_id: id,
    p_data: { slug, title: "Saved", category: "web", description: "", cover_url: null, gallery: [], live_url: null, repo_url: null, download_url: null, tech: [], published: false, ...more },
    p_contributors: contributors,
  });

test.beforeEach(async () => {
  await clean();
  const { error } = await admin.from("projects").insert({ slug: DRAFT, title: "Draft", category: "web", published: false });
  expect(error).toBeNull();
});
test.afterAll(async () => {
  await clean();
  await admin.storage.from("project-images").remove(["e2e-access/a.png"]);
});

const title = async () => (await admin.from("projects").select("title").eq("slug", DRAFT).single()).data?.title;

for (const [who, account] of [["a visitor", null], ["a registered stranger", STRANGER]] as const) {
  test(`${who} cannot see a draft, change anything, upload, or make themselves an owner`, async () => {
    const db = await as(account);
    expect((await db.from("projects").select("slug").eq("slug", DRAFT)).data ?? []).toEqual([]);
    expect((await db.from("project_views").select("project_id")).data ?? []).toEqual([]);

    await db.from("projects").update({ title: "Changed" }).eq("slug", DRAFT);
    await db.from("projects").delete().eq("slug", DRAFT);
    expect(await title()).toBe("Draft");

    expect((await db.from("projects").insert({ slug: "e2e-access-new", title: "New", category: "web" })).error).not.toBeNull();
    expect((await db.storage.from("project-images").upload("e2e-access/a.png", PIXEL)).error).not.toBeNull();

    await admin.from("contributors").insert({ name: "e2e-access-person" });
    await admin.from("tags").insert({ name: "e2e-access-tag" });
    for (const table of ["contributors", "tags"]) {
      const kept = async () => (await admin.from(table).select("name").like("name", "e2e-access-%")).data?.map((r) => r.name);
      const before = await kept();
      expect((await db.from(table).insert({ name: "e2e-access-mine" })).error).not.toBeNull();
      expect((await db.from(table).select("id")).data ?? []).toEqual([]);
      await db.from(table).update({ name: "e2e-access-changed" }).like("name", "e2e-access-%");
      await db.from(table).delete().like("name", "e2e-access-%");
      expect(before).toHaveLength(1);
      expect(await kept()).toEqual(before);
    }
    expect((await db.from("project_contributors").select("project_id")).data ?? []).toEqual([]);
    expect((await db.rpc("project_view_totals")).data ?? []).toEqual([]);
    expect((await save(db, null, "e2e-access-rpc")).error).not.toBeNull();
    const draft = (await admin.from("projects").select("id").eq("slug", DRAFT).single()).data!.id;
    expect((await save(db, draft, DRAFT)).error).not.toBeNull();
    expect(await title()).toBe("Draft");

    const id = (await db.auth.getUser()).data.user?.id ?? "00000000-0000-0000-0000-000000000000";
    expect((await db.from("dashboard_members").insert({ user_id: id })).error).not.toBeNull();
    expect((await db.from("dashboard_members").select("user_id")).data ?? []).toEqual([]);
  });
}

test("an owner can see a draft, change it, add, upload and delete, and sees only their own membership", async () => {
  const db = await as(OWNER);
  expect((await db.from("projects").select("slug").eq("slug", DRAFT)).data).toHaveLength(1);
  expect((await db.from("projects").update({ title: "Changed" }).eq("slug", DRAFT).select()).data).toHaveLength(1);
  expect(await title()).toBe("Changed");
  expect((await db.from("projects").insert({ slug: "e2e-access-new", title: "New", category: "web" })).error).toBeNull();
  expect((await db.storage.from("project-images").upload("e2e-access/a.png", PIXEL, { upsert: true })).error).toBeNull();
  expect((await db.from("projects").delete().eq("slug", DRAFT).select()).data).toHaveLength(1);
  expect((await db.from("dashboard_members").select("user_id")).data).toHaveLength(1);
});

test("saving a project keeps what the window does not show, and a renamed or removed technology follows into it", async () => {
  const db = await as(OWNER);
  const people = (await db.from("contributors").insert([{ name: "e2e-access-a" }, { name: "e2e-access-b" }]).select("id")).data!.map((r) => r.id);
  await db.from("tags").insert({ name: "e2e-access-tag" });
  const { id } = (await admin.from("projects").select("id").eq("slug", DRAFT).single()).data!;
  await admin.from("projects").update({ tagline: "Kept", problem: "Kept too" }).eq("id", id);

  expect((await save(db, id, "ignored", [people[1], people[0]], { tech: ["React", "e2e-access-tag"] })).error).toBeNull();
  const read = async () => (await admin.from("projects").select("slug,title,tagline,problem,tech").eq("id", id).single()).data;
  expect(await read()).toEqual({ slug: DRAFT, title: "Saved", tagline: "Kept", problem: "Kept too", tech: ["React", "e2e-access-tag"] });
  const order = await db.from("project_contributors").select("contributor_id").eq("project_id", id).order("position");
  expect(order.data!.map((r) => r.contributor_id)).toEqual([people[1], people[0]]);

  await db.from("tags").update({ name: "e2e-access-new-name" }).eq("name", "e2e-access-tag");
  expect((await read())!.tech).toEqual(["React", "e2e-access-new-name"]);
  await db.from("tags").delete().eq("name", "e2e-access-new-name");
  expect((await read())!.tech).toEqual(["React"]);
});
