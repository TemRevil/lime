/**
 * A flame drawn by hand in lead pencil, once for every frame: loose outlines gone over twice, scratches that run up with
 * the flame, and a crossing hatch where it is darkest. The core is left as bare paper, which is what makes it glow.
 * Pure maths, seeded, no DOM: `PencilFire.tsx` puts the strokes on a canvas.
 */
import { FRAMES } from "@/components/fire/frames";

/** Drawn on a clock of its own, like animation on paper: fifteen drawings a second. */
export const FIRE_FPS = 15;
export const FIRE_BOX = { width: 500, height: 690 };
/** A different set of scratches for this many times round, before a drawing comes back. */
const TAKES = 3;
export const FIRE_DRAWINGS = FRAMES.length * TAKES;

export type Point = [number, number];
/** One pull of the pencil. `dark` is how hard it is pressed, 0 to 1. */
export type PencilStroke = { points: Point[]; width: number; dark: number };

type Shape = { flame: Point[]; core: Point[]; sparks: Point[][]; folds: Point[][]; top: number; foot: number; sides: Point[] };

const points = (s: string): Point[] => (s ? s.split(" ").map((p) => p.split(",").map(Number) as Point) : []);
const shapes = (s: string): Point[][] => (s ? s.split("/").map(points) : []);
function rng(seed: number) {
  let a = (seed * 2654435761 + 1) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function inside([x, y]: Point, shape: readonly Point[]): boolean {
  let within = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const [xi, yi] = shape[i];
    const [xj, yj] = shape[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) within = !within;
  }
  return within;
}

/** The outermost left and right of a shape at a height. */
function across(shape: readonly Point[], y: number): [number, number] | null {
  let [left, right] = [Infinity, -Infinity];
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const [xi, yi] = shape[i];
    const [xj, yj] = shape[j];
    if (yi > y === yj > y) continue;
    const x = ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    left = Math.min(left, x);
    right = Math.max(right, x);
  }
  return right > left ? [left, right] : null;
}

/** Where the traced flame stands in its box. */
const FOOT = 672;
const MIDDLE = 256;

/** How finely the flame's sides are read, foot to tip. */
const LEVELS = 60;

/**
 * The flame's left and right at each height, evened out over its height: the sides jump where a tongue of fire splits off,
 * and scratches that followed them there would kink.
 */
function sidesOf(flame: Point[], top: number, foot: number): Point[] {
  const raw = Array.from({ length: LEVELS + 1 }, (_, i) => across(flame, foot - 1 - (i / LEVELS) * (foot - top - 2)) ?? [0, 0]);
  return raw.map((_, i) => {
    // Less and less toward the tip and the foot, where the sides really do close in.
    const reach = Math.min(9, i, LEVELS - i);
    let [left, right, sum] = [0, 0, 0];
    for (let k = -reach; k <= reach; k++) {
      const weight = 1 + reach - Math.abs(k);
      left += raw[i + k][0] * weight;
      right += raw[i + k][1] * weight;
      sum += weight;
    }
    return [left / sum, right / sum] as Point;
  });
}

/** The flame is drawn on a pose: slimmer than the traced one, and swaying, more toward the tip, once in a loop. */
function pose(frame: number) {
  const turn = (frame / FRAMES.length) * Math.PI * 2;
  return ([x, y]: Point): Point => {
    const up = Math.max(0, (FOOT - y) / FOOT);
    const slim = 0.94 - 0.16 * smooth(0.1, 0.75, up);
    const sway = 46 * up ** 1.5 * Math.sin(turn - up * 5.2);
    return [MIDDLE + (x - MIDDLE) * slim + sway, FOOT - (FOOT - y) * 1.06];
  };
}

const SHAPES: Shape[] = FRAMES.map((line, frame) => {
  const [a, b, sparks, folds] = line.split("|");
  const posed = (shape: Point[]) => shape.map(pose(frame));
  const flame = posed(points(a));
  const top = Math.min(...flame.map((p) => p[1]));
  const foot = Math.max(...flame.map((p) => p[1]));
  return { flame, core: posed(points(b)), sparks: shapes(sparks), folds: shapes(folds).map(posed), top, foot, sides: sidesOf(flame, top, foot) };
});

/** Runs of consecutive points that pass a test, as strokes of their own. */
function runs(line: Point[], keep: (p: Point) => boolean, least = 3): Point[][] {
  const out: Point[][] = [];
  let run: Point[] = [];
  for (const p of line) {
    if (keep(p)) run.push(p);
    else {
      if (run.length >= least) out.push(run);
      run = [];
    }
  }
  if (run.length >= least) out.push(run);
  return out;
}

/** Goes along an outline the way a hand does: in a few overlapping pulls, each a little off the line and off the last. */
function traced(shape: Point[], closed: boolean, off: number, pulls: number, rand: () => number): Point[][] {
  const n = shape.length;
  const size = closed ? n : n - 1;
  const start = closed ? Math.floor(rand() * n) : 0;
  return Array.from({ length: pulls }, (_, k) => {
    const from = Math.floor((k / pulls) * size) - (closed ? 1 : 0);
    const to = Math.ceil(((k + 1) / pulls) * size) + (closed ? 1 + Math.floor(rand() * 2) : 0);
    const [dx, dy, p, q] = [(rand() - 0.5) * off, (rand() - 0.5) * off, rand() * 6.28, rand() * 6.28];
    const line: Point[] = [];
    for (let i = from; i <= to; i++) {
      const at = closed ? shape[(((i + start) % n) + n) % n] : shape[Math.min(n - 1, Math.max(0, i))];
      line.push([at[0] + dx + Math.sin(i * 0.4 + p) * off * 0.4, at[1] + dy + Math.cos(i * 0.35 + q) * off * 0.4]);
    }
    return line;
  });
}

