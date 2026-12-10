import { expect, test, type Page } from "@playwright/test";
import { ERROR_CODES, ERRORS } from "../src/lib/errors";

const bg = "rgb(235, 238, 224)";

/** The hairline drawing: an <svg role="img"> named by the figure's label. */
const drawing = (page: Page, name: string) => page.getByRole("img", { name });

test("an unknown address answers 404 with the drawn not-found page", async ({ page }) => {
  const res = await page.goto("/no/such/page");
  expect(res?.status()).toBe(404);
  const e = ERRORS[404];
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(e.title);
  await expect(page.getByText(e.label)).toBeVisible();
  await expect(drawing(page, e.figureLabel)).toBeVisible();
  await expect(page.getByRole("link", { name: "Back home" })).toHaveAttribute("href", "/");
  await expect(page.getByRole("button", { name: "Go back" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0); // retrying a missing page cannot help
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(bg);
  await expect(page.locator('head meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("every code has its page: heading, its own drawing, doodles, a way out, nothing sideways", async ({ page }) => {
  for (const code of ERROR_CODES) {
    const e = ERRORS[code];
    await page.goto(`/error/${code}`);
    await expect(page.getByRole("heading", { level: 1 }), String(code)).toHaveText(e.title);
    await expect(page).toHaveTitle(new RegExp(`^${code} `));
    await expect(drawing(page, e.figureLabel), String(code)).toBeVisible();
    await expect(page.locator(`[data-error="${code}"] [data-doodle]`)).toHaveCount(5); // 3 floating + 2 on the buttons
    await expect(page.getByRole("link", { name: "Back home" })).toBeVisible();
    await expect(page.getByRole("button", { name: e.again ?? "Go back" })).toBeVisible();
    await expect(page.locator('head meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${code} scrolls sideways`).toBeLessThanOrEqual(0);
  }
});

test("a code we do not cover is a plain 404, not a made-up error page", async ({ page }) => {
  for (const segment of ["999", "200", "abc", "40"]) {
    const res = await page.goto(`/error/${segment}`);
    expect(res?.status(), segment).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(ERRORS[404].title);
  }
});

test("the doodles draw themselves in and end fully drawn", async ({ page }) => {
  await page.goto("/error/404");
  const paths = page.locator("[data-doodle] path");
  expect(await paths.count()).toBeGreaterThan(5);
  // Once the strokes have been drawn, nothing is left hidden or dashed away.
  await expect
    .poll(
      () =>
        paths.evaluateAll((els) =>
          els.every((el) => {
            const s = getComputedStyle(el);
            return s.visibility === "visible" && (s.strokeDasharray === "none" || s.strokeDashoffset === "0px");
          }),
        ),
      { timeout: 15_000 },
    )
    .toBe(true);
});

test("with the animation never running, the icons are simply drawn (nothing hides waiting for a script)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/error/500");
  const hidden = await page.locator("[data-doodle] path").evaluateAll((els) =>
    els.filter((el) => getComputedStyle(el).visibility === "hidden" || getComputedStyle(el).animationName !== "none").length,
  );
  expect(hidden).toBe(0);
});

test("on a phone the page fits, with the figure above the words and both actions in reach", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto("/error/503");
  const e = ERRORS[503];
  await expect(drawing(page, e.figureLabel)).toBeVisible();
  const fig = (await drawing(page, e.figureLabel).boundingBox())!;
  const h1 = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
  expect(fig.y + fig.height).toBeLessThanOrEqual(h1.y + 1);
  for (const name of ["Back home", e.again!]) {
    const b = (await page.getByRole("link", { name }).or(page.getByRole("button", { name })).boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(390);
    expect(b.height).toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await ctx.close();
});

test("when the content cannot load, the home page shows the designed 503 and no internals", async ({ page }) => {
  await page.goto("/");
  const screen = page.locator('[data-error="503"]');
  // Only when the database is down; with it up the home page is the portfolio and this has nothing to check.
  test.skip((await screen.count()) === 0, "content loaded, so there is no failure to show");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(ERRORS[503].title);
  const text = await page.locator("body").innerText();
  expect(text).not.toMatch(/fetch failed|supabase|TypeError|ECONNREFUSED/i);
});
