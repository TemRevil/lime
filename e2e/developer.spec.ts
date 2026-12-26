import { expect, test } from "@playwright/test";

type Page = import("@playwright/test").Page;

const year = (y: number, count: number) => ({
  year: y,
  days: Array.from({ length: 365 }, (_, i) => ({ date: new Date(Date.UTC(y, 0, 1 + i)).toISOString().slice(0, 10), count: i % 5 ? 0 : count })),
});
const repo = (name: string) => ({ name, url: `https://github.com/someone/${name}`, about: "What it is", stars: 1, forks: 0, language: "TypeScript" });
const data = {
  handle: "someone",
  url: "https://github.com/someone",
  stars: 12,
  forks: 3,
  repos: 9,
  followers: 4,
  years: [year(2025, 1), year(2026, 2)],
  streak: 7,
  featured: ["one", "two", "three"].map(repo),
};

/** GitHub is not asked: its answer is this one, so the tests do not depend on it. */
async function open(page: Page, over: object = {}, path = "/#developer") {
  await page.route("**/api/github", (route) => route.fulfill({ json: { ...data, ...over } }));
  await page.goto(path);
  await expect(page.locator('[data-boot="done"]')).toHaveCount(1, { timeout: 40_000 });
  await expect(page.locator("canvas[data-fire]")).toBeAttached();
}

/** How many times the fire is drawn anew in two seconds. */
const drawings = (page: Page) =>
  page.locator("canvas[data-fire]").evaluate(
    (el) =>
      new Promise<number>((resolve) => {
        let n = 0;
        const seen = new MutationObserver((all) => (n += all.length));
        seen.observe(el, { attributes: true, attributeFilter: ["data-drawing"] });
        setTimeout(() => resolve(n), 2000);
      }),
  );

test("the fire is drawn fifteen times a second while its section is shown, and rests when it is not", async ({ page }) => {
  await open(page);
  const shown = await drawings(page);
  expect(shown).toBeGreaterThan(8); // a machine without a graphics card may miss some
  expect(shown).toBeLessThanOrEqual(32);
  await page.keyboard.press("ArrowUp");
  await expect(page.locator("#projects")).toHaveAttribute("data-active", "true");
  await page.waitForTimeout(500);
  expect(await drawings(page)).toBe(0);
});

test("without a streak the fire is out, a still drawing", async ({ page }) => {
  await open(page, { streak: 0 });
  await expect(page.locator('canvas[data-fire="out"]')).toBeAttached();
  expect(await drawings(page)).toBe(0);
});

test("with reduced motion the fire is one still drawing", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  expect(await drawings(page)).toBe(0);
  const inked = await page.locator("canvas[data-fire]").evaluate((el: HTMLCanvasElement) =>
    el.getContext("2d")!.getImageData(0, 0, el.width, el.height).data.some((v, i) => i % 4 === 3 && v > 60),
  );
  expect(inked).toBe(true);
});

test("the years can be gone through, and a day says what was done on it", async ({ page }) => {
  await open(page);
  const section = page.locator("#developer");
  await expect(section.getByText("146 contributions")).toBeVisible();
  await expect(section.getByRole("button", { name: "Next year" })).toBeDisabled();
  await section.getByRole("button", { name: "Previous year" }).click();
  await expect(section.getByText("73 contributions")).toBeVisible();
  await expect(section.getByRole("button", { name: "Previous year" })).toBeDisabled();
  await section.locator('[data-i="100"]').hover();
  await expect(section.locator("[data-tip]")).toHaveText(/^1 on .*11 April$/);
});

test("the title is as big as every other section's, and in the same place", async ({ page }) => {
  for (const size of [{ width: 1280, height: 800 }, { width: 1536, height: 730 }]) {
    await page.setViewportSize(size);
    await open(page);
    const [stack, developer] = await page.evaluate(() =>
      ["stack", "developer"].map((id) => {
        const title = document.querySelector<HTMLElement>(`#${id} h1`)!;
        return { size: getComputedStyle(title).fontSize, top: title.offsetTop + (title.offsetParent as HTMLElement).offsetTop };
      }),
    );
    expect(developer).toEqual(stack);
  }
});

test("the busier the day, the deeper the same green", async ({ page }) => {
  await open(page);
  const greens = await page.evaluate(() =>
    [1, 2, 3, 4].map((level) => getComputedStyle(document.querySelector(`#developer p [data-level="${level}"]`)!).backgroundColor.match(/\d+/g)!.map(Number)),
  );
  for (const [i, [r, g, b]] of greens.entries()) {
    expect(g).toBeGreaterThan(Math.max(r, b));
    if (i) expect(g).toBeLessThan(greens[i - 1][1]);
  }
});

for (const path of ["/#developer", "/ar#developer"]) {
  test(`a laptop's screen holds the whole section: ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 650 });
    await open(page, {}, path);
    const spill = await page.locator("#developer [data-scroll-stack]").evaluate((el) => el.scrollHeight - el.clientHeight);
    expect(spill).toBeLessThanOrEqual(0);
  });
}

test("when GitHub cannot be read it says so, and Retry asks again", async ({ page }) => {
  let down = true;
  await page.route("**/api/github", (route) => (down ? route.fulfill({ status: 502, json: { error: "secret detail" } }) : route.fulfill({ json: data })));
  await page.goto("/#developer");
  const alert = page.locator('#developer [role="alert"]');
  await expect(alert).toContainText("unavailable", { timeout: 40_000 });
  await expect(alert).not.toContainText("secret detail");
  await expect(page.locator('[data-boot="done"]')).toHaveCount(1, { timeout: 40_000 });
  down = false;
  await alert.getByRole("button", { name: "Retry" }).click();
  await expect(page.locator("canvas[data-fire]")).toBeAttached();
});
