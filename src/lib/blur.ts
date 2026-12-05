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

/** Blur-fade exit. Fill "forwards" keeps it gone until the caller cancels it. */
export function blurOut(el: HTMLElement, { delay = 0, duration = 450 }: Timing = {}): Animation {
  return el.animate([SHOWN, HIDDEN], { duration, delay, easing: EASE, fill: "forwards" });
}

export function revealTargets(slide: HTMLElement): HTMLElement[] {
  return Array.from(slide.querySelectorAll<HTMLElement>("[data-reveal]"));
}