const drawn = new Map<number, PencilStroke[]>();

/** The strokes of one drawing, in the order they are made. Worked out once: they come round again every few seconds. */
export function drawFire(drawing: number): PencilStroke[] {
  const n = ((drawing % FIRE_DRAWINGS) + FIRE_DRAWINGS) % FIRE_DRAWINGS;
  let strokes = drawn.get(n);
  if (!strokes) drawn.set(n, (strokes = sketch(n)));
  return strokes;
}

function sketch(n: number): PencilStroke[] {
  const frame = n % FRAMES.length;
  const { flame, core, sparks, folds, top, foot, sides } = SHAPES[frame];
  const rand = rng(n + 1);
  const strokes: PencilStroke[] = [];

  // Scratches that run up with the flame. Each keeps its place from drawing to drawing and climbs a little every time,
  // so the eye sees them rise, not flicker.
  const lanes = rng(77);
  for (let i = 0; i < 190; i++) {
    const u = 0.015 + 0.97 * lanes();
    const length = 0.07 + 0.15 * lanes();
    const pace = lanes() < 0.5 ? 1 : 2;
    const from = ((lanes() + (n / FRAMES.length) * pace) % 1) * 1.1 - 0.08;
    const [sway, slant] = [(rand() - 0.5) * 10, (rand() - 0.5) * 12];
    const line: Point[] = [];
    for (let k = 0; k <= 7; k++) {
      const t = from + (length * k) / 7;
      if (t < 0.01 || t > 0.985) continue;
      const level = t * LEVELS;
      const [low, high] = [sides[Math.floor(level)], sides[Math.min(LEVELS, Math.floor(level) + 1)]];
      const part = level % 1;
      const left = low[0] + (high[0] - low[0]) * part;
      const right = low[1] + (high[1] - low[1]) * part;
      line.push([left + u * (right - left) + Math.sin((k / 7) * 3.14) * sway + (k / 7 - 0.5) * slant, foot - t * (foot - top)]);
    }
    const edge = Math.abs(u - 0.5) * 2;
    for (const run of runs(line, (p) => inside(p, flame) && !inside(p, core))) {
      const high = (foot - run[0][1]) / (foot - top);
      const dark = 0.24 + 0.34 * edge ** 2 + 0.5 * smooth(0.3, 0.85, high);
      strokes.push({ points: run, width: 3 + rand() * 2.4, dark: Math.min(0.92, dark * (0.7 + rand() * 0.6)) });
    }
  }

  // A hatch across them, darkest up the top flame and down the right side, where the light of the core does not reach.
  const slope = -0.95;
  for (let c = -420; c < 700; c += 12) {
    const b = c + (rand() - 0.5) * 9;
    const line: Point[] = [];
    for (let x = 20; x <= 480; x += 11) {
      const y = 690 + slope * x - b + Math.sin(x * 0.02 + b) * 4;
      line.push([x, y]);
    }
    const shaded = ([x, y]: Point) => {
      const high = (foot - y) / (foot - top);
      return Math.max(smooth(0.52, 0.8, high), smooth(330, 430, x) * 0.9) > 0.35 && inside([x, y], flame) && !inside([x, y], core);
    };
    for (const run of runs(line, shaded)) {
      const cut = Math.floor(rand() * 2);
      strokes.push({ points: run.slice(cut), width: 3.2 + rand() * 1.2, dark: 0.26 + rand() * 0.28 });
    }
  }

  // The core: a few light lines low down, or it would look cut out.
  for (let i = 0; i < 9; i++) {
    const u = 0.1 + 0.8 * lanes();
    const line: Point[] = [];
    for (let k = 0; k <= 6; k++) {
      const y = foot - 18 - k * (13 + 5 * u);
      const span = across(core, y);
      if (span) line.push([span[0] + u * (span[1] - span[0]) + (rand() - 0.5) * 4, y]);
    }
    if (line.length > 2) strokes.push({ points: line, width: 3, dark: 0.13 + rand() * 0.1 });
  }

  for (const line of traced(core, true, 5, 4, rand)) strokes.push({ points: line, width: 4, dark: 0.5 });
  for (const line of traced(core, true, 9, 3, rand)) strokes.push({ points: line, width: 3, dark: 0.24 });
  for (const fold of folds) for (const line of traced(fold, false, 5, 1, rand)) strokes.push({ points: line, width: 4.4, dark: 0.6 });
  for (const line of traced(flame, true, 5, 6, rand)) strokes.push({ points: line, width: 5.4, dark: 0.88 });
  for (const line of traced(flame, true, 11, 5, rand)) strokes.push({ points: line, width: 3.6, dark: 0.42 });
  for (const spark of sparks) {
    for (const line of traced(spark, true, 3, 2, rand)) strokes.push({ points: line, width: 4, dark: 0.8 });
  }
  return strokes;
}
