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

test.describe("the stack section", () => {
  test("floats every item's logo over the section, under the title, with a palm's shadow in the corner", async ({ page }) => {
    await page.goto("/#stack", { waitUntil: "networkidle" });
    await expect(page.locator('[data-boot="done"]')).toHaveCount(1, { timeout: 40_000 });
    const stack = page.locator("#stack");
    const marks = stack.getByRole("img");
    // Twelve items in the seed: eleven logos and REST's braces mark, each named for a screen reader.
    await expect(marks).toHaveCount(12);
    await expect(stack.getByRole("img", { name: "React" })).toHaveAttribute("src", "/stack/react.svg");
    await expect(stack.getByRole("img", { name: "REST" })).toHaveText("{REST}");

    const view = page.viewportSize()!;
    const title = (await stack.locator("h1").boundingBox())!;
    const boxes = await marks.evaluateAll((els) => els.map((el) => el.closest("li")!.getBoundingClientRect().toJSON()));
    for (const b of boxes) {
      expect(b.width).toBeGreaterThan(40);
      expect(b.left).toBeGreaterThanOrEqual(0);
      expect(b.right).toBeLessThanOrEqual(view.width);
      expect(b.top).toBeGreaterThan(title.y + title.height);
      expect(b.bottom).toBeLessThan(view.height - 56); // clear of the dock
    }

    // The palm hangs from the top corner; once its canvas has drawn, it takes over from the still picture.
    const palm = stack.locator('canvas[data-palm="live"]');
    await expect(palm).toHaveAttribute("aria-hidden", "true");
    const p = (await palm.boundingBox())!;
    expect(p.y).toBeLessThanOrEqual(1);
    expect(Math.abs(p.x + p.width - view.width)).toBeLessThanOrEqual(1);
    const still = stack.locator("img[data-still-palm]");
    await expect(still).toHaveAttribute("data-still-palm", "replaced");
    expect(await still.evaluate((el) => getComputedStyle(el).opacity)).toBe("0");
  });

  test("the palm's shadow moves in the air: the fronds swing, the corner they hang from holds still", async ({ page }) => {
    await page.goto("/#stack", { waitUntil: "networkidle" });
    await expect(page.locator('[data-boot="done"]')).toHaveCount(1, { timeout: 40_000 });
    const palm = page.locator('#stack canvas[data-palm="live"]');
    await expect(palm).toHaveCount(1, { timeout: 15_000 });
    // Ink coverage of the canvas, in a grid of cells: what moves is where the fronds are.
    const cells = () =>
      palm.evaluate((c: HTMLCanvasElement) => {
        const copy = document.createElement("canvas");
        copy.width = 40;
        copy.height = 16;
        const ctx = copy.getContext("2d")!;
        ctx.drawImage(c, 0, 0, 40, 16);
        const d = ctx.getImageData(0, 0, 40, 16).data;
        return Array.from({ length: 40 * 16 }, (_, i) => d[i * 4 + 3]);
      });
    await page.waitForTimeout(3000); // past the air's rise from still
    const a = await cells();
    expect(Math.max(...a), "the canvas draws the fronds").toBeGreaterThan(150);
    let moved = 0;
    await expect
      .poll(
        async () => {
          const b = await cells();
          moved = a.reduce((n, v, i) => n + (Math.abs(v - b[i]) > 12 ? 1 : 0), 0);
          return moved;
        },
        { timeout: 15_000 },
      )
      .toBeGreaterThan(8);
    // The top-right corner, where the fronds come from, barely moves.
    const b = await cells();
    const corner = (xs: number[]) => xs.filter((_, i) => i % 40 >= 37 && Math.floor(i / 40) < 2);
    corner(a).forEach((v, i) => expect(Math.abs(v - corner(b)[i])).toBeLessThan(25));
  });

  test("for reduced motion the palm is the still picture: no canvas takes over", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/#stack", { waitUntil: "networkidle" });
    await expect(page.locator('[data-boot="done"]')).toHaveCount(1, { timeout: 40_000 });
    await page.waitForTimeout(1500);
    await expect(page.locator('#stack canvas[data-palm="live"]')).toHaveCount(0);
    const still = page.locator("#stack img[src='/stack/palm-shadow.webp']");
    expect(await still.evaluate((el) => getComputedStyle(el).opacity)).not.toBe("0");
    // The fronds still cast their softer shadow on the wall.
    expect(await still.evaluate((el) => getComputedStyle(el).filter)).toContain("drop-shadow");
  });

  test("hovering a logo shows its name in a frosted tooltip, and leaving hides it", async ({ page }) => {
    await page.goto("/#stack", { waitUntil: "networkidle" });
    await expect(page.locator('[data-boot="done"]')).toHaveCount(1, { timeout: 40_000 });
    const logo = page.locator("#stack li").filter({ has: page.getByRole("img", { name: "Docker" }) });
    const tip = logo.locator("[data-tip]");
    const opacity = () => tip.evaluate((el) => Number(getComputedStyle(el).opacity));
    await expect(tip).toHaveText("Docker");
    expect(await opacity()).toBe(0);
    // No native tooltip on top of ours.
    await expect(logo).not.toHaveAttribute("title");

    await logo.hover();
    await expect.poll(opacity, { timeout: 5_000 }).toBe(1);
    expect(await tip.evaluate((el) => getComputedStyle(el).backdropFilter)).toContain("blur");
    // It sits above the logo, centred on it.
    const t = (await tip.boundingBox())!;
    const l = (await logo.boundingBox())!;
    expect(t.y + t.height).toBeLessThanOrEqual(l.y + 1);
    expect(Math.abs(t.x + t.width / 2 - (l.x + l.width / 2))).toBeLessThanOrEqual(2);

    await page.mouse.move(5, 400);
    await expect.poll(opacity, { timeout: 5_000 }).toBe(0);
  });

  test("the logos drift on their own, and hold still for reduced motion", async ({ page }) => {
    await page.goto("/#stack", { waitUntil: "networkidle" });
    await expect(page.locator('[data-boot="done"]')).toHaveCount(1, { timeout: 40_000 });
    const drift = () => page.locator("#stack li span").first().evaluate((el) => getComputedStyle(el).transform);
    const first = await drift();
    await expect.poll(drift, { timeout: 15_000 }).not.toBe(first);

    await page.emulateMedia({ reducedMotion: "reduce" });
    const still = await drift();
    await page.waitForTimeout(1500);
    expect(await drift()).toBe(still);
  });
});

test("the dashboard sits on the site background and says what to set up", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveTitle("Dashboard");
  // No auth env vars in the e2e environment: the setup notice, not a blank page.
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
    // Projects, Tags and Settings have pages behind them, so they are links; the rest are section buttons.
    await expect(nav.getByRole("button")).toHaveText(["Sections", "Calendar"]);
    await expect(nav.getByRole("link", { name: "Projects" })).toHaveAttribute("href", "/dashboard/projects");
    await expect(nav.getByRole("link", { name: "Tags" })).toHaveAttribute("href", "/dashboard/tags");
    await expect(nav.getByRole("link", { name: "Settings" })).toHaveAttribute("href", "/dashboard/settings");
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
    await nav.getByRole("link", { name: "Tags" }).click();
    await expect(page).toHaveURL(/\/dashboard\/tags$/);
    await expect(nav.getByRole("link", { name: "Tags" })).toHaveAttribute("aria-current", "page");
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
