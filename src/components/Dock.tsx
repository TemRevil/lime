"use client";

import { useRef, type ReactNode } from "react";
import { DockGlow } from "./DockGlow";
import styles from "./dock.module.css";

/** Hand-drawn line icons, one per section: slightly uneven strokes with round ends, drawn on a 32 px grid. */
const ICONS: Record<string, ReactNode> = {
  about: (
    <>
      <path d="M16 4.6c3.2-.2 5.1 2.2 4.9 5.1-.2 3-2.2 5-4.9 4.9-2.8-.1-4.8-2.2-4.8-5 0-2.7 1.8-4.9 4.8-5z" />
      <path d="M5.5 27.2c.6-5.2 4.8-8.2 10.6-8.1 5.6 0 9.6 3 10.4 8.2" />
    </>
  ),
  stack: (
    <>
      <path d="M16 5 4.6 10.9 16 17l11.4-6.1z" />
      <path d="M4.8 16.3 16 22.1l11.2-5.8" />
      <path d="M4.8 21.3 16 27l11.2-5.7" />
    </>
  ),
  projects: <path d="M11.2 9.6 4.9 16l6.3 6.4M20.8 9.6l6.3 6.4-6.3 6.4M18.2 6.8l-4.5 18.6" />,
  testimonials: (
    <>
      <path d="M5 7.6c0-1 .8-1.8 1.8-1.8h18.4c1 0 1.8.8 1.8 1.8v12.1c0 1-.8 1.8-1.8 1.8H15.2L9 26.8v-5.3H6.8c-1 0-1.8-.8-1.8-1.8z" />
      <path d="M10 11.6h12M10 16h7" />
    </>
  ),
  github: (
    <>
      <path d="M16 11.4c2.6-.1 4.6 1.9 4.5 4.6-.1 2.5-2 4.5-4.6 4.5-2.5 0-4.4-2-4.4-4.6 0-2.5 1.9-4.5 4.5-4.5z" />
      <path d="M4 16.1h7.5M20.5 15.9H28" />
    </>
  ),
};

type Item = { id: string; label: string };

/** Icon-only section switcher along the bottom edge, with a lime glow on the screen's bottom edge that rises under the current icon. */
export function Dock({
  items,
  current,
  onGo,
  label = "Sections",
}: {
  items: readonly Item[];
  current: number;
  onGo: (i: number, e: React.MouseEvent) => void;
  label?: string;
}) {
  const list = useRef<HTMLUListElement>(null);
  return (
    <nav className={styles.dock} aria-label={label}>
      <DockGlow list={list} current={current} className={styles.glow} />
      <ul role="list" ref={list}>
        {items.map((item, i) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              aria-label={item.label}
              title={item.label}
              aria-current={i === current ? "true" : undefined}
              onClick={(e) => onGo(i, e)}
            >
              <svg viewBox="0 0 32 32" aria-hidden="true">
                {ICONS[item.id]}
              </svg>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
