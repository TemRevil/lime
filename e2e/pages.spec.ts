import { expect, test } from "@playwright/test";

test("the first HTML holds no plain 'Loading' text, only the page colour until the loader", async ({ request }) => {
  const html = await (await request.get("/")).text();
  // The old Suspense fallback was a bare <p role="status">Loading</p> in the fallback font; the real loader is drawn, not typed.
  expect(html).not.toMatch(/<p[^>]*>\s*Loading\s*<\/p>/);
});

test("the dashboard is a clean page on the site background", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveTitle("Dashboard");
  await expect(page.locator("main")).toBeEmpty();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(235, 238, 224)");
  await expect(page.locator('head meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test.describe("the dashboard aside", () => {
  const dropX = (page: import("@playwright/test").Page) =>
    page.locator("[data-drop]").evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41);

  test("floats, is rounded and empty, and is drawn through the goo filter", async ({ page }) => {
    await page.goto("/dashboard");
    const aside = page.getByRole("complementary", { name: "Dashboard" });
    const box = (await aside.boundingBox())!;
    expect(box.x).toBeGreaterThan(0);
    expect(box.y).toBeGreaterThan(0);
    expect(box.y + box.height).toBeLessThan(800);
    await expect(aside.locator("> div").last()).toBeEmpty();
    const body = aside.locator("> div").first().locator("> div").first();
    expect(parseFloat(await body.evaluate((el) => getComputedStyle(el).borderTopLeftRadius))).toBeGreaterThanOrEqual(20);
    expect(await aside.locator("> div").first().evaluate((el) => getComputedStyle(el).filter)).toContain("dashboard-goo");
    await expect(page.locator("filter#dashboard-goo feColorMatrix")).toHaveCount(1);
  });

  test("a drop is drawn out toward the pointer and pulled back in when it leaves", async ({ page }) => {
    await page.goto("/dashboard");
    await page.mouse.move(900, 400);
    await page.waitForTimeout(300);
    const rest = await dropX(page);
    await page.mouse.move(330, 400, { steps: 6 });
    await expect.poll(() => dropX(page), { timeout: 3000 }).toBeGreaterThan(rest + 20);
    await page.mouse.move(900, 400, { steps: 6 });
    await expect.poll(() => dropX(page), { timeout: 3000 }).toBeLessThan(rest + 1);
  });
});
