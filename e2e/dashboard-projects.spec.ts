import { expect, test, type Page } from "@playwright/test";
import { localAdmin, localEnv } from "../scripts/local";
import { OWNER_SESSION } from "./accounts";

// The Projects section from the outside: what is typed in the window ends up in the table, and on the site.
test.use({ storageState: OWNER_SESSION });

const admin = localAdmin(localEnv());
const COVER = "public/hero/fan-palm.webp";

async function clean() {
  await admin.from("projects").delete().like("title", "E2E %");
  await admin.from("contributors").delete().like("name", "E2E %");
  await admin.from("tags").delete().like("name", "E2E %");
}
test.beforeEach(clean);
test.afterAll(clean);

const row = (page: Page, name: string) => page.getByRole("row").filter({ hasText: name });
const dialog = (page: Page) => page.getByRole("dialog");
const press = (page: Page, name: string) => dialog(page).getByRole("button", { name, exact: true }).click();
const step = (page: Page, name: string) => expect(dialog(page).getByRole("heading", { level: 3 })).toHaveText(name);

async function menu(page: Page, project: string, item: string) {
  await page.getByRole("button", { name: `Actions for ${project}` }).click();
  await page.getByRole("menuitem", { name: item, exact: true }).click();
}

test("a project is added step by step, shown in the table and on the site, edited, and removed", async ({ page }) => {
  test.slow();
  await admin.from("contributors").insert({ name: "E2E Person" });
  await admin.from("tags").insert({ name: "E2E Tech" });
  await page.goto("/dashboard/projects");
  await page.getByRole("button", { name: "Add project" }).first().click();

  await step(page, "Name");
  await press(page, "Next"); // nothing typed: it stays, and says why
  await expect(dialog(page).getByRole("alert")).toHaveText("Give the project a name.");
  await page.getByLabel("Project name").fill("E2E App");
  await dialog(page).getByText("Mobile app").click();
  await press(page, "Next");

  await step(page, "Images");
  await dialog(page).locator("input[type=file]").setInputFiles([COVER, "public/portrait.webp"]);
  await expect(dialog(page).getByRole("img")).toHaveCount(2);
  await press(page, "Next");
  await step(page, "Contributors");
  await dialog(page).getByText("E2E Person").click();
  await press(page, "Next");
  await step(page, "Description");
  await page.getByRole("textbox", { name: "Overview" }).fill("What the app does.");
  await page.getByRole("textbox", { name: "Challenge" }).fill("The old way was slow.");
  await page.getByRole("textbox", { name: "Solution" }).fill("A faster way.");
  await press(page, "Next");

  await step(page, "Links");
  await page.getByLabel("GitHub repo").fill("not a link");
  await press(page, "Next");
  await expect(dialog(page).getByRole("alert")).toHaveText("This does not look like a web link.");
  await page.getByLabel("GitHub repo").fill("github.com/example/app");
  await page.getByLabel("Download").fill("https://example.com/app.apk");
  await press(page, "Next");

  await step(page, "Tech stack");
  await dialog(page).getByText("E2E Tech").click();
  await dialog(page).getByText("Show on the site").click();
  await press(page, "Add project");
  await expect(dialog(page)).toHaveCount(0, { timeout: 30_000 });

  await expect(row(page, "E2E App")).toContainText("E2E Tech");
  await expect(row(page, "E2E App")).toContainText("E2E Person");
  const saved = await admin.from("projects").select("slug,category,repo_url,download_url,cover_url,gallery,published,problem,solution").eq("title", "E2E App").single();
  expect(saved.data).toMatchObject({ slug: "e2e-app", category: "mobile", repo_url: "https://github.com/example/app", download_url: "https://example.com/app.apk", published: true, problem: "The old way was slow.", solution: "A faster way." });
  expect(saved.data!.gallery).toHaveLength(1);
  expect((await page.request.get(saved.data!.cover_url)).headers()["content-type"]).toBe("image/webp"); // the picture really is there

  // The menu leads to the project's own page here, and from there to the public one and to the code.
  await menu(page, "E2E App", "View");
  await expect(page).toHaveURL(/\/dashboard\/projects\/e2e-app$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("E2E App");
  const part = page.getByRole("tabpanel");
  for (const text of ["What the app does.", "The old way was slow.", "A faster way.", "Mobile app", "E2E Person", "E2E Tech"]) await expect(part).toContainText(text);
  await expect(part.getByRole("link", { name: "Download" })).toHaveAttribute("href", "https://example.com/app.apk");
  await page.getByRole("tab", { name: "Images 2" }).click();
  await part.getByRole("button", { name: "Enlarge image 2" }).click();
  await expect(dialog(page)).toContainText("02 / 02");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Actions for E2E App" }).click();
  await expect(page.getByRole("menuitem", { name: "Open on the site" })).toHaveAttribute("href", "/projects/e2e-app");
  await expect(page.getByRole("menuitem", { name: "View code" })).toHaveAttribute("href", "https://github.com/example/app");
  await page.keyboard.press("Escape");
  await page.goto("/projects/e2e-app");
  await expect(page.getByRole("heading", { level: 1, name: "E2E App", exact: true })).toBeVisible();
  for (const text of ["The old way was slow.", "A faster way."]) await expect(page.getByText(text)).toBeVisible(); // the parts feed the site's chapters
  await page.goto("/dashboard/projects");

  await menu(page, "E2E App", "Edit");
  await page.getByLabel("Project name").fill("E2E Renamed");
  await press(page, "Save changes"); // from the first step: an edit does not walk through the rest
  await expect(dialog(page)).toHaveCount(0, { timeout: 30_000 });
  await expect(row(page, "E2E Renamed")).toContainText("E2E Person");
  const after = await admin.from("projects").select("slug,cover_url").eq("title", "E2E Renamed").single();
  expect(after.data).toEqual({ slug: "e2e-app", cover_url: saved.data!.cover_url }); // same address, same picture

  await menu(page, "E2E Renamed", "Remove");
  await expect(dialog(page)).toContainText("cannot be undone");
  await press(page, "Remove");
  await expect(row(page, "E2E Renamed")).toHaveCount(0);
  expect((await admin.from("projects").select("id").eq("slug", "e2e-app")).data).toEqual([]);
});

test("a row's menu grows out of its button and goes back into it", async ({ page }) => {
  await admin.from("projects").insert({ slug: "e2e-menu", title: "E2E Menu", category: "web", published: false });
  await page.goto("/dashboard/projects");
  const button = page.getByRole("button", { name: "Actions for E2E Menu" });
  const surface = page.getByRole("menu", { name: "Actions for E2E Menu" });
  await button.scrollIntoViewIfNeeded();
  const from = (await button.boundingBox())!;
  // The first frame of each way, read before anything else can be drawn.
  const first = await button.evaluate((el: HTMLElement) => {
    el.focus();
    el.click();
    const { width, height, right } = el.nextElementSibling!.getBoundingClientRect();
    return { width, height, right };
  });
  expect(first.width).toBeCloseTo(from.width, 0);
  expect(first.height).toBeCloseTo(from.height, 0);
  expect(first.right).toBeCloseTo(from.x + from.width, 0);
  await expect.poll(async () => (await surface.boundingBox())!.width).toBe(224);
  const open = (await surface.boundingBox())!;
  expect(open.x + open.width).toBeCloseTo(from.x + from.width, 0); // it never leaves the button's corner
  expect(open.height).toBeGreaterThan(170);
  await expect(page.getByRole("menuitem", { name: "View", exact: true })).toBeFocused();

  const left = await surface.evaluate((el: HTMLElement) => {
    el.hidePopover();
    return { shown: getComputedStyle(el).display, width: el.getBoundingClientRect().width };
  });
  expect(left).toEqual({ shown: "block", width: 224 }); // still there, about to shrink
  await expect(surface).toBeHidden();
  await expect(button).toBeFocused();
});

test("a project is removed from its own page, and an address with no project says so", async ({ page }) => {
  await admin.from("projects").insert({ slug: "e2e-gone", title: "E2E Gone", category: "web", published: false });
  await page.goto("/dashboard/projects/e2e-gone");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Project name").fill("E2E Still here");
  await press(page, "Save changes");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("E2E Still here");
  await menu(page, "E2E Still here", "Remove");
  await press(page, "Remove");
  await expect(page).toHaveURL(/\/dashboard\/projects$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Projects");
  await expect(row(page, "E2E Still here")).toHaveCount(0);
  await page.goto("/dashboard/projects/e2e-gone");
  await expect(page.getByRole("heading", { name: "This project is not here" })).toBeVisible();
});

test("a draft can be viewed here but not on the site, and closing with changes asks first", async ({ page }) => {
  await admin.from("projects").insert({ slug: "e2e-draft", title: "E2E Draft", category: "web", published: false });
  await page.goto("/dashboard/projects");
  await expect(row(page, "E2E Draft")).toContainText("Draft");
  await row(page, "E2E Draft").getByRole("link", { name: "E2E Draft" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("E2E Draft");
  await page.getByRole("button", { name: "Actions for E2E Draft" }).click();
  for (const name of [/^Open on the site/, /^View code/]) {
    await expect(page.getByRole("menuitem", { name })).toHaveAttribute("aria-disabled", "true");
  }
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Back to Projects" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Projects"); // both pages have a menu by this name
  await menu(page, "E2E Draft", "Edit");
  await page.keyboard.press("Escape"); // nothing changed: it just closes
  await expect(dialog(page)).toHaveCount(0);

  await menu(page, "E2E Draft", "Edit");
  await page.getByLabel("Project name").fill("E2E Changed");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape"); // a browser lets a page refuse its own closing only once: it must hold anyway
  await expect(dialog(page).getByRole("alert")).toContainText("Your changes will be lost");
  await press(page, "Keep editing");
  // Backing out of the computer's file chooser sends its own "cancel" up to the window, which must not take it as one.
  await press(page, "Images");
  await dialog(page).locator("input[type=file]").evaluate((el) => el.dispatchEvent(new Event("cancel", { bubbles: true })));
  await expect(dialog(page).getByRole("alert")).toHaveCount(0);
  await press(page, "Name");
  await expect(page.getByLabel("Project name")).toHaveValue("E2E Changed");
  await press(page, "Close");
  await press(page, "Close without saving");
  await expect(dialog(page)).toHaveCount(0);
  await expect(row(page, "E2E Draft")).toHaveCount(1);
});

test("someone added in Settings while a project is being written can be picked on coming back", async ({ page }) => {
  await page.goto("/dashboard/projects");
  await page.getByRole("button", { name: "Add project" }).first().click();
  await page.getByLabel("Project name").fill("E2E Half written");
  await press(page, "Contributors");
  await expect(dialog(page).getByRole("link", { name: "Manage contributors" })).toHaveAttribute("target", "_blank");
  await admin.from("contributors").insert({ name: "E2E Late" });
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await dialog(page).getByText("E2E Late").click();
  await press(page, "Name");
  await expect(page.getByLabel("Project name")).toHaveValue("E2E Half written");
});

for (const [path, add, name, table, picture] of [
  ["contributors", "Add contributor", "E2E Someone", "contributors", COVER],
  ["tech-stack", "Add technology", "E2E Tool", "tags", "public/stack/docker.svg"],
] as const) {
  test(`Settings, ${path}: add with a picture, refuse a second of the same name, rename, remove`, async ({ page }) => {
    test.slow();
    await page.goto(`/dashboard/settings/${path}`);
    await page.getByRole("button", { name: add }).first().click();
    await dialog(page).getByLabel("Name").fill(name);
    await dialog(page).locator("input[type=file]").setInputFiles(picture);
    await press(page, add);
    await expect(dialog(page)).toHaveCount(0, { timeout: 30_000 });
    await expect(row(page, name).locator("img")).toHaveCount(1);
    await expect.poll(() => row(page, name).locator("img").evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBeGreaterThan(0);

    await page.getByRole("button", { name: add }).first().click();
    await dialog(page).getByLabel("Name").fill(name.toLowerCase());
    await press(page, add);
    if (table === "tags") {
      await expect(dialog(page).getByRole("alert")).toContainText("already on the list");
      await press(page, "Cancel");
    } else {
      await expect(dialog(page)).toHaveCount(0); // two people can share a name
      await admin.from(table).delete().eq("name", name.toLowerCase());
      await page.reload();
    }

    await menu(page, name, "Edit");
    await dialog(page).getByLabel("Name").fill(`${name} 2`);
    await press(page, "Save changes");
    await expect(row(page, `${name} 2`).locator("img")).toHaveCount(1);
    await menu(page, `${name} 2`, "Remove");
    await press(page, "Remove");
    await expect(row(page, `${name} 2`)).toHaveCount(0);
  });
}
