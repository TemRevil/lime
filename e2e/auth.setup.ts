import { expect, test as setup } from "@playwright/test";
import { localAccount, localEnv } from "../scripts/local";
import { OWNER, OWNER_SESSION, STRANGER } from "./accounts";

setup("the owner signs in", async ({ page }) => {
  const env = localEnv(); // refuses any database that is not local
  await localAccount(env, OWNER.email, OWNER.password, true);
  await localAccount(env, STRANGER.email, STRANGER.password, false);

  await page.goto("/dashboard/login");
  await page.getByLabel("Email").fill(OWNER.email);
  await page.getByLabel("Password").fill(OWNER.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("complementary", { name: "Dashboard" })).toBeVisible({ timeout: 40_000 });
  await page.context().storageState({ path: OWNER_SESSION });
});
