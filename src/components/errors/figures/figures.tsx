"use client";

import type { ReactNode, Ref } from "react";
import { box, iso, planeMatrix } from "@/lib/iso";
import {
  clamp01,
  hash,
  place,
  smooth,
  useFigure,
  type Parts,
} from "./useFigure";
import styles from "./figures.module.css";

/**
 * The error pages' own figures, drawn in hairline's manner (thin isometric lines on filled plates) because each shows what
 * its error looks like in motion, and the library's figures only answer the pointer. Every one is a function of time.
 */

const S = 16;
const I = (x: number, y: number, z: number) => iso(x, y, z, S);

function Frame({
  svgRef,
  label,
  children,
}: {
  svgRef: Ref<SVGSVGElement>;
  label: string;
  children: ReactNode;
}) {
  return (
    <svg
      ref={svgRef}
      className={styles.fig}
      viewBox="0 0 400 320"
      role="img"
      aria-label={label}
    >
      <g transform="translate(200 220)">{children}</g>
    </svg>
  );
}

function Box({
  x,
  y,
  z,
  w,
  d,
  h,
  className,
}: {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
  className?: string;
}) {
  const b = box(x, y, z, w, d, h, S);
  return (
    <>
      <polygon points={b.left} className={className} />
      <polygon points={b.right} className={`shade ${className ?? ""}`} />
      <polygon points={b.top} className={className} />
    </>
  );
}

const ease = (n: number) => 1 - Math.pow(1 - clamp01(n), 3);
const decay = (age: number, life: number, freq: number) =>
  age < 0 || age > life ? 0 : Math.sin(age * freq) * (1 - age / life) ** 2;

/* ---------------------------------------------------------------- 400: a request that is turned away */

const BAR_LEN = [8, 6.2, 8.6, 5, 7.4, 8.2, 4.4, 7, 6];
const BAR_SKEW = [-1.2, 0.8, -0.4, 1.4, -1, 0.5, 1.2, -0.7, 0.3];

function rejectedTick(t: number, p: Parts) {
  const T = 6;
  const c = t % T;
  // The sheet of crooked lines is checked top to bottom; each line is bounced back and stays crooked.
  BAR_LEN.forEach((_, i) => {
    const at = 0.9 + i * 0.16;
    const shake = decay(c - at, 0.6, 46) * 0.45;
    const lift = Math.max(0, decay(c - at, 0.35, 9)) * 0.5;
    const [dx, dy] = iso(BAR_SKEW[i] + shake, 0, 0, S);
    place(p[`bar${i}`], dx, dy - lift * S);
  });
  const scan = clamp01((c - 0.8) / 1.5);
  const [sx, sy] = I(0, -4.3 + scan * 8.6, 1.4);
  place(p.scan, sx, sy);
  if (p.scan) p.scan.style.opacity = c > 0.8 && c < 2.4 ? "1" : "0";
  // At the end the whole sheet is thrown back.
  const k = decay(c - 2.3, 0.9, 38) * 5;
  place(p.sheet, k, 0);
}

export function Rejected({ label }: { label: string }) {
  const ref = useFigure(rejectedTick, 1.5);
  return (
    <Frame svgRef={ref} label={label}>
      <g data-p="sheet">
        <Box x={-6} y={-5} z={0} w={12} d={10} h={0.7} />
        {BAR_LEN.map((len, i) => (
          <g key={i} data-p={`bar${i}`}>
            <Box
              x={-4.8}
              y={-4.1 + i * 0.92}
              z={0.7}
              w={len}
              d={0.46}
              h={0.35}
            />
          </g>
        ))}
        <g data-p="scan" style={{ opacity: 0 }}>
          <line
            x1={I(-5.4, 0, 0)[0]}
            y1={I(-5.4, 0, 0)[1]}
            x2={I(5.4, 0, 0)[0]}
            y2={I(5.4, 0, 0)[1]}
            className="mid bare"
          />
        </g>
      </g>
    </Frame>
  );
}

/* ---------------------------------------------------------------- 401: a lock that stays locked, a key that is not enough */

