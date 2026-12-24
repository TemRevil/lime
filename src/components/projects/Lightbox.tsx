"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./project-page.module.css";

export type ZoomItem = { url: string; caption: string };

export type ZoomStrings = {
  /** Label prefix before the caption ("Enlarge:"); a string because this
      object crosses the server/client boundary. */
  enlarge: string;
  close: string;
  previous: string;
  next: string;
};

const two = (n: number) => String(n).padStart(2, "0");

/**
 * The click-to-zoom overlay (the reference page's lightbox): counter,
 * caption and prev/next around the picture, Esc or a click on the backdrop
 * to close, arrow keys to move (mirrored in RTL, where "next" points left).
 * Focus lands on the close button while it is open and returns to whatever
 * opened it; the page behind it does not scroll.
 */
export function ProjectLightbox({
  items,
  index,
  strings,
  rtl,
  onClose,
  onSetIndex,
}: {
  items: ZoomItem[];
  index: number;
  strings: ZoomStrings;
  rtl: boolean;
  onClose: () => void;
  onSetIndex: (index: number) => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const current = items[index];
  const wrap = (next: number) => ((next % items.length) + items.length) % items.length;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const activeBefore = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      else if (event.key === "ArrowRight") onSetIndex(wrap(index + (rtl ? -1 : 1)));
      else if (event.key === "ArrowLeft") onSetIndex(wrap(index + (rtl ? 1 : -1)));
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      activeBefore?.focus?.();
    };
    // Re-subscribes per picture so the arrows always step from the shown one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, items.length, rtl]);

  if (!current) return null;
  const many = items.length > 1;

  return (
    <div
      className={styles.lightbox}
      role="dialog"
      aria-modal="true"
      aria-label={current.caption}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={styles.lbBar}>
        <span className={styles.lbCount}>
          {two(index + 1)} / {two(items.length)}
        </span>
        <div className={styles.lbNav}>
          {many ? (
            <>
              <button
                type="button"
                className={styles.lbBtn}
                aria-label={strings.previous}
                onClick={() => onSetIndex(wrap(index - 1))}
              >
                <span aria-hidden="true">{rtl ? "→" : "←"}</span>
              </button>
              <button
                type="button"
                className={styles.lbBtn}
                aria-label={strings.next}
                onClick={() => onSetIndex(wrap(index + 1))}
              >
                <span aria-hidden="true">{rtl ? "←" : "→"}</span>
              </button>
            </>
          ) : null}
          <button
            ref={closeRef}
            type="button"
            className={styles.lbBtn}
            aria-label={strings.close}
            onClick={onClose}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
      </div>
      <div className={styles.lbStage}>
        {/* eslint-disable-next-line @next/next/no-img-element -- remote dashboard uploads */}
        <img src={current.url} alt={current.caption} />
      </div>
      {current.caption ? <p className={styles.lbCap}>{current.caption}</p> : null}
    </div>
  );
}

/**
 * One zoomable picture: a button holding the screenshot, opening the
 * lightbox over `items` at this picture's place in them. Used by the
 * split chapters (a single picture) and the phone row (all phone screens).
 */
export function ZoomImage({
  items,
  index,
  strings,
  rtl,
  buttonClassName,
  alt,
}: {
  items: ZoomItem[];
  index: number;
  strings: ZoomStrings;
  rtl: boolean;
  buttonClassName: string;
  alt: string;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const item = items[index];
  if (!item) return null;

  return (
    <>
      <button
        type="button"
        className={buttonClassName}
        aria-label={`${strings.enlarge} ${item.caption || alt}`}
        onClick={() => setOpen(index)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- remote dashboard uploads */}
        <img src={item.url} alt={alt} loading="lazy" decoding="async" />
      </button>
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
