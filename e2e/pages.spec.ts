import { expect, test } from "@playwright/test";

test("the first HTML holds no plain 'Loading' text, only the page colour until the loader", async ({ request }) => {
  const html = await (await request.get("/")).text();
  // The old Suspense fallback was a bare <p role="status">Loading</p> in the fallback font; the real loader is drawn, not typed.
  expect(html).not.toMatch(/<p[^>]*>\s*Loading\s*<\/p>/);
});

test("the Arabic route is an Arabic document with Arabic content, and English stays at the root", async ({ request }) => {
  const ar = await (await request.get("/ar")).text();
  expect(ar).toContain('lang="ar" dir="rtl"');
  expect(ar).toContain("مهند درويش");
  expect(ar).toContain("<title>محفظة مهند درويش | مطوّر برمجيات</title>");

  const en = await (await request.get("/")).text();
  expect(en).toContain('<html lang="en"');
  expect(en).toContain("Mohand&#x27;s Portfolio");
});

test("on /ar the site boots in Arabic: RTL, Lemonada, Arabic dock, and a way back to English", async ({ page }) => {
  await page.goto("/ar");
  await expect(page).toHaveTitle("محفظة مهند درويش | مطوّر برمجيات");
  await expect(page.locator('[data-boot="done"]')).toHaveCount(1, { timeout: 40_000 });

  const wrapper = page.locator('[lang="ar"]');
  await expect(wrapper).toHaveAttribute("dir", "rtl");
  // Lemonada reaches the titles: the deck's font stack names it first.
  const family = await page.locator("h1").first().evaluate((el) => getComputedStyle(el).fontFamily);
  expect(family).toContain("Lemonada");

  await expect(page.locator('nav a[aria-current="true"]')).toHaveAttribute("aria-label", "من أنا");
  await expect(page.getByRole("link", { name: "English" })).toHaveAttribute("href", "/");
});

test("the language switch sits in the dock, as a short label", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.locator('[data-boot="done"]')).toHaveCount(1, { timeout: 40_000 });
  const dock = page.locator("nav");
  const switchToArabic = dock.getByRole("link", { name: "العربية" });
  await expect(switchToArabic).toHaveAttribute("href", "/ar");
  await expect(switchToArabic).toHaveText("ع"); // the short label, not the full language name
});

test("the dashboard sits on the site background and says what to set up", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveTitle("Dashboard");
  // No DASHBOARD_PASSWORD in the e2e environment: the setup notice, not a blank page.
  await expect(page.getByRole("heading", { name: "Dashboard not set up yet" })).toBeVisible();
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
    // Projects is the one entry with a page behind it, so it is a link; the rest are section buttons.
    await expect(nav.getByRole("button")).toHaveText(["Sections", "Tags", "Calendar", "Settings"]);
    await expect(nav.getByRole("link", { name: "Projects" })).toHaveAttribute("href", "/dashboard/projects");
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
    await expect(nav.getByRole("button", { name: "Sections" })).toHaveAttribute("aria-current", "page");
    await nav.getByRole("button", { name: "Tags" }).click();
    await expect(nav.getByRole("button", { name: "Tags" })).toHaveAttribute("aria-current", "page");
    await expect(nav.getByRole("button", { name: "Sections" })).not.toHaveAttribute("aria-current", "page");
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
  test.use({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });

  test("has no pointer to read, so the nub is simply there", async ({ page }) => {
    await page.goto("/dashboard");
    const handle = page.locator("aside > button[aria-expanded]");
    await expect.poll(() => handle.evaluate((el) => parseFloat(getComputedStyle(el).opacity))).toBeGreaterThan(0.95);
    await handle.tap();
    await expect(handle).toHaveAttribute("aria-expanded", "false");
  });
});
