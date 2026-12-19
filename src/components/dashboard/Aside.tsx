"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { DROP, dropTarget, type Box } from "@/lib/drop";
import { glassOutline } from "@/lib/glass";
import { INTENT, intent } from "@/lib/intent";
import { springStep } from "@/lib/glow";
import { icons } from "./AsideIcons";
import styles from "./aside.module.css";

const SETTLED = { dist: 0.05, speed: 0.5 };
const RADIUS = 28; // the panel's corner radius, px (matches --radius in the CSS)
const HOLD = 0.45; // how long the nub stays after the pointer stops meaning the button, s
const PIN = 1.4; // how long the nub stays in view after a press, s
const SMOOTH = 24; // how far the liquid neck reaches where the nub meets the panel, px

const NAV = [
  { id: "sections", label: "Sections", icon: icons.sections },
  { id: "projects", label: "Projects", icon: icons.projects },
  { id: "tags", label: "Tags", icon: icons.tags },
  { id: "calendar", label: "Calendar", icon: icons.calendar },
  { id: "settings", label: "Settings", icon: icons.settings },
] as const;

const toPoints = (pts: [number, number][]) => pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

/**
 * The dashboard's floating aside: a rounded panel of liquid glass in the app's off-white (it blurs whatever is behind it). A
 * round nub grows out of its right edge, fused to the panel by a liquid neck, only while the pointer looks headed for it
 * (`lib/intent.ts`: closing in on the frame, heading for or resting near the edge), then meets the pointer and is held a
 * moment after. The nub is also the fold button: it folds the panel to an icon rail and opens it again. The shape is one polygon from
 * `lib/glass.ts`, used as the glass's clip-path and as the rim and shadow outlines, so all three follow it exactly.
 */
