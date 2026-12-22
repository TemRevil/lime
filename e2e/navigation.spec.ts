import { expect, test } from "@playwright/test";

type Page = import("@playwright/test").Page;
const current = (page: Page) => page.locator('nav a[aria-current="true"]');

/** The loader covers the site (and locks it) until it is ready and its water has settled; every test starts after that. */
async function loaded(page: Page) {
  await expect(page.locator('[data-boot="done"]')).toHaveCount(1, { timeout: 40_000 });
  await page.waitForTimeout(300);
}

test("a wheel burst moves exactly one section", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await loaded(page);
  // Sent together, as one gesture: awaiting each flick would let this busy test machine space them far apart.
  await Promise.all(Array.from({ length: 25 }, () => page.mouse.wheel(0, 50)));
  await page.waitForTimeout(3500);
  await expect(current(page)).toHaveAttribute("aria-label", "Stack");
});

test("stepping up on the first section does nothing", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await loaded(page);
  await page.keyboard.press("ArrowUp");
  await page.waitForTimeout(400);
  await expect(page.locator("canvas[data-water]")).toBeHidden();
  await expect(current(page)).toHaveAttribute("aria-label", "About");
});

test("stepping down on the last section does nothing and input stays usable", async ({ page }) => {
  await page.goto("/#github", { waitUntil: "networkidle" });
  await loaded(page);
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(400);
  await expect(page.locator("canvas[data-water]")).toBeHidden();
  await page.keyboard.press("ArrowUp");
  await page.waitForTimeout(3000);
  await expect(current(page)).toHaveAttribute("aria-label", "Projects");
});

test("a hash opens that section with no water", async ({ page }) => {
  await page.goto("/#projects", { waitUntil: "networkidle" });
  await expect(current(page)).toHaveAttribute("aria-label", "Projects", { timeout: 20_000 });
  await loaded(page);
  await expect(page.locator("canvas[data-water]")).toBeHidden();
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("scrolls normally through every section with no water and no sideways overflow", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.locator("canvas[data-water]")).toHaveCount(0);
    await loaded(page);
    const before = await page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, 900);
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(before);
    for (const id of ["stack", "projects", "github"]) {
      await page.evaluate((id) => document.getElementById(id)!.scrollIntoView(), id);
      await page.waitForTimeout(500);
      // The projects section is several viewports tall (one scroll step per card), so 15% is plenty.
      await expect(page.locator(`#${id}`)).toBeInViewport({ ratio: 0.15 });
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });

  test("a section's title is never fully shown and then hidden again as it scrolls into view", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await loaded(page);
    // Scroll down in small steps while sampling the title of the second section every frame.
    const opacities = await page.evaluate(async () => {
      const title = document.querySelector<HTMLElement>("#stack h1")!;
      const seen: number[] = [];
      const frame = () => new Promise((r) => requestAnimationFrame(r));
      const target = document.getElementById("stack")!.getBoundingClientRect().top + window.scrollY;
      for (let y = 0; y < target; y += 12) {
        window.scrollTo(0, y);
        await frame();
        seen.push(Number(getComputedStyle(title).opacity));
      }
      return seen;
    });
    // Once it has been (nearly) fully shown it must never drop back below that.
    const firstShown = opacities.findIndex((o) => o > 0.95);
    expect(firstShown).toBeGreaterThan(-1);
    expect(Math.min(...opacities.slice(firstShown))).toBeGreaterThan(0.9);
    // And it did start hidden, so there was an entrance to see.
    expect(opacities[0]).toBeLessThan(0.5);
  });
});

test.describe("on the smallest phone", () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });

  // `/ar` renders the same deck and card stack without a database.
  test("a project card never clips its content", async ({ page }) => {
    await page.goto("/ar", { waitUntil: "networkidle" });
    await loaded(page);
    await page.evaluate(() => document.getElementById("projects")!.scrollIntoView());
    const cards = page.locator("#projects [data-scroll-stack] > div.sticky");
    await expect(cards.first()).toBeVisible();
    const clipped = await cards.evaluateAll((els) =>
      els.filter((el) => el.scrollHeight > el.clientHeight + 1).map((el) => `${el.clientHeight}/${el.scrollHeight}`),
    );
    expect(clipped, "card content taller than the card").toEqual([]);
  });
});

test("the loader covers the site, locks it, then gives way to it", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const loader = page.locator("[data-loader]");
  await expect(loader).toBeVisible();
  await expect(loader).toHaveAttribute("role", "status");
  // While it is up, a wheel flick must not move the site underneath.
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(300);
  await expect(loader).toBeVisible();
  await expect(loader).toHaveCount(0, { timeout: 40_000 });
  await loaded(page);
  await expect(current(page)).toHaveAttribute("aria-label", "About");
  await expect(page.locator("canvas[data-water]")).toBeHidden();
  await page.keyboard.press("ArrowDown");
  await expect(current(page)).toHaveAttribute("aria-label", "Stack", { timeout: 5000 });
});
