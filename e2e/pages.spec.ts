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
