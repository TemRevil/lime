import type { FigureName } from "./errors";

/**
 * What a hand does to each drawing, so the drawing shows what its error looks like. Hairline's figures answer the pointer,
 * so each one is given a pointer that moves the way the error behaves: searching and finding nothing, hammering, trying a
 * lock and being refused. Coordinates are in the figure's own 400 x 320 space.
 */
export type Step =
  | { to: [number, number]; ms: number; hold?: number }
  | { leave: true; hold: number }
  | { orbit: { c: [number, number]; r: [number, number]; dps: number; until: (caption: string) => boolean; maxMs: number }; hold?: number };

export type Script = { steps: Step[]; intensity?: number };

/** The vault opens when the dial rests on 40 and is rounded to the nearest 10 when let go, so only let go well clear of it. */
export function vaultDone(caption: string): boolean {
  const m = /^dial (\d+)$/.exec(caption);
  if (!m) return false;
  const n = Number(m[1]);
  return Math.abs(n - 40) > 8;
}

const mash = (): Step[] => {
  // Hammering across the keys, faster each time.
  const out: Step[] = [];
  for (let i = 0; i < 36; i++) {
    const t = i / 35;
    const along = (Math.sin(i * 2.399) * 0.5 + 0.5) * 0.92 + 0.04;
    const x = 80 + along * 250;
    const y = 120 + along * 100 + (i % 2 === 0 ? -34 : 30);
    out.push({ to: [x, y], ms: Math.round(340 - 170 * t), hold: 0 });
  }
  out.push({ leave: true, hold: 1400 });
  return out;
};

const around = (c: [number, number], rx: number, ry: number, n: number, ms: number): Step[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return { to: [c[0] + Math.cos(a) * rx, c[1] + Math.sin(a) * ry] as [number, number], ms };
  });

export const SCRIPTS: Record<FigureName, Script> = {
  // 400: it cannot make sense of the request, so the hook whips about after a pointer that darts everywhere.
  Query: {
    steps: [
      { to: [110, 100], ms: 600, hold: 120 },
      { to: [300, 80], ms: 380 },
      { to: [170, 200], ms: 420, hold: 60 },
      { to: [270, 150], ms: 320 },
      { to: [120, 230], ms: 400 },
      { to: [250, 60], ms: 360, hold: 100 },
      { to: [200, 225], ms: 600, hold: 500 },
      { leave: true, hold: 1600 },
    ],
  },
  // 401: someone comes to the lock, and it lifts a little and drops back: it needs the key, not a nudge.
  Padlock: {
    steps: [
      { to: [335, 100], ms: 800, hold: 150 },
      { to: [270, 108], ms: 700, hold: 350 },
      { to: [392, 285], ms: 380, hold: 250 },
      { to: [285, 100], ms: 600, hold: 150 },
      { to: [392, 290], ms: 300 },
      { to: [260, 112], ms: 260, hold: 120 },
      { to: [392, 295], ms: 240, hold: 150 },
      { leave: true, hold: 2200 },
    ],
  },
  // 403: the dial is turned and turned, and never on the combination: the bolts stay shot.
  Vault: {
    steps: [
      { to: [178, 140], ms: 500 },
      { orbit: { c: [178, 174], r: [34, 26], dps: 150, until: vaultDone, maxMs: 14000 }, hold: 500 },
      { leave: true, hold: 3000 },
    ],
  },
  // 404: a loupe searched across the empty sheet, line by line, and nothing is under it.
  Loupe: {
    steps: [
      { to: [110, 165], ms: 700 },
      { to: [300, 125], ms: 1500 },
      { to: [300, 160], ms: 450 },
      { to: [120, 205], ms: 1500 },
      { to: [150, 225], ms: 500 },
      { to: [285, 190], ms: 1200, hold: 700 },
      { leave: true, hold: 1600 },
    ],
  },
  // 408: it takes so long that time itself crawls: the pointer rests on the belt and the crates barely move.
  Slow: {
    intensity: 1,
    steps: [
      { to: [120, 150], ms: 600 },
      { to: [250, 195], ms: 900, hold: 6500 },
      { leave: true, hold: 1600 },
    ],
  },
  // 429: keys hammered faster and faster.
  Keyboard: { steps: mash() },
  // 500: the page comes apart in the middle of being shown, and is slammed back together.
  Exploded: {
    intensity: 1,
    steps: [
      { to: [70, 235], ms: 400 },
      { to: [335, 235], ms: 1000, hold: 400 },
      { to: [335, 175], ms: 240 },
      { to: [335, 265], ms: 260 },
      { to: [335, 205], ms: 200, hold: 300 },
      { to: [70, 235], ms: 110 },
      { leave: true, hold: 1800 },
    ],
  },
  // 502: the plug is drawn toward the socket, stops short of it, and falls back.
  Plug: {
    steps: [
      { to: [262, 242], ms: 500, hold: 200 },
      { to: [150, 150], ms: 1900, hold: 700 },
      { leave: true, hold: 2000 },
    ],
  },
  // 503: the antennas sway this way and that, reaching for a signal while the box restarts.
  Router: {
    intensity: 1,
    steps: [...around([210, 120], 110, 70, 8, 760), { leave: true, hold: 1400 }],
  },
  // 504: the dish swings round and round looking for something to answer it, and never settles.
  Dish: {
    intensity: 1,
    steps: [
      { to: [90, 110], ms: 900 },
      { to: [310, 80], ms: 1300 },
      { to: [330, 170], ms: 500 },
      { to: [80, 170], ms: 1300 },
      { to: [200, 55], ms: 800, hold: 300 },
      { leave: true, hold: 2000 },
    ],
  },
};
