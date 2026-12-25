const EASE = "cubic-bezier(0.2, 0.7, 0.2, 1)";
const HIDDEN = { filter: "blur(14px)", opacity: 0, transform: "translateY(18px)" };
const SHOWN = { filter: "blur(0px)", opacity: 1, transform: "translateY(0px)" };

type Timing = { delay?: number; duration?: number };

/**
 * Blur-fade entrance. Uses the Web Animations API with fill "backwards" only: the animation owns the
 * element during its delay and run, and after it ends (or if it is cancelled or never runs) the element
 * falls back to its normal, visible style. Content is never hidden by CSS waiting for a script.
 */
export function blurIn(el: HTMLElement, { delay = 0, duration = 750 }: Timing = {}): Animation {
  return el.animate([HIDDEN, SHOWN], { duration, delay, easing: EASE, fill: "backwards" });
}

/**
 * Blur-fade exit. Fill "forwards" keeps it gone until the caller cancels it. It has no first keyframe, so it leaves from
 * however the element looks now, even part of the way through its own entrance.
 */
export function blurOut(el: HTMLElement, { delay = 0, duration = 450 }: Timing = {}): Animation {
  return el.animate([HIDDEN], { duration, delay, easing: EASE, fill: "forwards" });
}

/**
 * A plain fade of a whole section, under its components' blur: it carries what has no entrance of its own (the portrait,
 * the palm). Same fills as the blur, for the same reasons.
 */
export function fadeIn(el: HTMLElement, duration = 600): Animation {
  return el.animate([{ opacity: 0 }, { opacity: 1 }], { duration, easing: "ease-out", fill: "backwards" });
}

export function fadeOut(el: HTMLElement, duration = 450): Animation {
  return el.animate([{ opacity: 0 }], { duration, easing: "ease-in-out", fill: "forwards" });
}

/** When each of `count` things starts, `gap` apart, squeezed so the last one never starts later than `last`. */
export function stagger(count: number, gap: number, last: number): number[] {
  const step = count > 1 ? Math.min(gap, last / (count - 1)) : 0;
  return Array.from({ length: count }, (_, i) => i * step);
}

export function revealTargets(slide: HTMLElement): HTMLElement[] {
  return Array.from(slide.querySelectorAll<HTMLElement>("[data-reveal]"));
}
