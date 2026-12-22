/**
 * Shared-element transitions for dialogs, on the View Transitions API.
 *
 * The element on screen now (`from`) and the element on screen after the update
 * (`to`) are given the same `view-transition-name`, so the browser morphs one into
 * the other (the "container transform" pattern: a card expands into its modal and
 * shrinks back into it). Everything degrades to a plain update when the API is
 * missing, the user prefers reduced motion, or there is nothing to morph from.
 */

export function supportsViewTransitions(): boolean {
  return typeof document !== "undefined" && typeof document.startViewTransition === "function";
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
}

export type ShareViewOptions = {
  /** Unique among all named elements while the transition runs, e.g. `project-<id>`. */
  name: string;
  /** The element visible now that should morph into the next one. */
  from: HTMLElement | null;
  /** Commit the DOM change synchronously (wrap React updates in `flushSync`). */
  update: () => void;
  /** The element visible after `update`, or null when there is none. */
  to: () => HTMLElement | null;
};

/** Runs `update` inside a shared-element transition, or plainly when it cannot. */
export function shareView({ name, from, update, to }: ShareViewOptions): Promise<void> {
  if (!supportsViewTransitions() || !from || prefersReducedMotion()) {
    update();
    return Promise.resolve();
  }

  const start = document.startViewTransition.bind(document);
  const previous = from.style.viewTransitionName;
  from.style.viewTransitionName = name;

  let transition: ViewTransition;
  try {
    transition = start(() => {
      from.style.viewTransitionName = previous;
      update();
      const target = to();
      if (target) target.style.viewTransitionName = name;
    });
  } catch {
    // A browser that refuses the transition must not swallow the dialog opening.
    from.style.viewTransitionName = previous;
    update();
    return Promise.resolve();
  }

  const cleanup = () => {
    from.style.viewTransitionName = previous;
    const target = to();
    if (target) target.style.viewTransitionName = "";
  };
  return transition.finished.then(cleanup, cleanup).then(() => undefined);
}
