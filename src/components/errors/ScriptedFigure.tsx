"use client";

import {
  Dish,
  Exploded,
  Keyboard,
  Loupe,
  Padlock,
  Plug,
  Query,
  Router,
  Slow,
  Vault,
} from "@lucasmarkes/hairline/react";
import { useEffect, useRef, type ComponentProps, type ComponentType } from "react";
import { SCRIPTS, type Step } from "@/lib/figureScripts";
import type { FigureName } from "@/lib/errors";

type Hairline = ComponentType<ComponentProps<typeof Loupe>>;

const FIGURES: Record<FigureName, Hairline> = { Query, Padlock, Vault, Loupe, Slow, Keyboard, Exploded, Plug, Router, Dish };

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/**
 * One of hairline's figures, played by a hand of our own. Hairline's figures answer the pointer, so a script of pointer
 * moves (`lib/figureScripts.ts`) makes each show what its error looks like. The moves are real `pointermove` events on the
 * figure, so the figure behaves exactly as if someone were using it; a real pointer or focus arriving takes over, and the
 * script resumes when it leaves. Nothing runs off screen, in a hidden tab, or under reduced motion (the figure rests).
 */
export function ScriptedFigure({ name, label }: { name: FigureName; label: string }) {
  const Figure = FIGURES[name];
  const script = SCRIPTS[name];
  const ref = useRef<HTMLDivElement>(null);
  const caption = useRef("rest");

  useEffect(() => {
    const stage = ref.current;
    if (!stage || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let paused = false;
    let visible = true;
    let i = 0;
    let startedAt = 0;
    let last = 0;
    let from: [number, number] | null = null;
    let at: [number, number] | null = null;
    let angle = -Math.PI / 2;
    let began = false;
    let doneAt: number | null = null;
    let raf = 0;

    const send = (type: "pointermove" | "pointerleave", p?: [number, number]) => {
      const r = stage.getBoundingClientRect();
      const [x, y] = p ?? [0, 0];
      stage.dispatchEvent(
        new PointerEvent(type, {
          bubbles: type === "pointermove",
          clientX: r.left + (x / 400) * r.width,
          clientY: r.top + (y / 320) * r.height,
          pointerType: "mouse",
          isPrimary: true,
        }),
      );
    };
    const letGo = () => {
      if (at) send("pointerleave");
      at = null;
      from = null;
    };
    const next = (now: number) => {
      i = (i + 1) % script.steps.length;
      startedAt = now;
      began = false;
      doneAt = null;
    };

    const onEnter = (e: Event) => {
      if (e.isTrusted) paused = true;
    };
    const onLeave = (e: Event) => {
      if (!e.isTrusted) return;
      paused = false;
      from = null;
      at = null;
      i = 0;
      began = false;
      doneAt = null;
    };
    stage.addEventListener("pointerenter", onEnter);
    stage.addEventListener("pointerleave", onLeave);
    stage.addEventListener("focusin", onEnter);
    stage.addEventListener("focusout", onLeave);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    io.observe(stage);

    const run = (now: number) => {
      raf = requestAnimationFrame(run);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (paused || !visible || document.hidden) {
        startedAt += dt * 1000;
        return;
      }
      if (!startedAt) startedAt = now;
      const step: Step = script.steps[i];
      const elapsed = now - startedAt;

      if ("leave" in step) {
        if (!began) {
          letGo();
          began = true;
        }
        if (elapsed >= step.hold) next(now);
      } else if ("orbit" in step) {
        const o = step.orbit;
        if (!began) {
          began = true;
          angle = -Math.PI / 2;
        }
        const live = elapsed < o.maxMs && !(elapsed > 800 && o.until(caption.current));
        if (live) {
          angle += (o.dps * Math.PI) / 180 * dt;
          at = [o.c[0] + Math.cos(angle) * o.r[0], o.c[1] + Math.sin(angle) * o.r[1]];
          send("pointermove", at);
        } else {
          doneAt ??= elapsed;
          if (elapsed - doneAt >= (step.hold ?? 0)) next(now);
        }
      } else {
        if (!began) {
          began = true;
          // arriving from outside the figure: start a little way out from the target, on the far side from the centre
          from = at ?? [step.to[0] + (step.to[0] - 200) * 0.5, step.to[1] + (step.to[1] - 160) * 0.5];
        }
        const k = ease(Math.min(1, elapsed / step.ms));
        const p: [number, number] = [from![0] + (step.to[0] - from![0]) * k, from![1] + (step.to[1] - from![1]) * k];
        at = p;
        send("pointermove", p);
        if (elapsed >= step.ms + (step.hold ?? 0)) {
          from = step.to;
          next(now);
        }
      }
    };
    last = performance.now();
    raf = requestAnimationFrame(run);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      stage.removeEventListener("pointerenter", onEnter);
      stage.removeEventListener("pointerleave", onLeave);
      stage.removeEventListener("focusin", onEnter);
      stage.removeEventListener("focusout", onLeave);
      letGo();
    };
  }, [script]);

  return (
    <Figure
      ref={ref}
      theme="light"
      label={label}
      intensity={script.intensity}
      style={{ width: "100%" }}
      onRead={(text) => {
        caption.current = text;
        if (ref.current) ref.current.dataset.read = text; // what the figure says it is doing, for the script and for tests
      }}
    />
  );
}
