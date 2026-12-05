import { expect, test, type Page } from "@playwright/test";
import { PNG } from "pngjs";

/** Share of pixels that differ noticeably between two screenshots. */
function diff(a: Buffer, b: Buffer): number {
  const A = PNG.sync.read(a);
  const B = PNG.sync.read(b);
  let n = 0;
  for (let i = 0; i < A.data.length; i += 4) {
    const d = Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]);
    if (d > 24) n++;
  }
  return n / (A.width * A.height);
}

async function open(page: Page, hash = "") {
  await page.goto(`/${hash}`, { waitUntil: "networkidle" });
  // The server-rendered page always says "About"; wait until the client has applied the hash.
  if (hash) await expect(page.locator('nav a[aria-current="true"]')).toHaveAttribute("href", hash, { timeout: 20_000 });
  // wait for the first entrance and the idle snapshot warm-up
  await page.waitForTimeout(4500);
}

/** Records one canvas frame, read in the same task as the draw, once the water has run for `afterMs`. */
async function recordWaterFrame(page: Page, afterMs: number) {
  await page.addInitScript((afterMs) => {
    const w = window as unknown as { __mid?: string; __t0?: number | null };
    const orig = window.requestAnimationFrame.bind(window);
    w.__t0 = null;
    window.requestAnimationFrame = (cb) =>
      orig((ts) => {
        cb(ts);
        const c = document.querySelector<HTMLCanvasElement>("canvas[data-water]");
        if (c && !c.hidden && !w.__mid) {
          w.__t0 ??= ts;
          if (ts - w.__t0 >= afterMs) w.__mid = c.toDataURL("image/png");
        }
      });
  }, afterMs);
}

async function waterFrame(page: Page): Promise<Buffer> {
  const url = await page.evaluate(() => (window as unknown as { __mid?: string }).__mid);
  expect(url, "a mid-transition canvas frame was captured").toBeTruthy();
  return Buffer.from(url!.split(",")[1], "base64");
}

test("desktop step shows real water mid-transition, then settles on the live next section", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const ref = await ctx.newPage();
  await open(ref, "#stack");
  const toStable = await ref.screenshot();
  await ref.close();

  const page = await ctx.newPage();
  await recordWaterFrame(page, 450);
  await open(page);
  const fromStable = await page.screenshot();

  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(3500);
  const mid = await waterFrame(page);
  expect(diff(mid, fromStable)).toBeGreaterThan(0.02);
  expect(diff(mid, toStable)).toBeGreaterThan(0.02);

  await expect(page.locator("canvas[data-water]")).toBeHidden();
  const after = await page.screenshot();
  expect(diff(after, toStable)).toBeLessThan(0.002);
  await ctx.close();
});

test("the water frames carry the sections' text, not blank pages", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.addInitScript(() => {
    const w = window as unknown as { __mid?: string; __t0?: number | null };
    const orig = window.requestAnimationFrame.bind(window);
    w.__t0 = null;
    window.requestAnimationFrame = (cb) =>
      orig((ts) => {
        cb(ts);
        const c = document.querySelector<HTMLCanvasElement>("canvas[data-water]");
        if (c && !c.hidden && !w.__mid) {
          w.__t0 ??= ts;
          if (ts - w.__t0 >= 500) w.__mid = c.toDataURL("image/png"); // read in the same task as the draw
        }
      });
  });
  await open(page, "#stack");
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(3000);
  const url = await page.evaluate(() => (window as unknown as { __mid?: string }).__mid);
  expect(url, "a mid-transition canvas frame was captured").toBeTruthy();

  const png = PNG.sync.read(Buffer.from(url!.split(",")[1], "base64"));
  let dark = 0;
  for (let i = 0; i < png.data.length; i += 4) if (png.data[i] + png.data[i + 1] + png.data[i + 2] < 300) dark++;
  // The big title alone covers well over 1% of the screen in ink.
  expect(dark / (png.width * png.height)).toBeGreaterThan(0.01);
  await page.close();
});
