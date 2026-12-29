import { expect, test } from "@playwright/test";
import { OWNER_SESSION } from "./accounts";

// Everything here is behind the sign-in; `auth.setup.ts` signs the owner in once.
test.use({ storageState: OWNER_SESSION });

test("the dashboard opens on Projects, on the site background", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/dashboard\/projects$/);
  await expect(page).toHaveTitle(/Dashboard/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Projects");
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(235, 238, 224)");
  await expect(page.locator('head meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test.describe("the dashboard aside", () => {
  type Page = import("@playwright/test").Page;
  const handleOf = (page: Page) => page.locator("aside > button[aria-expanded]");
  const opacity = (page: Page) => handleOf(page).evaluate((el) => parseFloat(getComputedStyle(el).opacity));
  /** The right-most x of the glass's clip polygon, in panel coordinates: where the nub's tip is (the panel's width when there is none). */
  const tipX = (page: Page) =>
    page.locator("[data-glass]").evaluate((el) => {
      const nums = [...(el as HTMLElement).style.clipPath.matchAll(/(-?[\d.]+)px (-?[\d.]+)px/g)].map((m) => parseFloat(m[1]));
      return Math.max(...nums);
    });
  const panelBox = async (page: Page) => (await page.getByRole("complementary", { name: "Dashboard" }).boundingBox())!;

  /** Brings the pointer in from the page toward the frame, as someone going for the button would. */
  async function approach(page: Page) {
    const b = await panelBox(page);
    await page.mouse.move(900, 400);
    await page.mouse.move(b.x + b.width + 8, 400, { steps: 6 });
    // Frames are slow here (a software renderer blurring the backdrop), and an animation step is capped, so allow time.
    await expect.poll(() => opacity(page), { timeout: 45_000 }).toBeGreaterThan(0.8);
  }

  test("floats and is liquid glass: translucent, blurring, shaped by a polygon", async ({ page }) => {
    await page.goto("/dashboard");
    const box = await panelBox(page);
    expect(box.x).toBeGreaterThan(0);
    expect(box.y).toBeGreaterThan(0);
    expect(box.y + box.height).toBeLessThan(800);
    const style = await page.locator("[data-glass]").evaluate((el) => {
      const c = getComputedStyle(el);
      return { blur: c.backdropFilter, clip: c.clipPath, bg: c.backgroundImage };
    });
    expect(style.blur).toContain("blur(");
    expect(style.clip).toMatch(/^polygon\(/);
    expect(style.bg).toContain("gradient"); // a tint, not an opaque fill
    expect(style.bg).not.toContain("rgb(255, 255, 255)"); // every stop is translucent
  });

  test("no nub at rest, and none while the pointer just uses the panel", async ({ page }) => {
    await page.goto("/dashboard");
    const b = await panelBox(page);
    await page.mouse.move(1000, 500);
    await page.waitForTimeout(700);
    expect(await opacity(page)).toBe(0);
    expect(await tipX(page)).toBeCloseTo(b.width, 0); // the plain rounded panel

    // Over the list, nowhere near the edge: reading, picking a section.
    await page.mouse.move(b.x + 100, 200, { steps: 5 });
    await page.mouse.move(b.x + 100, 330, { steps: 5 });
    await page.waitForTimeout(900);
    expect(await opacity(page)).toBe(0);
    expect(await tipX(page)).toBeCloseTo(b.width, 0);
  });

  test("the nub grows out when the pointer closes in on the frame, and goes when it leaves", async ({ page }) => {
    await page.goto("/dashboard");
    const b = await panelBox(page);
    await approach(page);
    expect(await tipX(page)).toBeGreaterThan(b.width + 10);
    await page.mouse.move(1000, 500, { steps: 6 });
    await expect.poll(() => opacity(page), { timeout: 45_000 }).toBe(0);
    await expect.poll(() => tipX(page), { timeout: 45_000 }).toBeCloseTo(b.width, 0);
  });

  test("over the panel it shows when the pointer heads for the edge, and stays while it rests there", async ({ page }) => {
    await page.goto("/dashboard");
    const b = await panelBox(page);
    await page.mouse.move(b.x + 100, 300);
    await page.waitForTimeout(500);
    expect(await opacity(page)).toBe(0);
    await page.mouse.move(b.x + b.width - 12, 300, { steps: 4 }); // heading for the edge
    await expect.poll(() => opacity(page), { timeout: 45_000 }).toBeGreaterThan(0.5);
    await page.waitForTimeout(1500); // resting at the edge: no flicker away
    expect(await opacity(page)).toBeGreaterThan(0.5);
  });

  test("the fold button sits on the nub, the nub follows the pointer, and pressing it folds and opens the panel", async ({ page }) => {
    test.slow(); // software rendering of the backdrop blur makes every frame slow, and an animation step is capped per frame
    await page.goto("/dashboard");
    const aside = page.getByRole("complementary", { name: "Dashboard" });
    const nav = aside.getByRole("navigation", { name: "Dashboard sections" });
    await expect(nav.getByRole("link")).toHaveText(["Projects", "Calendar", "Settings"]);
    await expect(aside.locator("> div").last().getByRole("button").last()).toHaveAttribute("aria-label", "Log out");

    const b = await panelBox(page);
    await approach(page);
    const center = async () => {
      const r = (await handleOf(page).boundingBox())!;
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    };
    const first = await center();
    expect(first.x).toBeGreaterThan(b.x + b.width); // out past the edge
    await page.mouse.move(b.x + b.width + 40, 200, { steps: 6 });
    await expect.poll(async () => (await center()).y, { timeout: 45_000 }).toBeLessThan(first.y - 100);
    await page.waitForTimeout(1500);
    const c = await center();
    expect(Math.abs(c.x - b.x + 26 - (await tipX(page)))).toBeLessThan(8); // the tip is about one radius past the button's centre

    const width = async () => (await aside.boundingBox())!.width;
    const open = await width();
    await handleOf(page).click();
    await expect.poll(width, { timeout: 45_000 }).toBeLessThan(open / 2);
    await expect(nav.getByRole("link", { name: "Projects" })).toBeVisible();
    await expect(handleOf(page)).toHaveAttribute("aria-expanded", "false");
    // The panel folded out from under the pointer: the nub stays in view a moment, riding the edge to its new place.
    await expect.poll(() => opacity(page), { timeout: 45_000 }).toBeGreaterThan(0.5);
    await approach(page); // and the pointer can come back to it
    await handleOf(page).click();
    await expect.poll(width, { timeout: 45_000 }).toBeGreaterThan(open - 1);
  });

  test("the sections can be picked", async ({ page }) => {
    await page.goto("/dashboard");
    const nav = page.getByRole("navigation", { name: "Dashboard sections" });
    await expect(nav.getByRole("link", { name: "Projects" })).toHaveAttribute("aria-current", "page");
    for (const name of ["Calendar", "Settings"]) {
      await nav.getByRole("link", { name }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
      await expect(nav.locator("[aria-current]")).toHaveText(name);
    }
    // A page inside Settings still counts as Settings.
    await page.getByRole("link", { name: "Tech stack" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tech stack");
    await expect(nav.locator("[aria-current]")).toHaveText("Settings");
  });

  test("a keyboard user reaches the button with Tab: focus shows the nub, Enter folds the panel", async ({ page }) => {
    await page.goto("/dashboard");
    await page.mouse.move(1000, 500);
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab");
      if (await handleOf(page).evaluate((el) => el === document.activeElement)) break;
    }
    await expect(handleOf(page)).toBeFocused();
    await expect.poll(() => opacity(page), { timeout: 45_000 }).toBeGreaterThan(0.9);
    await page.keyboard.press("Enter");
    await expect(handleOf(page)).toHaveAttribute("aria-expanded", "false");
  });
});

test.describe("the dashboard aside on a touch screen", () => {
  test.use({ viewport: { width: 1000, height: 800 }, hasTouch: true, isMobile: true });

  test("has no pointer to read, so the nub is simply there", async ({ page }) => {
    await page.goto("/dashboard");
    const handle = page.locator("aside > button[aria-expanded]");
    await expect.poll(() => handle.evaluate((el) => parseFloat(getComputedStyle(el).opacity))).toBeGreaterThan(0.95);
    await handle.tap();
    await expect(handle).toHaveAttribute("aria-expanded", "false");
  });
});

test.describe("the dashboard on a phone", () => {
  test.use({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });

  test("the aside is a bar along the bottom, with nothing to fold, and nothing runs off the side", async ({ page }) => {
    await page.goto("/dashboard");
    const aside = page.getByRole("complementary", { name: "Dashboard" });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Projects");
    const box = (await aside.boundingBox())!;
    expect(box.height).toBeLessThan(100);
    expect(box.y).toBeGreaterThan(680);
    await expect(aside.locator("> button[aria-expanded]")).toBeHidden();
    for (const path of ["projects", "settings", "settings/contributors", "settings/tech-stack"]) {
      await page.goto(`/dashboard/${path}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    }
  });
});
