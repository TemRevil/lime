import { expect, test, type Page } from "@playwright/test";
import { ERROR_CODES, ERRORS } from "../src/lib/errors";

const bg = "rgb(235, 238, 224)";

/** The hairline drawing: an <svg role="img"> named by the figure's label. */
const drawing = (page: Page, name: string) => page.getByRole("img", { name });
const brushes = (page: Page) => page.locator("svg[data-brush]");

test("an unknown address answers 404 with its own page", async ({ page }) => {
  const res = await page.goto("/no/such/page");
  expect(res?.status()).toBe(404);
  const e = ERRORS[404];
  await expect(page.getByRole("heading", { level: 1 })).toContainText(e.title.replace(" empty paper", ""));
  await expect(page.getByText(e.label)).toBeVisible();
  await expect(drawing(page, e.figureLabel!)).toBeVisible();
  await expect(page.getByRole("link", { name: "Back home" })).toHaveAttribute("href", "/");
  await expect(page.getByRole("button", { name: "Go back" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0); // retrying a missing page cannot help
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(bg);
  await expect(page.locator('head meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("every code has a page of its own: its words, its brush, its drawing only if it has one, nothing sideways", async ({ page }) => {
  for (const code of ERROR_CODES) {
    const e = ERRORS[code];
    await page.goto(`/error/${code}`);
    await expect(page.locator(`[data-error="${code}"]`)).toHaveAttribute("data-design", e.design);
    // The title's words are all there, whatever the design does to them (the 500 throws each word about).
    const h1 = (await page.getByRole("heading", { level: 1 }).innerText()).replace(/\s+/g, " ").trim();
    expect(h1.toLowerCase(), String(code)).toBe(e.title.toLowerCase());
    await expect(page).toHaveTitle(new RegExp(`^${code} `));
    if (e.figureLabel) await expect(drawing(page, e.figureLabel), String(code)).toBeVisible();
    else await expect(page.locator(`[data-error="${code}"] svg[role="img"]`), `${code} has no drawing`).toHaveCount(0);
    await expect(brushes(page), `${code} is brushed`).not.toHaveCount(0, { timeout: 15_000 });
    await expect(page.getByRole("link", { name: "Back home" })).toBeVisible();
    await expect(page.getByRole("button", { name: e.again ?? "Go back" })).toBeVisible();
    await expect(page.locator('head meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${code} scrolls sideways`).toBeLessThanOrEqual(0);
  }
});

test("the pages are not one template: layouts differ, and the plain ones carry no drawing or icons", async ({ page }) => {
  const shapes = new Set<string>();
  let bare = 0;
  for (const code of ERROR_CODES) {
    await page.goto(`/error/${code}`);
    await expect(brushes(page)).not.toHaveCount(0, { timeout: 15_000 });
    const probe = await page.evaluate((c) => {
      const root = document.querySelector(`[data-error="${c}"]`)!;
      const figures = root.querySelectorAll('svg[role="img"]').length;
      const icons = root.querySelectorAll("svg[data-doodle]").length - 2; // two live on the buttons
      const h1 = root.querySelector("h1")!.getBoundingClientRect();
      return { figures, icons, align: getComputedStyle(root.querySelector("h1")!).textAlign, left: Math.round(h1.left / 40) };
    }, code);
    shapes.add(`${probe.align}-${probe.left}-${probe.figures}-${probe.icons}`);
    if (probe.figures === 0 && probe.icons === 0) bare++;
  }
  expect(shapes.size).toBeGreaterThanOrEqual(5);
  expect(bare).toBeGreaterThanOrEqual(3);
});

test("a code we do not cover is a plain 404, not a made-up error page", async ({ page }) => {
  for (const segment of ["999", "200", "abc", "40"]) {
    const res = await page.goto(`/error/${segment}`);
    expect(res?.status(), segment).toBe(404);
    await expect(page.getByRole("img", { name: ERRORS[404].figureLabel! })).toBeVisible();
  }
});

test("brush strokes paint in and end fully painted", async ({ page }) => {
  await page.goto("/error/404");
  const paths = page.locator("svg[data-brush] path");
  await expect(paths).not.toHaveCount(0, { timeout: 15_000 });
  await expect
    .poll(
      () =>
        paths.evaluateAll((els) =>
          els.every((el) => {
            const s = getComputedStyle(el);
            return s.visibility === "visible" && (s.strokeDasharray === "none" || s.strokeDashoffset === "0px");
          }),
        ),
      { timeout: 20_000 },
    )
    .toBe(true);
});

test("with the animation never running, brushes and icons are simply painted (nothing hides waiting for a script)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/error/500");
  await expect(brushes(page)).not.toHaveCount(0, { timeout: 15_000 });
  const hidden = await page.locator("svg[data-brush] path, svg[data-doodle] path").evaluateAll(
    (els) => els.filter((el) => getComputedStyle(el).visibility === "hidden" || getComputedStyle(el).animationName !== "none").length,
  );
  expect(hidden).toBe(0);
});

test("the waiting page keeps painting its brush in and out", async ({ page }) => {
  await page.goto("/error/503");
  const looping = page.locator('svg[data-brush][data-loop] path').first();
  await expect(looping).toBeAttached({ timeout: 15_000 });
  expect(await looping.evaluate((el) => getComputedStyle(el).animationIterationCount)).toBe("infinite");
});

test("on a phone every page fits and both actions are in reach", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  for (const code of ERROR_CODES) {
    const e = ERRORS[code];
    await page.goto(`/error/${code}`);
    await expect(brushes(page)).not.toHaveCount(0, { timeout: 15_000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${code} wider than the phone`).toBeLessThanOrEqual(390);
    for (const name of ["Back home", e.again ?? "Go back"]) {
      const b = (await page.getByRole("link", { name }).or(page.getByRole("button", { name })).boundingBox())!;
      expect(b.x, `${code} ${name}`).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width, `${code} ${name}`).toBeLessThanOrEqual(390);
      expect(b.height).toBeGreaterThanOrEqual(44);
    }
  }
  await ctx.close();
});

test("when the content cannot load, the home page shows the designed 503 and no internals", async ({ page }) => {
  await page.goto("/");
  const screen = page.locator('[data-error="503"]');
  // Only when the database is down; with it up the home page is the portfolio and this has nothing to check.
  test.skip((await screen.count()) === 0, "content loaded, so there is no failure to show");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Back in");
  const text = await page.locator("body").innerText();
  expect(text).not.toMatch(/fetch failed|supabase|TypeError|ECONNREFUSED/i);
});