export function Aside() {
  const [open, setOpen] = useState(true);
  const pathname = usePathname();
  const router = useRouter();
  const [current, setCurrent] = useState<(typeof NAV)[number]["id"]>("sections");
  const authConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  );
  const isActive = (id: (typeof NAV)[number]["id"]) =>
    id === "projects" ? pathname.startsWith("/dashboard/projects") : current === id && !pathname.startsWith("/dashboard/projects");
  const panel = useRef<HTMLElement>(null);
  const glass = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const panelEl = panel.current;
    const glassEl = glass.current;
    const handleEl = handle.current;
    if (!panelEl || !glassEl || !handleEl) return;
    // The shadow, hairline and rim polygons all take the glass's outline.
    const outlines = panelEl.querySelectorAll<SVGPolygonElement>("polygon[data-outline]");
    // Touch has no hover to read and reduced motion asks for no choreography: there the nub is simply always shown.
    const always =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches || window.matchMedia("(hover: none)").matches;

    let pointer: { x: number; y: number } | null = null;
    let vel = { x: 0, y: 0 }; // smoothed pointer velocity, px/s
    let lastMove = 0;
    let lastFast = 0; // when the pointer last moved faster than a resting speed
    let focused = false;
    let overHandle = false;
    let pinnedUntil = 0; // after a press the panel moves out from under the pointer: keep the nub in view while it follows
    let rect: Box = panelEl.getBoundingClientRect();
    // The nub's offset from its resting place (the CSS position), so a panel that changes width carries it along.
    let sx = { x: 0, v: 0 };
    let sy = { x: 0, v: 0 };
    let appear = { x: always ? 1 : 0, v: 0 }; // 0 = hidden inside the panel, 1 = fully out
    let held = always ? 1 : 0; // intent, held a moment after it fades so the nub does not flicker away
    let raf = 0;
    let last = 0;

    const home = () => ({ x: rect.right - rect.left + DROP.peek, y: (rect.bottom - rect.top) / 2 });

    const paint = (offX: number, offY: number, a: number) => {
      const w = rect.right - rect.left;
      const h = rect.bottom - rect.top;
      const at = home();
      // The nub grows out of the panel: its centre travels from inside the edge to its place, its radius from 0 to full.
      const inside = w - DROP.radius;
      const cx = inside + (at.x + offX - inside) * a;
      const blob = a > 0.02 ? { x: cx, y: at.y + offY, r: DROP.radius * a } : null;
      const pts = glassOutline(w, h, RADIUS, blob, SMOOTH);
      glassEl.style.clipPath = `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(",")})`;
      const attr = toPoints(pts);
      for (const poly of outlines) poly.setAttribute("points", attr);
      // The button rides on the nub, so what you press is what you see; it can be pressed once the nub is mostly out.
      handleEl.style.transform = `translate(${(cx - at.x).toFixed(2)}px, ${offY.toFixed(2)}px)`;
      handleEl.style.opacity = String(Math.max(0, Math.min(1, (a - 0.5) * 2)));
      handleEl.dataset.shown = String(a >= 0.6);
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      rect = panelEl.getBoundingClientRect();
      let wanted = 1;
      if (!always && !focused && !overHandle) {
        wanted = 0;
        if (pointer) {
          // A pointer that has stopped sending events has stopped moving: let its speed fade rather than freeze.
          const fade = Math.exp(-(now - lastMove) / 90);
          const vx = vel.x * fade;
          const vy = vel.y * fade;
          const dx = pointer.x - rect.right;
          wanted = intent({
            dx,
            dy: Math.max(0, rect.top - pointer.y, pointer.y - rect.bottom),
            toward: dx >= 0 ? -vx : vx,
            speed: Math.hypot(vx, vy),
            still: now - lastFast,
          });
        }
      }
      if (now < pinnedUntil) wanted = 1;
      held = Math.max(wanted, held - dt / HOLD);
      appear = springStep(appear, held, dt, 170);
      appear.x = Math.max(0, Math.min(1, appear.x));

      const h = home();
      const to = pointer && !always ? dropTarget(pointer, rect) : h;
      sx = springStep(sx, to.x - h.x, dt, 140);
      sy = springStep(sy, to.y - h.y, dt, 90);
      paint(sx.x, sy.x, appear.x);

      const settled =
        Math.abs(sx.x - (to.x - h.x)) < SETTLED.dist &&
        Math.abs(sy.x - (to.y - h.y)) < SETTLED.dist &&
        Math.abs(sx.v) < SETTLED.speed &&
        Math.abs(sy.v) < SETTLED.speed &&
        Math.abs(appear.x - held) < 0.002 &&
        Math.abs(appear.v) < 0.01 &&
        held === wanted &&
        now >= pinnedUntil &&
        !(pointer && now - lastMove < 500); // a resting pointer's intent can still change as it rests
      raf = settled ? 0 : requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    paint(0, 0, appear.x);
    let prev: { x: number; y: number; t: number } | null = null;
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch" || always) return;
      const t = performance.now();
      if (prev) {
        const dt = Math.max(0.004, (t - prev.t) / 1000);
        vel = { x: vel.x * 0.6 + ((e.clientX - prev.x) / dt) * 0.4, y: vel.y * 0.6 + ((e.clientY - prev.y) / dt) * 0.4 };
      }
      prev = { x: e.clientX, y: e.clientY, t };
      pointer = { x: e.clientX, y: e.clientY };
      lastMove = t;
      if (Math.hypot(vel.x, vel.y) >= INTENT.dwellSpeed) lastFast = t;
      wake();
    };
    const leave = () => {
      pointer = null;
      prev = null;
      vel = { x: 0, y: 0 };
      wake();
    };
    const enterHandle = () => ((overHandle = true), wake());
    const leaveHandle = () => ((overHandle = false), wake());
    // Keyboard users reach the button with Tab: focus shows it, as the pointer would. A mouse click's focus does not.
    const focusHandle = () => ((focused = handleEl.matches(":focus-visible")), wake());
    const blurHandle = () => ((focused = false), wake());
    const pressHandle = () => ((pinnedUntil = performance.now() + PIN * 1000), wake());
    // The panel folding or opening, or the window resizing, changes the shape: redraw it while it animates.
    const resize = new ResizeObserver(wake);
    resize.observe(panelEl);
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    handleEl.addEventListener("pointerenter", enterHandle);
    handleEl.addEventListener("pointerleave", leaveHandle);
    handleEl.addEventListener("focus", focusHandle);
    handleEl.addEventListener("blur", blurHandle);
    handleEl.addEventListener("click", pressHandle);
    return () => {
      resize.disconnect();
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      handleEl.removeEventListener("pointerenter", enterHandle);
      handleEl.removeEventListener("pointerleave", leaveHandle);
      handleEl.removeEventListener("focus", focusHandle);
      handleEl.removeEventListener("blur", blurHandle);
      handleEl.removeEventListener("click", pressHandle);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <aside ref={panel} className={styles.aside} data-open={open} aria-label="Dashboard">
      <svg className={styles.shape} aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="dashboard-rim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.35" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.7" />
          </linearGradient>
          <filter id="dashboard-shadow" x="-30%" y="-10%" width="160%" height="130%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
          <mask id="dashboard-outside" maskUnits="userSpaceOnUse" x="-200" y="-200" width="1200" height="2400">
            <rect x="-200" y="-200" width="1200" height="2400" fill="#fff" />
            <polygon data-outline="" fill="#000" />
          </mask>
        </defs>
        {/* Shadow only outside the glass, so the glass itself stays clear. */}
        <g mask="url(#dashboard-outside)">
          <polygon data-outline="" className={styles.shadow} filter="url(#dashboard-shadow)" transform="translate(0 10)" />
        </g>
      </svg>
      <div ref={glass} className={styles.glass} data-glass aria-hidden="true" />
      <svg className={styles.shape} aria-hidden="true" focusable="false">
        <polygon data-outline="" className={styles.hairline} />
        <polygon data-outline="" className={styles.rim} stroke="url(#dashboard-rim)" />
      </svg>
      <div className={styles.content}>
        <nav aria-label="Dashboard sections" className={styles.nav}>
          {NAV.map((n) =>
            n.id === "projects" ? (
              <Link
                key={n.id}
                href="/dashboard/projects"
                className={styles.item}
                aria-label={n.label}
                aria-current={isActive(n.id) ? "page" : undefined}
                onClick={() => setCurrent(n.id)}
              >
                <span className={styles.icon}>{n.icon}</span>
                <span className={styles.label}>{n.label}</span>
              </Link>
            ) : (
              <button
                key={n.id}
                type="button"
                className={styles.item}
                aria-label={n.label}
                aria-current={isActive(n.id) ? "page" : undefined}
                onClick={() => setCurrent(n.id)}
              >
                <span className={styles.icon}>{n.icon}</span>
                <span className={styles.label}>{n.label}</span>
              </button>
            ),
          )}
        </nav>
        <button
          type="button"
          className={`${styles.item} ${styles.logout}`}
          aria-label="Log out"
          disabled={!authConfigured}
          title={authConfigured ? undefined : "Supabase Auth is not configured yet"}
          onClick={async () => {
            await supabaseBrowser().auth.signOut();
            router.push("/");
            router.refresh();
          }}
        >
          <span className={styles.icon}>{icons.logout}</span>
          <span className={styles.label}>Log out</span>
        </button>
      </div>
      <button
        ref={handle}
        type="button"
        className={styles.handle}
        aria-label={open ? "Hide the aside" : "Open the aside"}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {icons.chevron}
      </button>
    </aside>
  );
}
