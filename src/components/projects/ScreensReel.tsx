"use client";

import { useEffect, useRef, useState } from "react";
import { ProjectLightbox, type ZoomItem, type ZoomStrings } from "./Lightbox";
import { twoDigits } from "@/lib/format";
import styles from "./project-page.module.css";


/**
 * The screens reel: a horizontal scroll-snap row that bleeds past the
 * reading column, with round prev/next buttons, a `01 / 07` counter and a
 * progress hairline. Buttons scroll by one slide (toward the inline end,
 * so "next" points left in RTL); scrolling itself updates the counter and
 * the progress. Each slide opens the lightbox over the whole gallery.
 * The row is a labelled, focusable region, so keyboard users can scroll it
 * natively even with the buttons out of reach.
 */
export function ScreensReel({
  items,
  eyebrow,
  heading,
  regionLabel,
  previousLabel,
  nextLabel,
  strings,
  rtl,
}: {
  items: ZoomItem[];
  eyebrow: string;
  heading: string;
  regionLabel: string;
  previousLabel: string;
  nextLabel: string;
  strings: ZoomStrings;
  rtl: boolean;
}) {
  const reelRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef(0);
  const stepRef = useRef(0);
  const [active, setActive] = useState(0);
  const [progress, setProgress] = useState(0);
  const [open, setOpen] = useState<number | null>(null);

  // One slide's worth of scroll: the first slide's width plus the reel's own
  // column gap (read from the computed style, so the CSS stays the one source
  // for the gap). Measured once and cached; a resize invalidates the cache
  // instead of re-reading layout on every scroll event.
  const step = () => {
    if (stepRef.current > 0) return stepRef.current;
    const el = reelRef.current;
    if (!el) return 0;
    const slide = el.querySelector<HTMLElement>("figure");
    if (!slide) return el.clientWidth * 0.8;
    const gap = Number.parseFloat(window.getComputedStyle(el).columnGap) || 0;
    stepRef.current = slide.offsetWidth + gap;
    return stepRef.current;
  };

  useEffect(() => {
    const invalidate = () => {
      stepRef.current = 0;
    };
    window.addEventListener("resize", invalidate);
    return () => {
      window.removeEventListener("resize", invalidate);
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, []);

  const go = (direction: 1 | -1) => {
    const el = reelRef.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({
      left: (rtl ? -1 : 1) * direction * step(),
      behavior: reduced ? "auto" : "smooth",
    });
  };

  const onScroll = () => {
    if (frameRef.current) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0;
      const el = reelRef.current;
      if (!el) return;
      const max = el.scrollWidth - el.clientWidth;
      const scrolled = Math.abs(el.scrollLeft);
      const fraction = max > 0 ? Math.min(1, scrolled / max) : 0;
      setProgress(fraction);
      setActive(Math.round(fraction * (items.length - 1)));
    });
  };

  return (
    <>
      <div className={styles.reelHead}>
        <div>
          <span className={styles.mono}>{eyebrow}</span>
          <h2 className={styles.reelTitle}>{heading}</h2>
        </div>
        <div className={styles.reelCtl}>
          <span className={styles.reelCount} aria-live="polite" dir="ltr">
            {twoDigits(active + 1)} / {twoDigits(items.length)}
          </span>
          {items.length > 1 ? (
            <>
              <button
                type="button"
                className={styles.rbtn}
                aria-label={previousLabel}
                onClick={() => go(-1)}
              >
                <span aria-hidden="true">{rtl ? "→" : "←"}</span>
              </button>
              <button
                type="button"
                className={styles.rbtn}
                aria-label={nextLabel}
                onClick={() => go(1)}
              >
                <span aria-hidden="true">{rtl ? "←" : "→"}</span>
              </button>
            </>
          ) : null}
        </div>
      </div>
      <div
        ref={reelRef}
        className={styles.reel}
        tabIndex={0}
        role="region"
        aria-label={regionLabel}
        onScroll={onScroll}
      >
        {items.map((item, index) => (
          <figure key={`${item.url}-${index}`} className={styles.reelSlide}>
            <button
              type="button"
              className={styles.reelSlideBtn}
              aria-label={`${strings.enlarge} ${item.caption}`}
              onClick={() => setOpen(index)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- remote dashboard uploads */}
              <img src={item.url} alt={item.caption} loading="lazy" decoding="async" />
            </button>
            <figcaption>
              <span className={`${styles.mono} ${styles.accentNum}`} aria-hidden="true">
                {twoDigits(index + 1)}
              </span>
              {item.caption}
            </figcaption>
          </figure>
        ))}
      </div>
      <div className={styles.reelProg} aria-hidden="true">
        <span style={{ transform: `scaleX(${progress})` }} />
      </div>
      {open !== null ? (
        <ProjectLightbox
          items={items}
          index={open}
          strings={strings}
          rtl={rtl}
          onClose={() => setOpen(null)}
          onSetIndex={setOpen}
        />
      ) : null}
    </>
  );
}
