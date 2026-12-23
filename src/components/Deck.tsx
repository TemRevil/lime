"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { blurIn, blurOut, revealTargets } from "@/lib/blur";
import { pageIsQuiet } from "@/lib/quiet";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { detectWater } from "@/water/capabilities";
import { edgeOrigin } from "@/water/origin";
import { createWater, type Water } from "@/water/sim";
import { withLiveLayers } from "@/water/liveLayers";
import { createSnapshotCache, viewportSize, type SnapshotCache } from "@/water/snapshot";
import type { Content } from "@/lib/content";
import { UI, type Locale } from "@/lib/i18n";
import type { ProjectSummary } from "@/lib/projects/portfolio";
import { useSectionNavigator } from "@/hooks/useSectionNavigator";
import { SectionDwell } from "./analytics/SectionDwell";
import { Dock } from "./Dock";
import { Loader } from "./loader/Loader";
import { loaderCanvas } from "./loader/snapshot";
import { GithubGraph } from "./sections/GithubGraph";
import { Projects } from "./sections/Projects";
import { Stack } from "./sections/Stack";
import styles from "./deck.module.css";

const WATER_MS = 1500;
/** The loader shows at least this long, so the word is always fully written. */
const MIN_LOADER_MS = 1800;
/** Whatever is still not ready after this long, the site opens anyway. */
const MAX_LOADER_MS = 10000;
/** The drop on the word, from the middle of the screen. */
const DROP_MS = 1700;
const LOADER_FADE_MS = 450;

type Boot = "loading" | "dropping" | "done";


type SlideDef = {
  id: string;
  nav: string;
  title: string[];
  body: ReactNode;
};

/** The sections never change; the navigator can start before the slides that render them. */
const SLIDE_IDS = ["about", "stack", "projects", "github"] as const;
const PROJECTS_INDEX = SLIDE_IDS.indexOf("projects");

