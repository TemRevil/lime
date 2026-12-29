"use client";

import { useId, useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { icons } from "./icons";
import styles from "./dashboard.module.css";

export type MenuItem = {
  label: string;
  icon: ReactNode;
  /** A link opens in a new tab; otherwise `onSelect` runs. Neither means it cannot be used now, and `why` says why. */
  href?: string | null;
  onSelect?: () => void;
  why?: string;
  danger?: boolean;
};

/**
 * A row's one menu, and the button it opens from, as one thing: the round button grows into the menu from its own corner, and
 * shrinks back into it (the motion is all in `.menu`). It opens in the browser's top layer (`popover`), so no table edge can
 * cut it off, and closes itself on Esc or a press elsewhere.
 */
export function RowMenu({ label, items }: { label: string; items: MenuItem[] }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const options = () => [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];

  const toggle = () => {
    const m = menu.current!;
    if (m.matches(":popover-open")) return m.hidePopover();
    const b = button.current!.getBoundingClientRect();
    m.showPopover();
    // Reading the height also draws the first frame, the size of the button, that the menu then grows from.
    const height = list.current!.offsetHeight + 2; // and its border
    const { clientWidth: width, clientHeight: bottom } = document.documentElement;
    // Down from the button's top corner, or up from its bottom one where there is no room below.
    const up = b.top + height > bottom - 8 && b.bottom - height >= 8;
    m.toggleAttribute("data-up", up);
    m.style.right = `${width - b.right}px`;
    m.style.top = up ? "auto" : `${Math.min(b.top, Math.max(8, bottom - 8 - height))}px`;
    m.style.bottom = up ? `${bottom - b.bottom}px` : "auto";
    m.style.setProperty("--height", `${height}px`);
    options()[0]?.focus();
    // It is fixed to the window: let it go when the page moves under it.
    window.addEventListener("scroll", () => menu.current?.hidePopover(), { once: true, passive: true });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const all = options();
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[e.key];
    if (to !== undefined) {
      e.preventDefault();
      all[(to + all.length) % all.length].focus();
    } else if (e.key === "Tab") menu.current?.hidePopover();
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        className={styles.iconButton}
        aria-label={label}
        aria-haspopup="menu"
        popoverTarget={id}
        onClick={(e) => {
          e.preventDefault(); // the browser would open it before it has a place
          toggle();
        }}
      >
        {icons.more}
      </button>
      <div
        ref={menu}
        id={id}
        popover="auto"
        role="menu"
        aria-label={label}
        className={styles.menu}
        onKeyDown={onKeyDown}
      >
        <span className={styles.menuDots} aria-hidden="true">
          {icons.more}
        </span>
        <div ref={list} role="none" className={styles.menuList}>
          {items.map((item, i) => {
            const order = { "--i": i } as CSSProperties;
            const inner = (
              <>
                <span className={styles.menuIcon}>{item.icon}</span>
                <span>
                  {item.label}
                  {item.why && !item.href && !item.onSelect ? <small className={styles.why}>{item.why}</small> : null}
                </span>
              </>
            );
            const close = () => menu.current?.hidePopover();
            return item.href ? (
              <a key={item.label} role="menuitem" tabIndex={-1} className={styles.menuItem} style={order} href={item.href} target="_blank" rel="noopener noreferrer" onClick={close}>
                {inner}
              </a>
            ) : (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                tabIndex={-1}
                className={styles.menuItem}
                style={order}
                data-danger={item.danger || undefined}
                aria-disabled={!item.onSelect || undefined}
                onClick={() => {
                  if (!item.onSelect) return;
                  close();
                  item.onSelect();
                }}
              >
                {inner}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
