"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./project-page.module.css";

export type TocItem = { key: string; label: string };

/**
 * The sticky anchor list: real `#section` links (so keyboard and no-JS still
 * work), smooth-scrolled on click unless reduced motion is preferred, with
 * the section currently in view marked active.
 */
export function ProjectToc({ items, ariaLabel }: { items: TocItem[]; ariaLabel: string }) {
  const [active, setActive] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id);
        }
      },
      { rootMargin: "-30% 0px -60% 0px", threshold: 0 },
    );
    for (const item of items) {
      const el = document.getElementById(item.key);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [items]);

  useEffect(() => {
    if (!active || !navRef.current) return;
    navRef.current
      .querySelector<HTMLElement>(`[data-toc="${active}"]`)
      ?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [active]);

  function onClick(event: React.MouseEvent<HTMLAnchorElement>, key: string) {
    const target = document.getElementById(key);
    if (!target) return;
    event.preventDefault();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    window.history.replaceState(null, "", `#${key}`);
    setActive(key);
  }

  return (
    <nav ref={navRef} className={styles.toc} aria-label={ariaLabel}>
      <ol>
        {items.map((item, index) => (
          <li key={item.key}>
            <a
              href={`#${item.key}`}
              data-toc={item.key}
              data-active={active === item.key || undefined}
              aria-current={active === item.key ? "true" : undefined}
              onClick={(event) => onClick(event, item.key)}
            >
              <span className={styles.tocNum} aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              {item.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