function lockedTick(t: number, p: Parts) {
  const T = 4.6;
  const c = t % T;
  // The key comes in, presses at the keyhole, and is refused: the shackle jerks and rattles, the key recoils.
  const approach = ease(c / 0.9);
  const press = c > 0.9 && c < 1.15 ? 1 : 0;
  const recoil = c >= 1.15 ? ease((c - 1.15) / 0.8) : 0;
  const bob = Math.sin(t * 2.2) * 2.5;
  const kx = 164 - 56 * approach + 8 * press + 46 * recoil;
  const ky = -44 + 26 * approach - 10 * recoil + bob * (1 - approach);
  place(p.key, kx, ky, -8 * approach * (1 - recoil));
  const jerk = c > 1.15 ? decay(c - 1.15, 1.4, 22) : 0;
  place(p.shackle, 0, -Math.abs(jerk) * 9, jerk * 3);
  place(p.body, jerk * 1.2, 0);
}

export function Locked({ label }: { label: string }) {
  const ref = useFigure(lockedTick, 4);
  const [ox, oy] = I(3, 0, 2.7);
  const m = planeMatrix("yz", S);
  return (
    <Frame svgRef={ref} label={label}>
      <g data-p="shackle">
        <path d="M-25,-78 V-128 A25,25 0 0 1 25,-128 V-78" className="bare" />
        <path d="M-15,-78 V-128 A15,15 0 0 1 15,-128 V-78" className="bare" />
      </g>
      <g data-p="body">
        <Box x={-3} y={-2} z={0} w={6} d={4} h={5} />
        <g transform={`matrix(${m[0]} ${m[1]} ${m[2]} ${m[3]} ${ox} ${oy})`}>
          <circle cx={0} cy={0.35} r={0.42} className="mid" />
          <polygon
            points="-0.16,0.2 0.16,0.2 0.3,-0.95 -0.3,-0.95"
            className="mid"
          />
        </g>
      </g>
      <g data-p="key">
        <g transform="scale(1.35)">
          <circle cx={0} cy={0} r={9} />
          <circle cx={0} cy={0} r={3.2} className="mid" />
          <line x1={-9} y1={0} x2={-46} y2={0} className="bare" />
          <polyline points="-46,0 -46,9 -41,9 -41,0" className="bare" />
          <polyline points="-33,0 -33,7 -28,7 -28,0" className="bare" />
        </g>
      </g>
    </Frame>
  );
}

/* ---------------------------------------------------------------- 403: a vault that will not open for you */

const BOLTS = [2.1, 4.5, 6.9];

function vaultTick(t: number, p: Parts) {
  const T = 6;
  const c = t % T;
  // The dial spins up and clicks into place; the bolts start to draw back, then slam home, and the whole door shudders: no.
  const spin =
    c < 1.7 ? ease(c / 1.7) * 700 : 700 + decay(c - 1.7, 0.5, 30) * 8;
  p.dial?.setAttribute("transform", `rotate(${spin.toFixed(1)} 0 4.5)`);
  const draw =
    c > 1.9 && c < 2.7
      ? smooth((c - 1.9) / 0.5) * (c < 2.4 ? 1 : 1 - smooth((c - 2.4) / 0.3))
      : 0;
  BOLTS.forEach((_, i) => place(p[`bolt${i}`], -draw * 0.55, 0));
  const shake = decay(c - 2.7, 1.1, 34) * 5;
  place(p.vault, shake, 0);
}

export function Refusing({ label }: { label: string }) {
  const ref = useFigure(vaultTick, 1);
  const [ox, oy] = I(0, 2.5, 0);
  const m = planeMatrix("xz", S);
  return (
    <Frame svgRef={ref} label={label}>
      <g data-p="vault">
        <Box x={-5} y={-2.5} z={0} w={10} d={5} h={9} />
        <g transform={`matrix(${m[0]} ${m[1]} ${m[2]} ${m[3]} ${ox} ${oy})`}>
          <rect x={-4.3} y={0.7} width={8.6} height={7.6} rx={0.6} />
          <circle cx={0} cy={4.5} r={2.9} className="mid" />
          <g data-p="dial">
            <circle cx={0} cy={4.5} r={1.9} />
            {Array.from({ length: 12 }, (_, i) => {
              const a = (i / 12) * Math.PI * 2;
              return (
                <line
                  key={i}
                  x1={Math.sin(a) * 1.9}
                  y1={4.5 + Math.cos(a) * 1.9}
                  x2={Math.sin(a) * 2.45}
                  y2={4.5 + Math.cos(a) * 2.45}
                  className="bare mid"
                />
              );
            })}
            <line x1={0} y1={4.5} x2={0} y2={6.2} className="bare ink" />
          </g>
          {BOLTS.map((v, i) => (
            <g key={i} data-p={`bolt${i}`}>
              <rect x={3.6} y={v - 0.28} width={1.7} height={0.56} rx={0.2} />
            </g>
          ))}
        </g>
      </g>
    </Frame>
  );
}

