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
  test.slow(); // two page loads and three full screenshots, one of the stack with its palm drawing in software GL
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const ref = await ctx.newPage();
  await open(ref, "#stack");
  // The stack's logos drift and its palm sways forever; both pictures are taken with the drift at rest and the palm
  // masked, so only the water can differ.
  const toStable = await ref.screenshot({ animations: "disabled", mask: [ref.locator("#stack [data-palm], #stack [data-still-palm]")] });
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
  const after = await page.screenshot({ animations: "disabled", mask: [page.locator("#stack [data-palm], #stack [data-still-palm]")] });
  expect(diff(after, toStable)).toBeLessThan(0.002);
  await ctx.close();
});

/**
 * Share of pixels in the given boxes that differ noticeably between two same-sized pictures, where a pixel matching one
 * a pixel away counts as the same: the snapshot and the screen antialias edges differently, but anything that moved by
 * more than that still counts.
 */
function diffIn(a: Buffer, b: Buffer, boxes: { x: number; y: number; width: number; height: number }[]): number {
  const A = PNG.sync.read(a);
  const B = PNG.sync.read(b);
  const at = (x: number, y: number, dx: number, dy: number) => {
    const i = (y * A.width + x) * 4;
    const j = ((y + dy) * A.width + x + dx) * 4;
    return Math.abs(A.data[i] - B.data[j]) + Math.abs(A.data[i + 1] - B.data[j + 1]) + Math.abs(A.data[i + 2] - B.data[j + 2]);
  };
  let n = 0;
  let all = 0;
  for (const box of boxes) {
    for (let y = Math.max(1, Math.floor(box.y)); y < Math.min(A.height - 1, box.y + box.height); y++) {
      for (let x = Math.max(1, Math.floor(box.x)); x < Math.min(A.width - 1, box.x + box.width); x++) {
        let d = Infinity;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) d = Math.min(d, at(x, y, dx, dy));
        if (d > 48) n++;
        all++;
      }
    }
  }
  return n / all;
}

test("the water leaves the stack and comes back to it as it is: its logos and palm never jump", async ({ browser }) => {
  test.slow();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  // The pictures each wave is given to bend (from, then to), copied as the water uploads them.
  await page.addInitScript(() => {
    const w = window as unknown as { __uploads?: string[] };
    const upload = WebGL2RenderingContext.prototype.texImage2D as (...args: unknown[]) => void;
    WebGL2RenderingContext.prototype.texImage2D = function (this: WebGL2RenderingContext, ...args: unknown[]) {
      const source = args[args.length - 1];
      if (w.__uploads && (this.canvas as HTMLCanvasElement).hasAttribute?.("data-water") && source instanceof HTMLCanvasElement) {
        w.__uploads.push(source.toDataURL("image/png"));
      }
      return upload.apply(this, args);
    } as typeof WebGL2RenderingContext.prototype.texImage2D;
  });
  const uploads = () => page.evaluate(() => (window as unknown as { __uploads?: string[] }).__uploads ?? []);
  const png = (url: string) => Buffer.from(url.split(",")[1], "base64");
  const boxes = (selector: string) =>
    page.locator(selector).evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x - 8, y: r.y - 8, width: r.width + 16, height: r.height + 16 };
      }),
    );

  await open(page, "#stack");
  // Let the palm sway on, and set every logo far along its drift and hold it there, so the stack now looks nothing like
  // it did when the water's picture of it was first taken.
  await page.waitForTimeout(3000);
  await page.evaluate(() => {
    for (const a of document.getAnimations()) {
      const target = (a.effect as KeyframeEffect | null)?.target as Element | null;
      if (!target?.closest("#stack li")) continue;
      const { duration, delay, progress } = (a.effect as KeyframeEffect).getComputedTiming() as { duration: number; delay: number; progress: number };
      a.pause();
      // Two legs in, the drift is at its start; three legs in, at its far end: whichever is further from where it is.
      a.currentTime = (progress < 0.5 ? 3 : 2) * duration + delay;
    }
    // Hold the palm too, as the deck does for a wave, so the screenshot and the wave's picture are of the same moment.
    document.querySelector("[data-boot]")!.toggleAttribute("data-waving", true);
    (window as unknown as { __uploads?: string[] }).__uploads = [];
  });
  await page.waitForTimeout(300);
  const leaving = await page.screenshot();
  const logos = await boxes("#stack li[data-reveal]");
  const palm = await boxes('#stack [data-palm="live"]');
  expect(palm, "the palm is drawn live").toHaveLength(1);
  await page.keyboard.press("ArrowDown");
  await expect(page.locator('nav a[aria-current="true"]')).toHaveAttribute("href", "#projects");
  await expect(page.locator("canvas[data-water]")).toBeHidden({ timeout: 20_000 });
  const out = await uploads();
  expect(out.length, "the wave was given its two pictures").toBe(2);
  expect(diffIn(png(out[0]), leaving, logos), "the wave starts from the logos where they are").toBeLessThan(0.04);
  expect(diffIn(png(out[0]), leaving, palm), "the wave starts from the palm as it is").toBeLessThan(0.04);

  // Back again: the wave ends on the stack as it was left, which is where the live stack carries on from.
  await page.waitForTimeout(1500);
  await page.evaluate(() => ((window as unknown as { __uploads?: string[] }).__uploads = []));
  await page.keyboard.press("ArrowUp");
  await expect(page.locator('nav a[aria-current="true"]')).toHaveAttribute("href", "#stack");
  await expect(page.locator("canvas[data-water]")).toBeHidden({ timeout: 20_000 });
  const arrived = await page.screenshot();
  const back = await uploads();
  expect(back.length, "the wave was given its two pictures").toBe(2);
  expect(diffIn(png(back[1]), arrived, logos), "the wave ends on the logos where they are").toBeLessThan(0.04);
  await page.close();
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
