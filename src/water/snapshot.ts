import { toCanvas } from "html-to-image";
import { isLiveLayer } from "./liveLayers";

export type Size = { w: number; h: number; ratio: number };

/**
 * Rasterises one section, fully revealed, as the browser draws it, including the portrait and web fonts.
 * Inactive sections are hidden with opacity 0 (not visibility, which every descendant would copy into the clone
 * as hidden and render blank), so the clone's root is forced opaque. Live layers are left out: a wave draws them as they
 * are when it starts (`withLiveLayers`).
 */
export async function snapshotSection(el: HTMLElement, { w, h, ratio }: Size): Promise<HTMLCanvasElement> {
  await document.fonts.ready;
  return toCanvas(el, {
    width: w,
    height: h,
    pixelRatio: ratio,
    filter: (node) => !isLiveLayer(node),
    // Transparent pixels would read as black in the water, so paint the page colour underneath.
    backgroundColor: getComputedStyle(document.body).backgroundColor,
    style: { visibility: "visible", opacity: "1", position: "absolute", inset: "0", width: `${w}px`, height: `${h}px` },
  });
}

export function viewportSize(): Size {
  return { w: window.innerWidth, h: window.innerHeight, ratio: Math.min(window.devicePixelRatio || 1, 2) };
}

const keyOf = (i: number, s: Size) => `${i}|${s.w}x${s.h}@${s.ratio}`;

/** Snapshots per section and viewport size. A section's entry is dropped when its content changes. */
export function createSnapshotCache(getEl: (i: number) => HTMLElement | null) {
  const store = new Map<string, HTMLCanvasElement>();
  const pending = new Map<string, Promise<void>>();
  // Bumped by invalidate(), so a snapshot that was being taken when the content changed is thrown away.
  let epoch = 0;

  return {
    get: (i: number, s: Size) => store.get(keyOf(i, s)),

    ensure(i: number, s: Size): Promise<void> {
      const key = keyOf(i, s);
      if (store.has(key)) return Promise.resolve();
      const running = pending.get(key);
      if (running) return running;
      const el = getEl(i);
      if (!el) return Promise.resolve();
      const started = epoch;
      const job = snapshotSection(el, s)
        .then((canvas) => {
          if (started === epoch) store.set(key, canvas);
        })
        .finally(() => pending.delete(key));
      pending.set(key, job);
      return job;
    },

    invalidate(i?: number) {
      epoch++;
      if (i === undefined) store.clear();
      else for (const key of [...store.keys()]) if (key.startsWith(`${i}|`)) store.delete(key);
    },
  };
}

export type SnapshotCache = ReturnType<typeof createSnapshotCache>;