/* ---------------------------------------------------------------- 429: keys hammered faster and faster, then jammed */

const COLS = 11;
const ROWS = 4;

function mashTick(t: number, p: Parts) {
  const T = 6;
  const cycle = Math.floor(t / T);
  const c = t % T;
  const phi = c < 3 ? 3 * c + 1.5 * c * c : 22.5; // keys per second ramps up
  const slice = Math.floor(phi);
  const frac = phi - slice;
  for (let r = 0; r < ROWS; r++) {
    for (let k = 0; k < COLS; k++) {
      const i = r * COLS + k;
      let amount = 0;
      if (c < 3)
        amount =
          hash(i, slice + cycle * 97) > 0.58
            ? Math.sin(Math.PI * frac) ** 0.6
            : 0;
      else if (c < 4.3) amount = 1 - 0.07 * (1 + Math.sin(c * 40 + i));
      else amount = Math.max(0, 1 - (c - 4.3) * 4) * hash(i, 3);
      place(p[`key${i}`], 0, amount * 0.42 * S);
    }
  }
}

export function Mashing({ label }: { label: string }) {
  const ref = useFigure(mashTick, 3.4);
  return (
    <Frame svgRef={ref} label={label}>
      <Box x={-6.3} y={-2.6} z={0} w={12.6} d={5.2} h={0.7} />
      {Array.from({ length: ROWS }, (_, r) =>
        Array.from({ length: COLS }, (_, k) => (
          <g key={`${r}-${k}`} data-p={`key${r * COLS + k}`}>
            <Box
              x={-5.7 + k * 1.1}
              y={-2 + r * 1.1}
              z={0.7}
              w={0.88}
              d={0.88}
              h={0.6}
            />
          </g>
        )),
      )}
    </Frame>
  );
}

/* ---------------------------------------------------------------- 503: a router restarting */

const ANT_X = [-3.6, -1.2, 1.2, 3.6];

function routerTick(t: number, p: Parts) {
  const T = 7;
  const c = t % T;
  // Antennas stand, sag one after another while the box reboots, and come back up; the lights chase, the ring turns.
  ANT_X.forEach((x, i) => {
    const down =
      smooth((c - 1.2 - i * 0.25) / 0.9) *
      (1 - smooth((c - 4.2 - i * 0.25) / 0.9));
    const a = down * 1.15 + Math.sin(t * 1.6 + i) * 0.03;
    const [bx, by] = I(x, -2.4, 1.7);
    const [ex, ey] = [
      bx +
        Math.sin(a) * 0 +
        iso(0, -Math.sin(a) * 6.2, Math.cos(a) * 6.2, S)[0],
      by + iso(0, -Math.sin(a) * 6.2, Math.cos(a) * 6.2, S)[1],
    ];
    const line = p[`ant${i}`];
    line?.setAttribute("x2", ex.toFixed(2));
    line?.setAttribute("y2", ey.toFixed(2));
    const tip = p[`tip${i}`];
    tip?.setAttribute("cx", ex.toFixed(2));
    tip?.setAttribute("cy", ey.toFixed(2));
  });
  for (let i = 0; i < 5; i++) {
    const on =
      c > 4.4
        ? Math.max(0, Math.sin(t * 7 - i * 1.1))
        : c > 1.8 && c < 4.2
          ? 0
          : 0.35 + 0.65 * (Math.sin(t * 3 + i) > 0.7 ? 1 : 0);
    if (p[`led${i}`]) p[`led${i}`].style.opacity = String(0.12 + 0.88 * on);
  }
  const ring = p.ring;
  ring?.setAttribute("transform", `rotate(${(t * 230).toFixed(1)} 0 -170)`);
  if (ring) ring.style.opacity = c > 1 && c < 5 ? "1" : "0.25";
}