export function Deck({
  content,
  projects,
  portraitSrc,
  locale = "en",
}: {
  content: Content;
  /** The Projects slide's cards: published dashboard projects on `/`, static Arabic copy on `/ar`. */
  projects: ProjectSummary[];
  portraitSrc: string | null;
  /** Which language's chrome (nav, titles, loader) to speak; the content itself arrives already localized. */
  locale?: Locale;
}) {
  const { about } = content;
  const t = UI[locale];

  // Until the site has loaded, the loader covers it and nothing can be scrolled or focused.
  const [boot, setBoot] = useState<Boot>("loading");
  const nav = useSectionNavigator(SLIDE_IDS, boot !== "done");
  const { index, direction, from, transitionId, stepped, transitioning, endTransition, goTo, setActive, setInterruptible } = nav;

  const slides = useMemo<SlideDef[]>(
    () => [
      {
        id: "about",
        nav: t.nav.about,
        title: about.name.split(/\s+/),
        body: null,
      },
      {
        id: "stack",
        nav: t.nav.stack,
        title: [t.nav.stack],
        body: <Stack groups={content.stack} />,
      },
      {
        id: "projects",
        nav: t.nav.projects,
        title: [t.nav.projects],
        body: <Projects projects={projects} contained={stepped} locale={locale} />,
      },
      {
        id: "github",
        nav: t.nav.github,
        title: [t.nav.github],
        body: <GithubGraph locale={locale} />,
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `t` is `UI[locale]`, a stable module object.
    [about, content, projects, stepped, locale],
  );

  const [leaving, setLeaving] = useState(false);
  // Where the boot has got to, readable from the effect that drives it (its own state changes re-run it).
  const bootPhase = useRef<Boot>("loading");
  const deckEl = useRef<HTMLDivElement>(null);

  // The slide on screen. During a transition it stays on the outgoing slide until that slide has blurred out.
  const [swappedId, setSwappedId] = useState(-1);
  const shown = transitioning && swappedId !== transitionId ? from : index;
  const slideEls = useRef<(HTMLElement | null)[]>([]);

  // Stepped mode: snapshots of every section, taken while the browser is idle, are what the water bends.
  const waterCanvas = useRef<HTMLCanvasElement>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const water = useRef<Water | null>(null);
  const snapshots = useRef<SnapshotCache | null>(null);
  const [waterOk] = useState(() => typeof window !== "undefined" && detectWater());
  // True while the water is drawing: nothing heavy (the snapshot warm-up) may take the main thread then, or the wave freezes.
  const waterBusy = useRef(false);
  // The step the water is drawing right now, and the newest transition's id: a step cut short steers that same wave back
  // (or on again) instead of starting another.
  const running = useRef<{ from: number; to: number } | null>(null);
  const latestId = useRef(0);
  const activeIndex = useRef(index);
  useEffect(() => {
    activeIndex.current = index;
  }, [index]);

  // While the water draws a still picture of the page, the live parts behind it (the stack's drift) hold still too.
  const holdStill = (on: boolean) => deckEl.current?.toggleAttribute("data-waving", on);

  // The waves enter from the frame edge nearest the cursor, so remember where it is.
  useEffect(() => {
    if (!stepped) return;
    const track = (e: MouseEvent) => {
      pointer.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener("pointermove", track, { passive: true });
    window.addEventListener("wheel", track, { passive: true });
    return () => {
      window.removeEventListener("pointermove", track);
      window.removeEventListener("wheel", track);
    };
  }, [stepped]);

  useEffect(() => {
    if (!stepped || !waterOk) return;
    const cache = createSnapshotCache((i) => slideEls.current[i]);
    snapshots.current = cache;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const warm = () => {
      clearTimeout(timer);
      // Snapshots wait for a quiet page: the site opened, no water drawing, no entrance animation running (a snapshot would
      // capture it mid-blur). The sections nearest the one on screen go first.
      timer = setTimeout(async () => {
        const size = viewportSize();
        const order = slideEls.current.map((_, i) => i).sort((a, b) => Math.abs(a - activeIndex.current) - Math.abs(b - activeIndex.current));
        for (const i of order) {
          while (alive && (bootPhase.current !== "done" || waterBusy.current || !pageIsQuiet(document.getAnimations()))) {
            await new Promise((r) => setTimeout(r, 200));
          }
          if (!alive) return;
          await cache.ensure(i, size).catch(() => undefined);
          await new Promise((r) => setTimeout(r, 60));
        }
      }, 300);
    };
    warm();

    const onResize = () => {
      cache.invalidate();
      warm();
    };
    window.addEventListener("resize", onResize);

    // A section whose content changes (the graph arriving, say) needs a fresh snapshot.
    const observer = new MutationObserver((records) => {
      for (const r of records) {
        const i = slideEls.current.findIndex((el) => el?.contains(r.target));
        if (i >= 0) cache.invalidate(i);
      }
      warm();
    });
    slideEls.current.forEach(
      (el) => el && observer.observe(el, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["class", "data-level"] }),
    );

    return () => {
      alive = false;
      clearTimeout(timer);
      window.removeEventListener("resize", onResize);
      observer.disconnect();
      snapshots.current = null;
      water.current?.dispose();
      water.current = null;
    };
  }, [stepped, waterOk]);

  // The page is locked while the loader is up.
  useEffect(() => {
    const deck = deckEl.current;
    if (!deck) return;
    deck.inert = boot !== "done";
    document.documentElement.style.overflow = boot !== "done" ? "hidden" : "";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [boot]);

  // The loader waits for fonts, the portrait and (on desktop) the picture the water needs, then a drop falls on the word
  // and the site appears through the water. Where the water cannot run, the loader fades and the components blur in.
  useEffect(() => {
    if (boot !== "loading") return;
    let live = true;
    const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
    const nextFrame = () => new Promise((r) => requestAnimationFrame(r));
    const size = viewportSize();

    async function dropOnTheWord(): Promise<boolean> {
      const canvas = waterCanvas.current;
      const cache = snapshots.current;
      if (!canvas || !cache) return false;
      for (let attempt = 0; attempt < 3 && !cache.get(index, size); attempt++) await cache.ensure(index, size).catch(() => undefined);
      const cached = cache.get(index, size);
      const section = slideEls.current[index];
      if (!cached || !section) return false;
      try {
        water.current ??= createWater(canvas);
        const outgoing = loaderCanvas(size, locale === "ar" ? t.loaderWord : undefined);
        holdStill(true);
        const incoming = withLiveLayers(cached, section, size);
        canvas.hidden = false;
        waterBusy.current = true;
        const run = water.current.run(outgoing, incoming, { x: 0.5, y: 0.5, axis: "h" }, DROP_MS, { half: 0, bounce: false });
        // The canvas draws under the loader until its first frames are up, then the loader steps aside.
        await nextFrame();
        await nextFrame();
        if (!live) return true;
        bootPhase.current = "dropping";
        setBoot("dropping");
        await run;
        bootPhase.current = "done";
        setBoot("done");
        await nextFrame();
        await nextFrame();
        return true;
      } catch {
        return false;
      } finally {
        waterBusy.current = false;
        canvas.hidden = true;
        holdStill(false);
      }
    }

    async function fadeOut() {
      setLeaving(true);
      const el = slideEls.current[index];
      if (el && !reducedMotion()) revealTargets(el).forEach((t, i) => blurIn(t, { delay: 120 + i * 90 }));
      await wait(reducedMotion() ? 0 : LOADER_FADE_MS);
      if (live) {
        bootPhase.current = "done";
        setBoot("done");
      }
    }

    async function open(waitForEverything: boolean) {
      if (waitForEverything) {
        const portrait = portraitSrc
          ? new Promise<void>((r) => {
              const img = new Image();
              img.onload = img.onerror = () => r();
              img.src = portraitSrc;
            })
          : Promise.resolve();
        await Promise.all([document.fonts.ready, portrait]);
        if (!live) return;
        const water = stepped && waterOk && !reducedMotion();
        // performance.now() counts from the start of the page load, which is when the word began writing.
        const left = MIN_LOADER_MS - performance.now();
        if (left > 0) await wait(left);
        if (!live) return;
        if (water && (await dropOnTheWord())) return;
      }
      if (live) await fadeOut();
    }

    // Never trap the visitor behind the loader.
    const safety = setTimeout(() => void open(false), MAX_LOADER_MS);
    void open(true).finally(() => clearTimeout(safety));
    return () => {
      // Only a run that has not opened the site yet is abandoned; one already dropping must finish.
      if (bootPhase.current === "loading") live = false;
      clearTimeout(safety);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boot, stepped, waterOk, index]);

  // Stepped mode: between sections, water when it can run, a blur crossfade when it cannot.
  useEffect(() => {
    if (!stepped || !transitioning) return;
    latestId.current = transitionId;
    const wave = running.current;
    if (wave && water.current) {
      // The step was cut short while its water is drawing: pull that wave back the way it came (or send it on again)
      // from wherever it has got to. The run that started it finishes the job.
      if (index === wave.from && water.current.setDirection(-1)) return;
      if (index === wave.to && water.current.setDirection(1)) return;
    }
    let live = true;
    const settle = (anims: Animation[]) => Promise.all(anims.map((a) => a.finished.catch(() => undefined)));
    const nextFrame = () => new Promise((r) => requestAnimationFrame(r));

    async function crossfade() {
      const out = slideEls.current[shown];
      const outAnims = out ? revealTargets(out).map((t, i) => blurOut(t, { delay: i * 35 })) : [];
      await settle(outAnims);
      if (!live) return;
      outAnims.forEach((a) => a.cancel());
      // Swap and start the entrance in the same frame: a frame with the new section fully shown, before its blur-in
      // begins, would flash the components and then hide them again.
      flushSync(() => setSwappedId(transitionId));
      const incoming = slideEls.current[index];
      const inAnims = incoming ? revealTargets(incoming).map((t, i) => blurIn(t, { delay: i * 90 })) : [];
      await settle(inAnims);
    }

    async function ripple(): Promise<boolean> {
      const canvas = waterCanvas.current;
      const cache = snapshots.current;
      const size = viewportSize();
      if (!canvas || !cache) return false;
      // A section the warm-up has not reached yet is taken now (at most a moment), rather than falling back to the blur.
      for (const i of [from, index]) if (!cache.get(i, size)) await cache.ensure(i, size).catch(() => undefined);
      const cachedFrom = cache.get(from, size);
      const cachedTo = cache.get(index, size);
      const fromEl = slideEls.current[from];
      const toEl = slideEls.current[index];
      if (!live || !cachedFrom || !cachedTo || !fromEl || !toEl) return false;
      try {
        water.current ??= createWater(canvas);
        // What moves on its own holds still while the water draws, and the water shows it where it is now: the wave
        // starts from the section as it was left and ends on the one that opens, exactly as each carries on.
        holdStill(true);
        const a = withLiveLayers(cachedFrom, fromEl, size);
        const b = withLiveLayers(cachedTo, toEl, size);
        canvas.hidden = false;
        waterBusy.current = true;
        running.current = { from, to: index };
        setInterruptible(true);
        const origin = edgeOrigin(direction, pointer.current, size.w);
        await water.current.run(a, b, origin, WATER_MS);
        if (!live) return true;
        setInterruptible(false);
        // The canvas now shows exactly one section: the incoming one, or the outgoing one if the wave was pulled all the
        // way back. Swap in the live page underneath (the newest transition decides which), then drop the canvas.
        setSwappedId(latestId.current);
        await nextFrame();
        await nextFrame();
        return true;
      } catch {
        return false;
      } finally {
        running.current = null;
        waterBusy.current = false;
        canvas.hidden = true;
        holdStill(false);
      }
    }

    (async () => {
      try {
        if (reducedMotion()) {
          setSwappedId(transitionId);
        } else if (!(await ripple()) && live) {
          await crossfade();
        }
      } finally {
        if (live) endTransition();
      }
    })();

    return () => {
      // A step cut short while the water draws keeps this run alive: it carries the steered wave to its end.
      if (!running.current) live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepped, transitioning, index]);

  // Touch mode: normal scrolling. The section nearest the middle is the active one. (The components' entrance is CSS,
  // tied to the scroll position: see deck.module.css.)
  useEffect(() => {
    if (stepped) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(slideEls.current.indexOf(e.target as HTMLElement));
      },
      { rootMargin: "-35% 0px -35% 0px" },
    );
    slideEls.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [stepped, setActive]);

  // Every visit to Projects starts at the first card, including when coming back from the next section, so the
  // cards always have to be scrolled through before the section lets go - wherever the pointer is.
  useEffect(() => {
    if (!stepped || index !== PROJECTS_INDEX) return;
    const stack = slideEls.current[PROJECTS_INDEX]?.querySelector<HTMLElement>("[data-scroll-stack]");
    if (stack) stack.scrollTop = 0;
  }, [stepped, index]);

  useScrollReveal(deckEl, !stepped && boot === "done");

  return (
    <div ref={deckEl} className={styles.deck} data-boot={boot} data-locale={locale}>
      {/* Which section is on screen, for the dashboard's audience numbers; nothing while the loader runs. */}
      <SectionDwell section={boot === "done" ? (slides[shown]?.id ?? null) : null} />
      <Dock
        label={t.dockLabel}
        locale={locale}
        items={slides.map((s) => ({ id: s.id, label: s.nav }))}
        current={index}
        onGo={(i, e) => {
          if (!stepped) return;
          e.preventDefault();
          goTo(i);
        }}
      />

      {slides.map((s, i) => (
        <section
          key={s.id}
          id={s.id}
          ref={(el) => {
            slideEls.current[i] = el;
          }}
          className={s.id === "about" ? `${styles.slide} ${styles.slideHero}` : styles.slide}
          data-active={i === shown}
          inert={stepped && i !== shown}
          aria-label={s.nav}
        >
          {s.id === "about" ? (
            <div className={styles.portrait}>
              {portraitSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={portraitSrc} alt={t.portraitAlt(about.name)} width={817} height={1379} />
              ) : (
                <div className={styles.portraitStub} role="img" aria-label={t.portraitPlaceholder}>
                  <span>{t.portraitPlaceholder}</span>
                </div>
              )}
            </div>
          ) : null}
          <div
            className={
              s.id === "projects"
                ? `${styles.content} ${styles.projectContent}`
                : s.id === "stack"
                  ? `${styles.content} ${styles.stackContent}`
                  : styles.content
            }
          >
            {s.body}
          </div>
          <div className={s.id === "about" ? styles.copy : `${styles.copy} ${styles.copyTop}`}>
            <h1
              data-reveal
              className={styles.title}
              style={locale === "ar" && arTitleScale(s.title) < 1 ? { fontSize: `calc(var(--title) * ${arTitleScale(s.title)})` } : undefined}
            >
              {s.title.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </h1>
          </div>
        </section>
      ))}

      {boot === "loading" ? <Loader leaving={leaving} locale={locale} /> : null}

      {stepped && waterOk ? <canvas ref={waterCanvas} data-water hidden className={styles.water} aria-hidden="true" /> : null}
    </div>
  );
}

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * How much a long Arabic title shrinks to fit the line. Connected Arabic glyphs run wider per letter than
 * Latin, so at the English title size the longest words (`المساهمات`, `المشاريع`) ran past both edges on a
 * phone and were clipped. Short lines (the hero name) keep the full size.
 */
function arTitleScale(lines: string[]): number {
  const longest = Math.max(0, ...lines.map((line) => [...line].length));
  if (longest >= 9) return 0.62;
  if (longest === 8) return 0.72;
  if (longest === 7) return 0.82;
  return 1;
}
