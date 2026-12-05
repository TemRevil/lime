"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { blurIn, blurOut, revealTargets } from "@/lib/blur";
import { detectWater } from "@/water/capabilities";
import { nearestEdgeOrigin, type Origin } from "@/water/origin";
import { createWater, type Water } from "@/water/sim";
import { createSnapshotCache, viewportSize, type SnapshotCache } from "@/water/snapshot";
import type { Content } from "@/lib/content";
import { useSectionNavigator } from "@/hooks/useSectionNavigator";
import { GithubGraph } from "./sections/GithubGraph";
import { Projects } from "./sections/Projects";
import { Stack } from "./sections/Stack";
import { Testimonials } from "./sections/Testimonials";
import styles from "./deck.module.css";

const WATER_MS = 1500;
/** Used only when the pointer has not been seen yet (keyboard before any mouse move): down enters bottom-left, up top-centre. */
const FALLBACK_DOWN: Origin = { x: 0.14, y: 1, axis: "h" };
const FALLBACK_UP: Origin = { x: 0.5, y: 0, axis: "h" };

type SlideDef = {
  id: string;
  nav: string;
  title: string[];
  intro: string;
  sample: boolean;
  body: ReactNode;
};

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("")
    .slice(0, 2);
}

export function Deck({ content, portraitSrc }: { content: Content; portraitSrc: string | null }) {
  const { about } = content;

  const slides = useMemo<SlideDef[]>(
    () => [
      {
        id: "about",
        nav: "About",
        title: about.name.split(/\s+/),
        intro: about.intro,
        sample: about.sample,
        body: (
          <div data-reveal className={styles.about}>
            <p className={styles.label}>{about.role}</p>
            <p>{about.bio}</p>
          </div>
        ),
      },
      {
        id: "stack",
        nav: "Stack",
        title: ["Stack"],
        intro: "The tools I build with.",
        sample: content.stack.some((g) => g.sample),
        body: <Stack groups={content.stack} />,
      },
      {
        id: "projects",
        nav: "Projects",
        title: ["Projects"],
        intro: "Selected work.",
        sample: content.projects.some((p) => p.sample),
        body: <Projects projects={content.projects} />,
      },
      {
        id: "testimonials",
        nav: "Clients",
        title: ["Clients"],
        intro: "What clients say.",
        sample: content.testimonials.some((t) => t.sample),
        body: <Testimonials items={content.testimonials} />,
      },
      {
        id: "github",
        nav: "Commits",
        title: ["Commits"],
        intro: "Activity over the last year.",
        sample: false,
        body: <GithubGraph />,
      },
    ],
    [about, content],
  );

  const ids = useMemo(() => slides.map((s) => s.id), [slides]);
  const nav = useSectionNavigator(ids);
  const { index, direction, from, transitionId, stepped, transitioning, endTransition, goTo, setActive } = nav;

  // The slide on screen. During a transition it stays on the outgoing slide until that slide has blurred out.
  const [swappedId, setSwappedId] = useState(-1);
  const shown = transitioning && swappedId !== transitionId ? from : index;
  const slideEls = useRef<(HTMLElement | null)[]>([]);
  const hasEntered = useRef(false);

  // First entrance: the opening section's components blur in once.
  useEffect(() => {
    if (hasEntered.current) return;
    hasEntered.current = true;
    const el = slideEls.current[index];
    if (el && !reducedMotion()) revealTargets(el).forEach((t, i) => blurIn(t, { delay: 120 + i * 90 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Stepped mode: snapshots of every section, taken while the browser is idle, are what the water bends.
  const waterCanvas = useRef<HTMLCanvasElement>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const water = useRef<Water | null>(null);
  const snapshots = useRef<SnapshotCache | null>(null);
  const [waterOk] = useState(() => typeof window !== "undefined" && detectWater());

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
      // Wait for entrance animations to finish (a snapshot would capture them mid-blur), then take the sections one by one.
      timer = setTimeout(async () => {
        const size = viewportSize();
        for (let i = 0; i < slideEls.current.length && alive; i++) {
          while (alive && document.getAnimations().length > 0) await new Promise((r) => setTimeout(r, 200));
          await cache.ensure(i, size).catch(() => undefined);
          await new Promise((r) => setTimeout(r, 60));
        }
      }, 1800);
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

  // Stepped mode: between sections, water when it can run, a blur crossfade when it cannot.
  useEffect(() => {
    if (!stepped || !transitioning) return;
    let live = true;
    const settle = (anims: Animation[]) => Promise.all(anims.map((a) => a.finished.catch(() => undefined)));
    const nextFrame = () => new Promise((r) => requestAnimationFrame(r));

    async function crossfade() {
      const out = slideEls.current[shown];
      const outAnims = out ? revealTargets(out).map((t, i) => blurOut(t, { delay: i * 35 })) : [];
      await settle(outAnims);
      if (!live) return;
      outAnims.forEach((a) => a.cancel());
      setSwappedId(transitionId);
      await nextFrame();
      const incoming = slideEls.current[index];
      const inAnims = incoming ? revealTargets(incoming).map((t, i) => blurIn(t, { delay: i * 90 })) : [];
      await settle(inAnims);
    }

    async function ripple(): Promise<boolean> {
      const canvas = waterCanvas.current;
      const size = viewportSize();
      const a = snapshots.current?.get(from, size);
      const b = snapshots.current?.get(index, size);
      if (!canvas || !a || !b) return false; // a snapshot is not ready yet: this one step crossfades
      try {
        water.current ??= createWater(canvas);
        canvas.hidden = false;
        const origin = pointer.current
          ? nearestEdgeOrigin(pointer.current, size.w, size.h)
          : direction === 1
            ? FALLBACK_DOWN
            : FALLBACK_UP;
        await water.current.run(a, b, origin, WATER_MS);
        if (!live) return true;
        // The canvas now shows exactly the incoming section. Swap in the live page underneath, then drop the canvas.
        setSwappedId(transitionId);
        await nextFrame();
        await nextFrame();
        return true;
      } catch {
        return false;
      } finally {
        canvas.hidden = true;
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
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepped, transitioning, index]);

  // Touch mode: normal scrolling. The section nearest the middle is the active one, and blurs in as it arrives.
  useEffect(() => {
    if (stepped) return;
    const seen = new WeakSet<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const i = slideEls.current.indexOf(e.target as HTMLElement);
          if (e.isIntersecting) {
            setActive(i);
            if (!seen.has(e.target) && !reducedMotion()) {
              seen.add(e.target);
              revealTargets(e.target as HTMLElement).forEach((t, k) => blurIn(t, { delay: k * 80 }));
            }
          } else {
            seen.delete(e.target);
          }
        }
      },
      { rootMargin: "-35% 0px -35% 0px" },
    );
    slideEls.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [stepped, setActive]);

  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <div className={styles.deck}>
      <header className={styles.chrome}>
        <a className={styles.logo} href="#about" aria-label="Home">
          {initials(about.name)}
        </a>
        <nav aria-label="Sections">
          <ul role="list">
            {slides.map((s, i) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  aria-current={i === index ? "true" : undefined}
                  onClick={(e) => {
                    if (!stepped) return;
                    e.preventDefault();
                    goTo(i);
                  }}
                >
                  {s.nav}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      {slides.map((s, i) => (
        <section
          key={s.id}
          id={s.id}
          ref={(el) => {
            slideEls.current[i] = el;
          }}
          className={styles.slide}
          data-active={i === shown}
          inert={stepped && i !== shown}
          aria-label={s.nav}
        >
          <div className={styles.portrait}>
            {portraitSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={portraitSrc} alt={`Portrait of ${about.name}`} />
            ) : (
              <div className={styles.portraitStub} role="img" aria-label="Portrait placeholder">
                <span>Portrait placeholder</span>
              </div>
            )}
          </div>
          <div className={styles.content}>{s.body}</div>
          <div className={styles.copy}>
            <h1 data-reveal className={styles.title}>
              {s.title.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </h1>
            <div data-reveal className={styles.intro}>
              <p>{s.intro}</p>
              {s.sample ? <span className={styles.sampleTag}>Sample content</span> : null}
            </div>
          </div>
        </section>
      ))}

      {stepped && waterOk ? <canvas ref={waterCanvas} data-water hidden className={styles.water} aria-hidden="true" /> : null}

      {stepped ? (
        <p className={styles.counter} aria-hidden="true">
          {pad(index + 1)} / {pad(slides.length)}
        </p>
      ) : null}
    </div>
  );
}

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