export function Restarting({ label }: { label: string }) {
  const ref = useFigure(routerTick, 0);
  return (
    <Frame svgRef={ref} label={label}>
      {ANT_X.map((x, i) => {
        const [bx, by] = I(x, -2.4, 1.7);
        const [ex, ey] = I(x, -2.4, 7.9);
        return (
          <g key={i}>
            <line
              data-p={`ant${i}`}
              x1={bx}
              y1={by}
              x2={ex}
              y2={ey}
              className="bare"
            />
            <circle data-p={`tip${i}`} cx={ex} cy={ey} r={2.6} />
          </g>
        );
      })}
      <Box x={-5.4} y={-3} z={0} w={10.8} d={6} h={1.7} />
      {Array.from({ length: 5 }, (_, i) => {
        const [cx, cy] = I(-3.4 + i * 1.5, 3, 0.85);
        return (
          <circle
            key={i}
            data-p={`led${i}`}
            cx={cx}
            cy={cy}
            r={2.6}
            className="ink"
          />
        );
      })}
      <g data-p="ring">
        <circle
          cx={0}
          cy={-190}
          r={15}
          className="bare mid"
          strokeDasharray="22 14"
        />
      </g>
    </Frame>
  );
}

/* ---------------------------------------------------------------- 504: a signal sent, and nothing ever answers */

function arc(cx: number, cy: number, r: number, mid: number, spread: number) {
  let d = "";
  for (let i = 0; i <= 14; i++) {
    const a = mid - spread + (2 * spread * i) / 14;
    d += `${i === 0 ? "M" : "L"}${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)} `;
  }
  return d.trim();
}

const DISH: [number, number] = [0, -92];

function signalTick(t: number, p: Parts) {
  // The dish swings to find something and sends out waves. They fade long before they would reach anything.
  const aim = Math.sin(t * 0.7) * 16;
  place(p.dish, DISH[0], DISH[1], aim - 20);
  const dir = ((aim - 20) * Math.PI) / 180;
  for (let j = 0; j < 3; j++) {
    const ph = ((((t - j * 0.75) % 2.25) + 2.25) % 2.25) / 2.25;
    const el = p[`wave${j}`];
    el?.setAttribute("d", arc(DISH[0], DISH[1], 38 + ph * 130, dir, 0.55));
    if (el) el.style.opacity = String(Math.max(0, 1 - ph) ** 1.4);
  }
  for (let i = 0; i < 3; i++) {
    const el = p[`dot${i}`];
    if (el)
      el.style.opacity = String(
        0.15 + 0.85 * Math.max(0, Math.sin(t * 3 - i * 0.9)),
      );
  }
}

export function Signal({ label }: { label: string }) {
  const ref = useFigure(signalTick, 0.6);
  return (
    <Frame svgRef={ref} label={label}>
      {/* a far mast the waves never reach */}
      <line x1={150} y1={-36} x2={150} y2={-84} className="bare fine" />
      <line x1={140} y1={-70} x2={160} y2={-70} className="bare fine" />
      <line x1={144} y1={-80} x2={156} y2={-80} className="bare fine" />
      {[0, 1, 2].map((j) => (
        <path
          key={j}
          data-p={`wave${j}`}
          d="M0 0"
          className="bare mid"
          style={{ opacity: 0 }}
        />
      ))}
      <Box x={-3.4} y={-3.4} z={0} w={6.8} d={6.8} h={1} />
      <Box x={-0.7} y={-0.7} z={1} w={1.4} d={1.4} h={4.3} />
      <g data-p="dish">
        <ellipse cx={0} cy={0} rx={13} ry={36} />
        <ellipse cx={0} cy={0} rx={6.5} ry={21} className="bare fine" />
        <line x1={0} y1={0} x2={30} y2={0} className="bare mid" />
        <circle cx={30} cy={0} r={2.6} />
      </g>
      {[0, 1, 2].map((i) => (
        <circle
          key={i}
          data-p={`dot${i}`}
          cx={-44 + i * 11}
          cy={-150}
          r={2.8}
          className="ink"
        />
      ))}
    </Frame>
  );
}
