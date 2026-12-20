"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createStepGate, nextIndex, stackHasRoom } from "@/lib/navigator";

/** Stepped (one gesture, one section) scrolling is for mouse and trackpad on a desktop-width screen. */
export const STEPPED_QUERY = "(pointer: fine) and (min-width: 1024px)";

const TRANSITION_TIMEOUT_MS = 2500;
const WHEEL_THRESHOLD = 60;
const QUIET_MS = 120;

function readClock() {
  return performance.now();
}

export type SectionNavigator = {
  index: number;
  direction: 1 | -1;
  /** The section the current transition started from. */
  from: number;
  /** Increments with every transition, so callers can tell one from the next. */
  transitionId: number;
  stepped: boolean;
  transitioning: boolean;
  goTo(i: number): void;
  /** While true, a step in flight can be cut short: input still moves the section, and the transition restarts from where it got to. */
  setInterruptible(v: boolean): void;
  /** Follow scroll position (touch mode): changes the active section without a transition. */
  setActive(i: number): void;
  endTransition(): void;
};

/** `locked` (the loader is up) makes every way of moving - wheel, keys, links, hash changes - do nothing. */
export function useSectionNavigator(ids: readonly string[], locked = false): SectionNavigator {
  const count = ids.length;
  const lockedRef = useRef(locked);
  useEffect(() => {
    lockedRef.current = locked;
  }, [locked]);
  const [index, setIndexState] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [from, setFrom] = useState(0);
  const [transitionId, setTransitionId] = useState(0);
  const [stepped, setStepped] = useState(false);
  const [transitioning, setTransitioning] = useState(false);

  const indexRef = useRef(0);
  const transitioningRef = useRef(false);
  const interruptibleRef = useRef(false);
  const setInterruptible = useCallback((v: boolean) => {
    interruptibleRef.current = v;
  }, []);
  const steppedRef = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const gate = useRef(
    createStepGate({ threshold: WHEEL_THRESHOLD, timeoutMs: TRANSITION_TIMEOUT_MS, quietMs: QUIET_MS, now: readClock }),
  );

  const commit = useCallback((i: number) => {
    setDirection(i >= indexRef.current ? 1 : -1);
    setFrom(indexRef.current);
    indexRef.current = i;
    setIndexState(i);
  }, []);

  const endTransition = useCallback(() => {
    clearTimeout(timer.current);
    transitioningRef.current = false;
    interruptibleRef.current = false;
    setTransitioning(false);
    gate.current.unlock();
  }, []);

  const goTo = useCallback(
    (i: number, writeHash = true) => {
      if (lockedRef.current || !Number.isInteger(i) || i < 0 || i >= count) return;
      if (i === indexRef.current || (transitioningRef.current && !interruptibleRef.current)) return;
      commit(i);
      transitioningRef.current = true;
      setTransitioning(true);
      setTransitionId((n) => n + 1);
      clearTimeout(timer.current);
      // A transition that never reports back must not trap the visitor.
      timer.current = setTimeout(endTransition, TRANSITION_TIMEOUT_MS);
      if (writeHash) window.history.pushState(null, "", `#${ids[i]}`);
    },
    [count, ids, commit, endTransition],
  );

  const setActive = useCallback(
    (i: number) => {
      // In stepped mode the navigator owns the index. A scroll observer left over from the first, pre-hydration
      // render must not be able to undo the hash or a step.
      if (steppedRef.current) return;
      if (i < 0 || i >= count || i === indexRef.current) return;
      commit(i);
    },
    [count, commit],
  );

  // Which input model applies, re-evaluated when the device or window changes.
  useEffect(() => {
    const mq = window.matchMedia(STEPPED_QUERY);
    const apply = () => {
      steppedRef.current = mq.matches;
      setStepped(mq.matches);
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  // Open on the hash's section, with no transition.
  useEffect(() => {
    const i = ids.indexOf(window.location.hash.slice(1));
    if (i > 0) commit(i);
  }, [ids, commit]);

  // Back, Forward and edited hashes follow.
  useEffect(() => {
    const onHash = () => {
      const i = ids.indexOf(window.location.hash.slice(1));
      if (i < 0) return;
      if (steppedRef.current) goTo(i, false);
      else setActive(i);
    };
    window.addEventListener("hashchange", onHash);
    window.addEventListener("popstate", onHash);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("popstate", onHash);
    };
  }, [ids, goTo, setActive]);

  useEffect(() => {
    if (!stepped) return;

    const onWheel = (e: WheelEvent) => {
      // An open modal (a project's details) owns wheel and scroll; don't swallow its scrolling.
      if (document.querySelector("dialog[open]")) return;
      e.preventDefault();
      if (lockedRef.current) return; // the step gate must not start a step that goTo would refuse
      // The project cards scroll inside the active section. Spend the wheel there wherever the pointer is, so a flick
      // over the section title cannot skip the cards and jump straight to the next section.
      const stack = document.querySelector<HTMLElement>('section[data-active="true"] [data-scroll-stack]');
      if (stack && stackHasRoom(stack, e.deltaY)) {
        stack.scrollTop += e.deltaY;
        return;
      }
      const dir = gate.current.push(e.deltaY, interruptibleRef.current, e.timeStamp);
      if (dir === 0) return;
      const target = nextIndex(indexRef.current, dir, count);
      if (target === indexRef.current) {
        gate.current.unlock();
        return;
      }
      goTo(target);
    };

    const onKey = (e: KeyboardEvent) => {
      // While a modal dialog is open it handles its own keys (Escape closes it, arrows scroll it).
      if (document.querySelector("dialog[open]")) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      let target: number | null = null;
      if (["ArrowDown", "PageDown", " "].includes(e.key)) target = indexRef.current + 1;
      else if (["ArrowUp", "PageUp"].includes(e.key)) target = indexRef.current - 1;
      else if (e.key === "Home") target = 0;
      else if (e.key === "End") target = count - 1;
      if (target === null) return;
      e.preventDefault();
      goTo(target);
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
    };
  }, [stepped, count, goTo]);

  useEffect(() => () => clearTimeout(timer.current), []);

  return { index, direction, from, transitionId, stepped, transitioning, goTo, setInterruptible, setActive, endTransition };
}
