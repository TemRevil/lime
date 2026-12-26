import { expect, test } from "@playwright/test";

/** The loader covers the site until it is ready. */
async function loaded(page: import("@playwright/test").Page) {
  await expect(page.locator('[data-boot="done"]')).toHaveCount(1, { timeout: 40_000 });
}

test("a project row opens its own page, and the way back returns to Projects", async ({ page }) => {
  await page.goto("/#projects", { waitUntil: "networkidle" });
  await loaded(page);

  const link = page.locator('#projects a[href^="/projects/"]').first();
  await expect(link).toBeVisible();
  const href = (await link.getAttribute("href"))!;
  await link.click();

  await expect(page).toHaveURL(new RegExp(href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  // Next.js may retain the prior route in a display:none cache; it must not
  // remain visible over the reading page.
  await expect(page.locator("[data-boot]")).toBeHidden();
  const title = page.locator("main h1:visible");
  await expect(title).toBeVisible({ timeout: 40_000 });
  expect((await title.textContent())?.trim().length).toBeGreaterThan(0);

  await page.getByRole("link", { name: /All projects/ }).first().click();
  // Back on the home page, on the Projects section — with no section hash left in the URL.
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("#projects")).toHaveAttribute("data-active", "true", { timeout: 20_000 });
});

test("an unknown project slug shows the 404 page, never indexed", async ({ page }) => {
  await page.goto("/projects/this-project-does-not-exist");
  await expect(page.getByRole("heading", { name: /Nothing here but empty paper/ })).toBeVisible();
  await expect(page.locator('head meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});
