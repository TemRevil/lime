import { expect, test } from "@playwright/test";

const current = (page: import("@playwright/test").Page) => page.locator('nav a[aria-current="true"]');

test("a wheel burst moves exactly one section", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  for (let i = 0; i < 25; i++) await page.mouse.wheel(0, 50);
  await page.waitForTimeout(3500);
  await expect(current(page)).toHaveText("Stack");
});

test("stepping up on the first section does nothing", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  await page.keyboard.press("ArrowUp");
  await page.waitForTimeout(400);
  await expect(page.locator("canvas[data-water]")).toBeHidden();
  await expect(current(page)).toHaveText("About");
});

test("stepping down on the last section does nothing and input stays usable", async ({ page }) => {
  await page.goto("/#github", { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(400);
  await expect(page.locator("canvas[data-water]")).toBeHidden();
  await page.keyboard.press("ArrowUp");
  await page.waitForTimeout(3000);
  await expect(current(page)).toHaveText("Clients");
});

test("a hash opens that section with no water", async ({ page }) => {
  await page.goto("/#projects", { waitUntil: "networkidle" });
  await expect(current(page)).toHaveText("Projects", { timeout: 20_000 });
  await expect(page.locator("canvas[data-water]")).toBeHidden();
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("scrolls normally through every section with no water and no sideways overflow", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.locator("canvas[data-water]")).toHaveCount(0);
    const before = await page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, 900);
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(before);
    for (const id of ["stack", "projects", "testimonials", "github"]) {
      await page.evaluate((id) => document.getElementById(id)!.scrollIntoView(), id);
      await page.waitForTimeout(500);
      await expect(page.locator(`#${id}`)).toBeInViewport({ ratio: 0.3 });
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
});
