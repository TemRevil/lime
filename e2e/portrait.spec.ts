import { expect, test, type Page } from "@playwright/test";

const icons = (page: Page) => page.locator("[data-portrait-icons] svg[data-doodle]");

/** How many strokes of the icons are fully drawn, out of how many. */
const drawn = (page: Page) =>
  page.locator("[data-portrait-icons] svg[data-doodle] path").evaluateAll((els) => {
    const done = els.filter((el) => {
      const s = getComputedStyle(el);
      return s.visibility === "visible" && (s.strokeDasharray === "none" || s.strokeDashoffset === "0px");
    });
    return els.length > 0 && done.length === els.length;
  });

const leftmost = (page: Page) => icons(page).first().evaluate((el) => el.closest("span")!.parentElement!.getBoundingClientRect().x);

for (const path of ["/", "/ar"]) {
  test(`the icons around the portrait draw themselves after the loader, in view, on ${path}`, async ({ page }) => {
    // The first stroke, frame by frame: it has to be seen unfinished once the loader is gone, or it drew itself unseen.
    await page.addInitScript(() => {
      const w = window as unknown as { sawDrawing: boolean };
      w.sawDrawing = false;
      const look = () => {
        const last = document.querySelector("[data-boot='done'] [data-portrait-icons] svg:last-of-type path:last-of-type");
        if (last && getComputedStyle(last).visibility === "hidden") w.sawDrawing = true;
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await page.goto(path);
    await page.waitForSelector('[data-boot="done"]');
    await expect(icons(page)).toHaveCount(6);
    await expect.poll(() => drawn(page), { timeout: 20_000 }).toBe(true);
    expect(await page.evaluate(() => (window as unknown as { sawDrawing: boolean }).sawDrawing)).toBe(true);
    const width = page.viewportSize()!.width;
    for (const box of await icons(page).evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()))) {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(width);
    }
  });
}

test("the icons go with the pointer", async ({ page }) => {
  await page.goto("/ar");
  await page.waitForSelector('[data-boot="done"]');
  await page.mouse.move(640, 400);
  const before = await leftmost(page);
  await page.mouse.move(1270, 400, { steps: 4 });
  await expect.poll(async () => (await leftmost(page)) - before, { timeout: 15_000 }).toBeGreaterThan(8);
});

test("under reduced motion the icons are simply drawn and hold still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/ar");
  await page.waitForSelector('[data-boot="done"]');
  expect(await drawn(page)).toBe(true);
  const running = () => page.locator("[data-portrait-icons]").evaluate((el) => el.getAnimations({ subtree: true }).length);
  expect(await running()).toBe(0);
  const before = await leftmost(page);
  await page.mouse.move(1270, 400, { steps: 4 });
  await page.waitForTimeout(400);
  expect(await leftmost(page)).toBe(before);
});

test("on a phone the icons fit around the head and the page does not scroll sideways", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  for (const path of ["/", "/ar"]) {
    await page.goto(path);
    await page.waitForSelector('[data-boot="done"]');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    for (const box of await icons(page).evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()))) {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(390);
      expect(box.top).toBeGreaterThanOrEqual(0);
    }
  }
  await ctx.close();
});

const pen = (page: Page) => page.locator("[data-signature] path");
const written = (page: Page) =>
  pen(page).evaluateAll((els) => els.length > 0 && els.every((el) => getComputedStyle(el).strokeDasharray === "none"));

