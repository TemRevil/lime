import { expect, test } from "@playwright/test";

type Page = import("@playwright/test").Page;
const current = (page: Page) => page.locator('nav a[aria-current="true"]');

/** The loader covers the site (and locks it) until it is ready; every test starts after that. */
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
  await expect(page.locator("#about")).toHaveAttribute("data-active", "true");
  await expect(current(page)).toHaveAttribute("aria-label", "About");
});

test("stepping down on the last section does nothing and input stays usable", async ({ page }) => {
  await page.goto("/#developer", { waitUntil: "networkidle" });
  await loaded(page);
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(400);
  await expect(page.locator("#developer")).toHaveAttribute("data-active", "true");
  await page.keyboard.press("ArrowUp");
  await page.waitForTimeout(3000);
  await expect(current(page)).toHaveAttribute("aria-label", "Projects");
});

test("a hash opens that section directly, then leaves the URL clean", async ({ page }) => {
  await page.goto("/#projects", { waitUntil: "networkidle" });
  await expect(current(page)).toHaveAttribute("aria-label", "Projects", { timeout: 20_000 });
  await loaded(page);
  await expect(page.locator("#projects")).toHaveAttribute("data-active", "true");
  await expect(page).not.toHaveURL(/#/, { timeout: 10_000 });
});

/** Steps down from the first section and records, on every frame, which section is shown and how visible things are. */
async function recordStep(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __seen: { leaving: boolean; about: number; title: number; stack: number; at: number }[] };
    w.__seen = [];
    const about = document.getElementById("about")!;
    const stack = document.getElementById("stack")!;
    const title = about.querySelector("h1")!;
    const opacity = (el: Element) => Number(getComputedStyle(el).opacity);
    const start = performance.now();
    const tick = () => {
      w.__seen.push({
        leaving: about.getAttribute("data-active") === "true",
        about: opacity(about),
        title: opacity(title),
        stack: opacity(stack),
        at: performance.now() - start,
      });
      if (performance.now() - start < 3500) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(3800);
  return page.evaluate(
    () => (window as unknown as { __seen: { leaving: boolean; about: number; title: number; stack: number; at: number }[] }).__seen,
  );
}

const between = (v: number) => v > 0.05 && v < 0.95;

test("a step fades the whole section out and the next one in: nothing on either is cut", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await loaded(page);
  const seen = await recordStep(page);
  // The section itself fades, so the parts with no entrance of their own (the portrait, the palm) go with it.
  expect(seen.filter((f) => f.leaving && between(f.about)).length, "frames of the leaving section fading").toBeGreaterThan(2);
  expect(seen.filter((f) => !f.leaving && between(f.stack)).length, "frames of the next section fading in").toBeGreaterThan(2);
  await expect(page.locator("#stack")).toHaveCSS("opacity", "1");
});

test("the leaving section's title never pops back to fully shown before it goes", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await loaded(page);
  await page.waitForTimeout(1200); // past the title's own entrance
  const seen = await recordStep(page);
  const faded = seen.findIndex((f) => f.title < 0.3);
  expect(faded, "the leaving title faded out").toBeGreaterThan(-1);
  expect(seen.slice(faded).filter((f) => f.leaving && f.title > 0.5)).toHaveLength(0);
});

test("the next step is taken soon after the last one, even on the section with the most to bring in", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await loaded(page);
  await page.waitForTimeout(1200);
  await page.keyboard.press("ArrowDown"); // to the stack: a title and twelve logos
  // About 1.7 s with a graphics card; these tests draw without one, where the hero makes it up to 2.1 s.
  await page.waitForTimeout(2200);
  await page.keyboard.press("ArrowDown");
  await expect(current(page)).toHaveAttribute("aria-label", "Projects", { timeout: 500 });
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("scrolls normally through every section with no sideways overflow", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await loaded(page);
    const before = await page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, 900);
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(before);
    for (const id of ["stack", "projects", "developer"]) {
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

  // `/ar` renders the same deck and project index without a database.
  test("a project row never clips its content", async ({ page }) => {
    await page.goto("/ar", { waitUntil: "networkidle" });
    await loaded(page);
    await page.evaluate(() => document.getElementById("projects")!.scrollIntoView());
    const cards = page.locator("#projects ol > li > a");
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
  await page.keyboard.press("ArrowDown");
  await expect(current(page)).toHaveAttribute("aria-label", "Stack", { timeout: 5000 });
});

test("the loader finishes writing its word before it leaves, even when the page itself came late", async ({ page }) => {
  await page.route("**/", async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  // The last letter's ink at the moment the loader starts to leave.
  await page.addInitScript(() => {
    new MutationObserver(() => {
      const w = window as unknown as { __ink?: number };
      const loader = document.querySelector('[data-loader][data-leaving="true"]');
      if (!loader || w.__ink !== undefined) return;
      w.__ink = Number(getComputedStyle([...loader.querySelectorAll("path")].at(-1)!).fillOpacity);
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-leaving"] });
  });
  await page.goto("/", { waitUntil: "load" });
  await loaded(page);
  expect(await page.evaluate(() => (window as unknown as { __ink?: number }).__ink)).toBe(1);
});
