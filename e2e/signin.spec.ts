import { expect, test, type Page } from "@playwright/test";
import { OWNER, STRANGER } from "./accounts";

const aside = (page: Page) => page.getByRole("complementary", { name: "Dashboard" });

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/dashboard/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("a visitor asking for the dashboard is sent to the sign-in page before any of it is sent", async ({ page, request }) => {
  for (const path of ["/dashboard", "/dashboard/anything"]) {
    const answer = await request.get(path, { maxRedirects: 0 });
    expect(answer.status()).toBe(307);
    expect(new URL(answer.headers().location, "http://localhost").pathname).toBe("/dashboard/login");
  }
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/dashboard\/login$/);
  await expect(page.locator('head meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(aside(page)).toHaveCount(0);
});

test("a wrong password says so, keeps the email, and opens nothing", async ({ page }) => {
  await signIn(page, OWNER.email, "not-the-password");
  await expect(page.locator("#sign-in-error")).toHaveText("Wrong email or password.");
  await expect(page.getByLabel("Email")).toHaveValue(OWNER.email);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/dashboard\/login$/);
});

test("an account that is not an owner is refused, with the right password", async ({ page }) => {
  await signIn(page, STRANGER.email, STRANGER.password);
  await expect(page.locator("#sign-in-error")).toHaveText("This account cannot open the dashboard.");
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/dashboard\/login$/);
});

test("an owner gets in, stays in after a reload, and Log out closes the door", async ({ page, context }) => {
  await signIn(page, OWNER.email, OWNER.password);
  await expect(aside(page)).toBeVisible({ timeout: 40_000 });
  await expect(page).toHaveURL(/\/dashboard\/projects$/);
  await page.reload();
  await expect(aside(page)).toBeVisible();

  const session = (await context.cookies("http://localhost:3100/dashboard")).filter((c) => c.name.includes("auth-token"));
  expect(session.length).toBeGreaterThan(0);
  expect(session.every((c) => c.httpOnly && c.path === "/dashboard")).toBe(true);

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/dashboard\/login$/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/dashboard\/login$/);
});