test("the signature writes itself once the loader is gone, one stroke after another, and stays", async ({ page }) => {
  // Frame by frame after the loader: how far each stroke has got (1 is not begun, 0 is done).
  await page.addInitScript(() => {
    const w = window as unknown as { frames: number[][] };
    w.frames = [];
    const look = () => {
      const paths = [...document.querySelectorAll("[data-boot='done'] [data-signature] path")];
      if (paths.length) {
        w.frames.push(
          paths.map((el) => {
            const s = getComputedStyle(el);
            return s.strokeDasharray === "none" ? 0 : parseFloat(s.strokeDashoffset);
          }),
        );
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.goto("/ar");
  await page.waitForSelector('[data-boot="done"]');
  await expect.poll(() => written(page), { timeout: 20_000 }).toBe(true);
  const frames = await page.evaluate(() => (window as unknown as { frames: number[][] }).frames);
  expect(Math.min(...frames[0]), "nothing is written before the loader has gone").toBeGreaterThan(0.9);
  for (const f of frames) for (let i = 1; i < f.length; i++) if (f[i] < 1) expect(f[i - 1], "a stroke began before the last one ended").toBe(0);
});

test("the signature stays on the person, on a desktop and on a phone", async ({ browser }) => {
  for (const options of [
    { viewport: { width: 1280, height: 800 } },
    { viewport: { width: 1024, height: 768 } },
    { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  ]) {
    const ctx = await browser.newContext({ ...options, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto("/ar");
    await page.waitForSelector('[data-boot="done"]');
    // Under reduced motion it is simply there.
    expect(await written(page)).toBe(true);
    const [ink, picture] = await page.evaluate(() => [
      document.querySelector("[data-signature] svg")!.getBoundingClientRect().toJSON(),
      document.querySelector("[data-signature]")!.getBoundingClientRect().toJSON(),
    ]);
    // The sweater, in the picture: below the shoulders it spans 8% to 89% of the width.
    expect(ink.left).toBeGreaterThanOrEqual(Math.max(0, picture.left + picture.width * 0.08));
    expect(ink.right).toBeLessThanOrEqual(Math.min(options.viewport.width, picture.left + picture.width * 0.89));
    expect(ink.top).toBeGreaterThan(picture.top + picture.height * 0.35);
    await ctx.close();
  }
});

test("the job title sits over the name, on the side the page is read from, clear of the portrait", async ({ page }) => {
  for (const [path, side] of [
    ["/", "left"],
    ["/ar", "right"],
  ] as const) {
    await page.goto(path);
    await page.waitForSelector('[data-boot="done"]');
    const role = page.locator("#about [data-role]");
    await expect(role).toHaveText(/\S/);
    // Top and bottom from the lines of text, the sides from the words themselves.
    const box = (selector: string) =>
      page.locator(selector).evaluate((el) => {
        const words = document.createRange();
        words.selectNodeContents(el);
        const [line, text] = [el.getBoundingClientRect(), words.getBoundingClientRect()];
        return { top: line.top, bottom: line.bottom, left: text.left, right: text.right };
      });
    const [r, name] = [await box("#about [data-role]"), await box("#about h1")];
    const picture = (await page.locator("[data-signature]").boundingBox())!;
    expect(r.bottom, "over the name").toBeLessThanOrEqual(name.top);
    expect(Math.abs(r[side] - name[side]), "on the reading side").toBeLessThan(4);
    if (side === "left") expect(r.right).toBeLessThan(picture.x);
    else expect(r.left).toBeGreaterThan(picture.x + picture.width);
  }
});

test("the job title gets its paint and its arrow once the loader is gone, and the arrow points to the portrait", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { unpainted: number };
    w.unpainted = 0;
    const look = () => {
      const strokes = [...document.querySelectorAll("[data-boot='done'] [data-job] path")];
      // Every stroke of the paint and of the arrow, still to come: neither was drawn behind the loader.
      if (strokes.length > 2 && strokes.every((el) => getComputedStyle(el).visibility === "hidden")) w.unpainted++;
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  for (const path of ["/", "/ar"]) {
    await page.goto(path);
    await page.waitForSelector('[data-boot="done"]');
    const strokes = page.locator("#about [data-job] path");
    await expect
      .poll(() => strokes.evaluateAll((els) => els.length > 2 && els.every((el) => getComputedStyle(el).strokeDasharray === "none")), { timeout: 20_000 })
      .toBe(true);
    expect(await page.evaluate(() => (window as unknown as { unpainted: number }).unpainted)).toBeGreaterThan(0);
    // It leaves from the words and its tip lands on the person's sleeve, whichever side they are on.
    const { tip, tail, words, person } = await page.evaluate(() => {
      const section = document.querySelector("#about")!;
      const shaft = section.querySelector<SVGPathElement>("[data-title-arrow] path")!;
      const on = (at: number) => {
        const p = shaft.getPointAtLength(shaft.getTotalLength() * at).matrixTransform(shaft.getScreenCTM()!);
        return { x: p.x, y: p.y };
      };
      const rect = (q: string) => section.querySelector(q)!.getBoundingClientRect().toJSON() as DOMRect;
      return { tip: on(1), tail: on(0), words: rect("[data-role]"), person: rect("[data-signature]") };
    });
    const sleeve = path === "/" ? person.left + person.width * 0.07 : person.right - person.width * 0.07;
    expect(Math.abs(tip.x - sleeve), "the tip reaches the sleeve").toBeLessThan(30);
    expect((tip.y - person.top) / person.height, "at the height of the arm").toBeCloseTo(0.53, 1);
    expect(Math.abs(tail.x - (path === "/" ? words.right : words.left)), "it starts at the words").toBeLessThan(40);
  }
});

test("on a phone the arrow goes up to the person, clear of the signature, and never costs the title its one line", async ({ browser }) => {
  for (const width of [390, 320]) {
    const ctx = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 568 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto("/ar");
    await page.waitForSelector('[data-boot="done"]');
    const lines = await page.locator("#about [data-role]").evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)));
    expect(lines).toBe(1);
    const ink = (await page.locator("[data-signature] svg").boundingBox())!;
    const title = (await page.locator("#about [data-role]").boundingBox())!;
    expect(title.y).toBeGreaterThan(ink.y + ink.height - 4);
    const arrow = page.locator("[data-title-arrow] g");
    if (width === 390) {
      const box = (await arrow.boundingBox())!;
      expect(box.y).toBeLessThan(title.y);
      expect(box.y).toBeGreaterThan(ink.y + ink.height);
      expect(box.x).toBeGreaterThanOrEqual(0);
    }
    await ctx.close();
  }
});

test("a palm hangs from the empty corner over the name, clear of the words and the portrait, and only one palm moves at a time", async ({ page }) => {
  for (const path of ["/", "/ar"]) {
    await page.goto(path);
    await page.waitForSelector('[data-boot="done"]');
    const palm = page.locator('#about canvas[data-palm="live"]');
    await expect(palm).toHaveCount(1, { timeout: 15_000 });
    const [p, title, picture] = await Promise.all(
      [palm, page.locator("#about [data-role]"), page.locator("[data-signature]")].map(async (l) => (await l.boundingBox())!),
    );
    expect(p.y).toBeLessThanOrEqual(1);
    expect(p.y + p.height, "above the job title").toBeLessThan(title.y);
    if (path === "/") {
      expect(Math.abs(p.x)).toBeLessThanOrEqual(1);
      expect(p.x + p.width).toBeLessThan(picture.x);
    } else {
      expect(Math.abs(p.x + p.width - page.viewportSize()!.width)).toBeLessThanOrEqual(1);
      expect(p.x).toBeGreaterThan(picture.x + picture.width);
    }
  }
  // Two different palms, not the same one twice.
  const pictures = await page.locator("#about img[data-still-palm], #stack img[data-still-palm], #stack img[src*='palm']").evaluateAll((els) => els.map((el) => el.getAttribute("src")));
  expect(new Set(pictures)).toEqual(new Set(["/hero/fan-palm.webp", "/stack/palm-shadow.webp"]));
  // Which palms are drawing: the picture of each, a moment apart.
  const moving = () =>
    page.evaluate(async () => {
      const shot = (id: string) => (document.querySelector(`#${id} canvas[data-palm]`) as HTMLCanvasElement).toDataURL();
      const before = [shot("about"), shot("stack")];
      await new Promise((r) => setTimeout(r, 900));
      return [shot("about") !== before[0], shot("stack") !== before[1]];
    });
  await expect.poll(moving, { timeout: 15_000 }).toEqual([true, false]);
  await page.keyboard.press("ArrowDown");
  await expect.poll(moving, { timeout: 15_000 }).toEqual([false, true]);
});

test("the pencil shiver rests while the hero is not shown, and carries on when it is back", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector('[data-boot="done"]');
  const paused = () => page.locator("#about svg:has(animate)").evaluateAll((els) => els.map((el) => (el as SVGSVGElement).animationsPaused()));
  await expect.poll(paused).toEqual([false, false]);
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#stack")).toHaveAttribute("data-active", "true");
  await expect.poll(paused).toEqual([true, true]);
  await page.waitForTimeout(2600);
  await page.keyboard.press("ArrowUp");
  await expect(page.locator("#about")).toHaveAttribute("data-active", "true");
  await expect.poll(paused).toEqual([false, false]);
});
