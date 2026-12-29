"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { blurIn, blurOut, fadeIn, fadeOut, revealTargets, stagger } from "@/lib/blur";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import type { Content } from "@/lib/content";
import { UI, type Locale } from "@/lib/i18n";
import type { ProjectSummary } from "@/lib/projects/portfolio";
import { useSectionNavigator } from "@/hooks/useSectionNavigator";
import { SectionDwell } from "./analytics/SectionDwell";
import { Dock } from "./Dock";
import { Loader } from "./loader/Loader";
import { Developer } from "./sections/Developer";
import { JobTitle } from "./sections/JobTitle";
import { Palm } from "./sections/Palm";
import { PortraitIcons } from "./sections/PortraitIcons";
import { Projects } from "./sections/Projects";
import { Signature } from "./sections/Signature";
import { Stack } from "./sections/Stack";
import styles from "./deck.module.css";

/** How long the finished word stays before the loader leaves. The Arabic word is not written but fades in at once, so it stays longer. */
const WORD_HOLD_MS: Record<Locale, number> = { en: 260, ar: 1200 };
/** Whatever is still not ready after this long, the site opens anyway. */
const MAX_LOADER_MS = 10000;
const LOADER_FADE_MS = 450;

type Boot = "loading" | "done";

type SlideDef = {
  id: string;
  nav: string;
  title: string[];
  body: ReactNode;
};

/** The sections never change; the navigator can start before the slides that render them. */
const SLIDE_IDS = ["about", "stack", "projects", "developer"] as const;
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
  const { index, from, transitionId, stepped, transitioning, endTransition, goTo, setActive } = nav;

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
        id: "developer",
        nav: t.nav.developer,
        title: [t.nav.developer],
        body: <Developer locale={locale} contained={stepped} />,
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `t` is `UI[locale]`, a stable module object.
    [about, content, projects, stepped, locale],
  );

  const [leaving, setLeaving] = useState(false);
  const deckEl = useRef<HTMLDivElement>(null);

  // The slide on screen. During a transition it stays on the outgoing slide until that slide has blurred out.
  const [swappedId, setSwappedId] = useState(-1);
  const shown = transitioning && swappedId !== transitionId ? from : index;
  const slideEls = useRef<(HTMLElement | null)[]>([]);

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

  // The loader waits for fonts and the portrait, then fades while the components blur in.
  useEffect(() => {
    if (boot !== "loading") return;
    let live = true;
    const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

    async function reveal() {
      setLeaving(true);
      const el = slideEls.current[index];
      if (el && !reducedMotion()) enter(el, 120);
      await wait(reducedMotion() ? 0 : LOADER_FADE_MS);
      if (live) setBoot("done");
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
        await Promise.all([document.fonts.ready, portrait, wordWritten()]);
        await wait(WORD_HOLD_MS[locale]);
      }
      if (live) await reveal();
    }

    // Never trap the visitor behind the loader.
    const safety = setTimeout(() => void open(false), MAX_LOADER_MS);
    void open(true).finally(() => clearTimeout(safety));
    return () => {
      live = false;
      clearTimeout(safety);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boot, index]);

  // Stepped mode: between sections, the one on screen blurs away and the next one blurs in.
  useEffect(() => {
    if (!stepped || !transitioning) return;
    let live = true;
    const settle = (anims: Animation[]) => Promise.all(anims.map((a) => a.finished.catch(() => undefined)));

    async function crossfade() {
      const out = slideEls.current[from];
      const outAnims = out ? leave(out) : [];
      await settle(outAnims);
      outAnims.forEach((a) => a.cancel());
      if (!live) return;
      // Swap and start the entrance in the same frame: a frame with the new section fully shown, before its blur-in
      // begins, would flash the components and then hide them again.
      flushSync(() => setSwappedId(transitionId));
      const incoming = slideEls.current[index];
      if (incoming) await settle(enter(incoming));
    }

    (async () => {
      try {
        if (reducedMotion()) setSwappedId(transitionId);
        else await crossfade();
      } finally {
        if (live) endTransition();
      }
    })();

    return () => {
      live = false;
    };
  }, [stepped, transitioning, transitionId, from, index, endTransition]);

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
      {/* Which section is on screen, for the audience numbers; nothing while the loader runs. */}
      <SectionDwell section={boot === "done" ? (slides[shown]?.id ?? null) : null} />
      <Dock
        label={t.dockLabel}
        locale={locale}
        items={slides.map((s) => ({ id: s.id, label: s.nav }))}
        current={index}
        onGo={(i, e) => {
          e.preventDefault();
          if (!stepped) {
            // Touch layout: the sections stack and scroll natively. Scroll to the section ourselves
            // instead of following the dock link's `#id`, so no section hash reaches the URL.
            const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            slideEls.current[i]?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
            return;
          }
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
          data-leaving={(transitioning && i === from && i === shown) || undefined}
          inert={stepped && i !== shown}
          aria-label={s.nav}
        >
          {s.id === "about" ? <Palm src="/hero/fan-palm.webp" className={`${styles.palm} ${styles.heroPalm}`} liveClassName={styles.palmLive} /> : null}
          {s.id === "about" ? (
            <div className={styles.portrait}>
              {portraitSrc ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={portraitSrc} alt={t.portraitAlt(about.name)} width={817} height={1379} />
                  <Signature write={leaving} />
                  <PortraitIcons draw={leaving} />
                </>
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
                  : s.id === "developer"
                    ? `${styles.content} ${styles.wideContent}`
                  : styles.content
            }
          >
            {s.body}
          </div>
          <div className={s.id === "about" ? styles.copy : `${styles.copy} ${styles.copyTop}`}>
            {s.id === "about" && about.role ? <JobTitle title={about.role} draw={leaving} /> : null}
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
    </div>
  );
}

/** Resolves once the loader's word has been written: its own animations are over (none run under reduced motion). */
async function wordWritten() {
  const writing = document.querySelector("[data-loader]")?.getAnimations({ subtree: true }) ?? [];
  await Promise.all(writing.map((a) => a.finished.catch(() => undefined)));
}

/** A section comes in: it fades while its components blur in one after another, the title first. */
function enter(section: HTMLElement, delay = 0): Animation[] {
  const targets = titleFirst(section);
  const delays = stagger(targets.length, 90, 360);
  return [fadeIn(section), ...targets.map((t, i) => blurIn(t, { delay: delay + delays[i] }))];
}

/** A section goes out the same way, quicker. */
function leave(section: HTMLElement): Animation[] {
  const targets = titleFirst(section);
  const delays = stagger(targets.length, 35, 100);
  return [fadeOut(section, 500), ...targets.map((t, i) => blurOut(t, { delay: delays[i], duration: 400 }))];
}

function titleFirst(section: HTMLElement): HTMLElement[] {
  const targets = revealTargets(section);
  return [...targets.filter((t) => t.tagName === "H1"), ...targets.filter((t) => t.tagName !== "H1")];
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
