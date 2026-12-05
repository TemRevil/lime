"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { blurIn, blurOut, revealTargets } from "@/lib/blur";
import type { Content } from "@/lib/content";
import { useSectionNavigator } from "@/hooks/useSectionNavigator";
import { GithubGraph } from "./sections/GithubGraph";
import { Projects } from "./sections/Projects";
import { Stack } from "./sections/Stack";
import { Testimonials } from "./sections/Testimonials";
import styles from "./deck.module.css";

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
  const { index, from, transitionId, stepped, transitioning, endTransition, goTo, setActive } = nav;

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

  // Stepped mode, blur crossfade between sections.
  useEffect(() => {
    if (!stepped || !transitioning) return;
    let live = true;
    const settle = (anims: Animation[]) => Promise.all(anims.map((a) => a.finished.catch(() => undefined)));

    (async () => {
      if (reducedMotion()) {
        setSwappedId(transitionId);
        endTransition();
        return;
      }
      const out = slideEls.current[shown];
      const outAnims = out ? revealTargets(out).map((t, i) => blurOut(t, { delay: i * 35 })) : [];
      await settle(outAnims);
      if (!live) return;
      outAnims.forEach((a) => a.cancel());
      setSwappedId(transitionId);
      await new Promise((r) => requestAnimationFrame(r));
      const incoming = slideEls.current[index];
      const inAnims = incoming ? revealTargets(incoming).map((t, i) => blurIn(t, { delay: i * 90 })) : [];
      await settle(inAnims);
      if (live) endTransition();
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
    <div className={styles.deck} data-mode={stepped ? "stepped" : "natural"}>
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
          data-active={stepped ? i === shown : undefined}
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
