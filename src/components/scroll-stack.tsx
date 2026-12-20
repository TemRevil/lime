"use client";

import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type WheelEvent as ReactWheelEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import "@/styles/scroll-stack.css";

export type ScrollStackProps = {
  /** One card per item; any React node works. */
  items: ReactNode[];
  className?: string;
  /** Applied to the card itself (not its scroll slot). */
  itemClassName?: string;
  /** Sticky top of the first card, in px. Default 32. */
  topOffset?: number;
  /** Extra sticky top per card, in px. Default 25 - this is what makes the stepped strips. */
  stackOffset?: number;
  /** Width lost per covering card. Default 0.05 (1, 0.95, 0.90, 0.85...). */
  scaleStep?: number;
  /** Dark overlay opacity per covering card. Default 0.15, capped at 0.6. */
  dimStep?: number;
  /** Degrees of rotateX per covering card. Default 0 (no visible tilt). */
  rotateXStep?: number;
  /** Render the big faint index in the top-right of every card. Default true. */
  showIndex?: boolean;
  /** Which side the big index sits on. Default `right`. */
  indexSide?: "left" | "right";
  /** Scroll inside this component instead of the page (for fixed, stepped section layouts). */
  contained?: boolean;
  /** Fill the section width (minus its padding) with square-cornered cards instead of rounded ones. */
  fullBleed?: boolean;
  /** `light` uses the host page's ink/bg/accent tokens; `dark` keeps the navy card. Default `dark`. */
  theme?: "dark" | "light" | "accent";
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Tuning notes
 * - topOffset / stackOffset: move the whole stack down and spread the visible strips apart.
 *   The strips come only from the staggered sticky tops - there is no translateY in the transform.
 * - scaleStep: 0.05 gives the 1.00 / 0.95 / 0.90 / 0.85 fan; smaller values make a flatter deck.
 * - dimStep: how quickly covered cards darken; capped at 0.6 so content stays readable.
 * - rotateXStep: 0 by default; a small value (1-3) adds a subtle 3D tip if wanted.
 * - showIndex: turn off the giant number, or supply your own inside `items`.
 * - indexSide: park the giant number on the left instead of the right (e.g. for LTR cards with the tag on the right).
 *
 * Math: coverage[i] goes 0 -> 1 as card i+1 moves from a viewport below up to card i's pin line.
 * Adding the coverage of every card in front of i gives its continuous depth d (= activeIndex - i).
 * Then scale = 1 - d*scaleStep, opacity = min(d*dimStep, 0.6), rotateX = d*rotateXStep.
 * All of it is read from scroll position, so scrolling back retraces the exact same values.
 */
export default function ScrollStack({
  items,
  className = "",
  itemClassName = "",
  topOffset = 32,
  stackOffset = 25,
  scaleStep = 0.05,
  dimStep = 0.15,
  rotateXStep = 0,
  showIndex = true,
  indexSide = "right",
  contained = false,
  fullBleed = false,
  theme = "dark",
}: ScrollStackProps) {
  // Resolved after hydration so the server and the first client render are identical.
  const [reducedMotion, setReducedMotion] = useState(false);
  const [compact, setCompact] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const wrappers = useRef<(HTMLDivElement | null)[]>([]);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const overlays = useRef<(HTMLDivElement | null)[]>([]);
  const frame = useRef(0);

  useEffect(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const smallQuery = window.matchMedia("(max-width: 640px)");
    const apply = () => {
      setReducedMotion(motionQuery.matches);
      setCompact(smallQuery.matches);
    };
    apply();
    motionQuery.addEventListener("change", apply);
    smallQuery.addEventListener("change", apply);
    return () => {
      motionQuery.removeEventListener("change", apply);
      smallQuery.removeEventListener("change", apply);
    };
  }, []);

  // Mobile: 16px stagger; padding and number size are handled by the responsive classes below.
  const offset = compact ? Math.min(stackOffset, 16) : stackOffset;
  const top = compact ? Math.min(topOffset, 24) : topOffset;

  useEffect(() => {
    if (reducedMotion || items.length < 2) return;

    const cardEls = cards.current;
    const overlayEls = overlays.current;
    const update = () => {
      frame.current = 0;
      const scroller = contained ? root.current : null;
      const vh = scroller ? scroller.clientHeight : window.innerHeight;
      const viewportTop = scroller ? scroller.getBoundingClientRect().top : 0;

      // Read all geometry first, then write styles: one frame never thrashes layout.
      const coverage: number[] = [];
      for (let i = 0; i < items.length - 1; i++) {
        const next = wrappers.current[i + 1];
        if (!next) {
          coverage.push(0);
          continue;
        }
        const nextTop = next.getBoundingClientRect().top - viewportTop;
        const pin = top + i * offset;
        // p_i = 0 while card i+1 is a viewport away, 1 once it reaches card i's sticky line.
        coverage.push(clamp((vh - nextTop) / Math.max(1, vh - pin), 0, 1));
      }

      // Back to front: d is the sum of the coverage of every card in front of this one.
      // The last card has no cards in front of it, so it never scales or dims.
      let depth = 0;
      for (let i = items.length - 1; i >= 0; i--) {
        const d = Math.min(depth, items.length - 1);
        const card = cardEls[i];
        const overlay = overlayEls[i];
        if (card) {
          const scale = Math.max(0.25, 1 - d * scaleStep);
          const rotation = Math.min(d * rotateXStep, 45);
          card.style.transform = `scale(${scale.toFixed(4)}) rotateX(${rotation.toFixed(2)}deg)`;
        }
        if (overlay) overlay.style.opacity = Math.min(d * dimStep, 0.6).toFixed(3);
        if (i > 0) depth += coverage[i - 1];
      }
    };
    const schedule = () => {
      if (!frame.current) frame.current = requestAnimationFrame(update);
    };

    update();
    const source = contained ? root.current : window;
    source?.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      source?.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cardEls.forEach((card) => card && (card.style.transform = ""));
      overlayEls.forEach((overlay) => overlay && (overlay.style.opacity = ""));
    };
  }, [items.length, top, offset, scaleStep, dimStep, rotateXStep, reducedMotion, contained]);

  // In a stepped deck the page cannot scroll: let the stack consume the wheel while it can move,
  // and pass it on at either end so the section navigator can still change section.
  const onWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (!contained) return;
    const el = event.currentTarget;
    const roomDown = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
    const roomUp = el.scrollTop > 0;
    if ((event.deltaY > 0 && roomDown) || (event.deltaY < 0 && roomUp)) event.stopPropagation();
  };

  // Keyboard equivalent for the wheel gesture; at either end the key reaches the section navigator.
  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!contained) return;
    const down = event.key === "ArrowDown" || event.key === "PageDown" || event.key === " ";
    const up = event.key === "ArrowUp" || event.key === "PageUp";
    if (!down && !up) return;
    const el = event.currentTarget;
    const roomDown = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
    const roomUp = el.scrollTop > 0;
    if ((down && roomDown) || (up && roomUp)) {
      event.preventDefault();
      event.stopPropagation();
      const page = event.key === "PageDown" || event.key === "PageUp";
      el.scrollBy({ top: (down ? 1 : -1) * (page ? el.clientHeight * 0.9 : 140), behavior: reducedMotion ? "auto" : "smooth" });
    }
  };

  if (items.length === 0) return <div className={`relative w-full ${className}`} />;

  // On page-scrolling layouts, sticky cards can paint past the stack because their negative margins shorten its flow box.
  return (
    <div
      ref={root}
      data-scroll-stack=""
      onWheel={onWheel}
      onKeyDown={onKeyDown}
      tabIndex={contained ? 0 : undefined}
      role={contained ? "region" : undefined}
      aria-label={contained ? "Project cards, scroll to browse" : undefined}
      className={`relative isolate [perspective:1200px] ${fullBleed ? "w-[calc(100vw-2*var(--pad))] shrink-0" : "w-full"} ${contained ? "h-full overflow-x-hidden overflow-y-auto [overscroll-behavior:contain] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" : "overflow-clip"} ${className}`}
    >
      {items.map((item, i) => (
        <Fragment key={i}>
          {/*
            The card comes first so card 0 is on screen as soon as the section is; each following
            card starts one viewport lower. Cards are siblings of the spacer slots (not children)
            so their sticky containing block is the whole stack: covered cards stay pinned as
            thin strips instead of scrolling away with their own slot.
          */}
          <div
            ref={(el) => {
              cards.current[i] = el;
            }}
            className={`sticky w-full overflow-hidden [transform-origin:top_center] [transform-style:preserve-3d] will-change-transform motion-reduce:static motion-reduce:!mb-0 motion-reduce:transform-none ${
              theme === "light"
                ? "border-[1.5px] border-[#0c0a09] bg-[#f8f9ef] shadow-[0_18px_50px_-28px_rgba(12,10,9,0.45)]"
                : theme === "accent"
                  ? "border border-[#0c0a09]/15 bg-[#f5f6eb] shadow-[0_0_80px_rgba(205,255,65,0.16),0_30px_60px_-20px_rgba(12,10,9,0.2)]"
                  : "border border-white/[0.08] bg-[#262b4d] shadow-[0_0_80px_rgba(80,200,200,0.08),0_30px_60px_-20px_rgba(0,0,0,0.5)]"
            } ${fullBleed ? "rounded-none" : "rounded-[18px]"} ${contained ? "h-[58svh] min-h-[400px]" : "h-[58svh] min-h-[440px]"} ${itemClassName}`}
            style={
              {
                top: top + i * offset,
                zIndex: i,
                background:
                  theme === "accent"
                    ? "radial-gradient(ellipse 82% 96% at 50% 112%, color-mix(in srgb, var(--accent) 30%, #f5f6eb) 0%, color-mix(in srgb, var(--accent) 14%, #f1f3e7) 48%, #f5f6eb 82%)"
                    : undefined,
                // Keep the final page-scrolling card in flow so its sticky box cannot extend into the next section.
                marginBottom:
                  !contained && i === items.length - 1
                    ? 0
                    : contained
                      ? "calc(-1 * max(58svh, 400px))"
                      : "calc(-1 * max(58svh, 440px))",
              } as CSSProperties
            }
          >
            {showIndex ? (
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-0 select-none text-[5rem] font-bold leading-none tracking-tight md:text-[9.5rem] ${
                  indexSide === "left" ? "left-6 sm:left-8" : "right-6 sm:right-8"
                } ${theme === "accent" ? "text-[#0c0a09]/[0.10]" : "text-white/[0.14]"}`}
              >
                {String(i + 1).padStart(2, "0")}
              </span>
            ) : null}

            <div className="relative z-10 flex h-full min-w-0 flex-col justify-center break-words p-6 sm:p-12">{item}</div>

            {/* Decorative dimmer: opacity only, cheaper than animating a CSS filter. */}
            <div
              ref={(el) => {
                overlays.current[i] = el;
              }}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-black opacity-0 motion-reduce:hidden"
            />
          </div>
          <div
            ref={(el) => {
              wrappers.current[i] = el;
            }}
            aria-hidden="true"
            className="h-svh min-h-svh motion-reduce:hidden"
          />
        </Fragment>
      ))}
    </div>
  );
}
