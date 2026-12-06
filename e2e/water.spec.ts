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
  // the loader goes away once the site is ready; then the idle snapshot warm-up
  await expect(page.locator('[data-boot="done"]')).toHaveCount(1, { timeout: 40_000 });
  await page.waitForTimeout(4500);
}

/** Records one canvas frame, read in the same task as the draw, once the water has run for `afterMs`. */
async function recordWaterFrame(page: Page, afterMs: number) {
  await page.addInitScript((afterMs) => {
    const w = window as unknown as { __mid?: string; __t0?: number | null; __armed?: boolean };
    const orig = window.requestAnimationFrame.bind(window);
    w.__t0 = null;
    window.requestAnimationFrame = (cb) =>
      orig((ts) => {
        cb(ts);
        const c = document.querySelector<HTMLCanvasElement>("canvas[data-water]");
        if (w.__armed && c && !c.hidden && !w.__mid) {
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

  await page.evaluate(() => ((window as unknown as { __armed?: boolean }).__armed = true));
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
    const w = window as unknown as { __mid?: string; __t0?: number | null; __armed?: boolean };
    const orig = window.requestAnimationFrame.bind(window);
    w.__t0 = null;
    window.requestAnimationFrame = (cb) =>
      orig((ts) => {
        cb(ts);
        const c = document.querySelector<HTMLCanvasElement>("canvas[data-water]");
        if (w.__armed && c && !c.hidden && !w.__mid) {
          w.__t0 ??= ts;
          if (ts - w.__t0 >= 500) w.__mid = c.toDataURL("image/png"); // read in the same task as the draw
        }
      });
  });
  await open(page, "#stack");
  await page.evaluate(() => ((window as unknown as { __armed?: boolean }).__armed = true));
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

test("the loader's drop starts from the written word alone, and ends on the live site", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.addInitScript(() => {
    const w = window as unknown as { __first?: string };
    const orig = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) =>
      orig((ts) => {
        cb(ts);
        const c = document.querySelector<HTMLCanvasElement>("canvas[data-water]");
        if (c && !c.hidden && !w.__first) w.__first = c.toDataURL("image/png"); // the first frame of the drop
      });
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.locator('[data-boot="done"]')).toHaveCount(1, { timeout: 40_000 });
  const url = await page.evaluate(() => (window as unknown as { __first?: string }).__first);
  expect(url, "the loader's drop drew a first frame").toBeTruthy();

  const png = PNG.sync.read(Buffer.from(url!.split(",")[1], "base64"));
  let middle = 0;
  let elsewhere = 0;
  for (let y = 0; y < png.height; y++) {
    for (let x = 0; x < png.width; x++) {
      const i = (y * png.width + x) * 4;
      if (png.data[i] + png.data[i + 1] + png.data[i + 2] >= 300) continue;
      const inMiddle = Math.abs(y / png.height - 0.5) < 0.2 && Math.abs(x / png.width - 0.5) < 0.3;
      if (inMiddle) middle++;
      else elsewhere++;
    }
  }
  // The word is ink in the middle band; nothing of the site (title, portrait) shows yet.
  expect(middle / (png.width * png.height)).toBeGreaterThan(0.02);
  expect(elsewhere / (png.width * png.height)).toBeLessThan(0.001);
  await page.close();
});

test("without water, the leaving section's components never pop back to fully shown before they go", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.addInitScript(() => {
    // No WebGL2: the blur crossfade takes over from the water.
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type === "webgl2" ? null : (getContext as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof getContext;
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.locator('[data-boot="done"]')).toHaveCount(1, { timeout: 40_000 });
  await page.waitForTimeout(1500);

  // Every frame after the step: is the leaving section still on screen, and how visible is its title?
  await page.evaluate(() => {
    const w = window as unknown as { __seen: [boolean, number][] };
    w.__seen = [];
    const leaving = document.getElementById("about")!;
    const title = leaving.querySelector<HTMLElement>("h1")!;
    const tick = () => {
      w.__seen.push([leaving.getAttribute("data-active") === "true", Number(getComputedStyle(title).opacity)]);
      if (w.__seen.length < 240) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(4000);
  const seen = await page.evaluate(() => (window as unknown as { __seen: [boolean, number][] }).__seen);
  const faded = seen.findIndex(([, o]) => o < 0.3);
  expect(faded, "the leaving title faded out").toBeGreaterThan(-1);
  // Once it has faded, it must not come back while its section is still on screen.
  const popped = seen.slice(faded).filter(([active, o]) => active && o > 0.5);
  expect(popped).toHaveLength(0);
  await page.close();
});

test("a step cut short halfway pulls the same wave back, rather than starting another", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await open(page, "#stack");
  await page.evaluate(() => {
    const w = window as unknown as { __hidden: [boolean, number][] };
    w.__hidden = [];
    const tick = (now: number) => {
      w.__hidden.push([document.querySelector<HTMLCanvasElement>("canvas[data-water]")!.hidden, now]);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.keyboard.press("ArrowDown"); // Stack -> Projects
  await page.waitForTimeout(600); // halfway through the water
  await page.keyboard.press("ArrowUp"); // cancel: back to Stack
  await page.waitForTimeout(4500);

  await expect(page.locator('nav a[aria-current="true"]')).toHaveAttribute("href", "#stack");
  await expect(page.locator("canvas[data-water]")).toBeHidden();
  const frames = await page.evaluate(() => (window as unknown as { __hidden: [boolean, number][] }).__hidden);
  const first = frames.findIndex(([h]) => !h);
  const last = frames.findLastIndex(([h]) => !h);
  expect(first, "the water ran").toBeGreaterThan(-1);
  // One unbroken run of water from the first step through the reversal: the canvas is never hidden in between.
  expect(frames.slice(first, last + 1).every(([h]) => !h)).toBe(true);
  // Out ~0.6 s, then pulled back the same distance: about 1.2 s in all. A second full 1.5 s wave would take ~2.1 s.
  const span = frames[last][1] - frames[first][1];
  expect(span).toBeGreaterThan(900);
  expect(span, "pulled back, not a new wave").toBeLessThan(1900);
  await page.close();
});
