"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { DoodleFilter } from "@/components/doodle/Doodle";
import { loopArrow } from "@/lib/arrow";
import styles from "./jobTitle.module.css";

type Room = { w: number; h: number; across: boolean; /** Height to land at, from the top of the arrow's box. */ land?: number };

/** Where on the picture the arrow lands on the stepped layout: the upper arm, clear of the icons beside it. */
const ARM = 0.53;
/** Air between the arrow's tip and the signature above it on touch. */
const AIR = 14;
/** Room around the ink for its width and its shiver. */
const EDGE = 24;

/** The arrow from the job title to the person: measured from the room between them, so its tip always reaches them. */
export function TitleArrow() {
  const ref = useRef<HTMLSpanElement>(null);
  const [room, setRoom] = useState<Room | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // The stylesheet says which way the person is: beside the title on the stepped layout, above it on touch.
    const section = el.closest("section");
    const measure = () => {
      const across = getComputedStyle(el).getPropertyValue("--way").trim() === "across";
      const box = el.getBoundingClientRect();
      const picture = section?.querySelector("[data-signature]")?.getBoundingClientRect();
      const ink = section?.querySelector("[data-signature] svg")?.getBoundingClientRect();
      const h = across || !ink ? box.height : Math.min(box.height, box.bottom - ink.bottom - AIR);
      setRoom({ w: box.width, h, across, land: across && picture ? picture.top + picture.height * ARM - box.top : undefined });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    // The room also changes without the arrow's own box changing: when the window or the name under it does.
    if (section) ro.observe(section);
    const name = section?.querySelector("h1");
    if (name) ro.observe(name);
    return () => ro.disconnect();
  }, []);

  // The tip can land above or below the box, and the last bend goes a little higher still.
  const top = room ? Math.min(0, (room.land ?? 0) - room.h / 2) : 0;
  const bottom = room ? Math.max(room.h, room.land ?? 0) : 0;
  const arrow = room && loopArrow(room.across ? "across" : "up", room.w, room.h, room.land);
  return (
    <span ref={ref} className={styles.arrow} data-title-arrow aria-hidden="true">
      {arrow ? (
        <svg width={room.w} height={room.h} viewBox={`0 0 ${room.w} ${room.h}`} focusable="false">
          <g filter="url(#arrow-boil)">
            <path d={arrow.shaft} pathLength={1} style={{ "--at": "1.9s", "--for": "0.9s" } as CSSProperties} />
            <path d={arrow.head} pathLength={1} style={{ "--at": "2.75s", "--for": "0.3s" } as CSSProperties} />
          </g>
        </svg>
      ) : null}
      {arrow ? <DoodleFilter id="arrow-boil" area={{ x: -EDGE, y: top - EDGE, width: room.w + 2 * EDGE, height: bottom - top + 2 * EDGE }} /> : null}
    </span>
  );
}
