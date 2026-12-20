/**
 * The stack section as a field of floating brand logos: which mark each item gets, where it sits, and how it drifts.
 * Pure, so the layout is the same on the server, in the browser and in the water's snapshot.
 *
 * Logos live in `public/stack/`: devicon (MIT, https://github.com/devicons/devicon) for all but Node.js, whose
 * hexagon mark is Simple Icons' (CC0, https://simpleicons.org) in Node's own green.
 */

export type StackMark = { kind: "logo"; src: string } | { kind: "text"; text: string };

const LOGOS: Record<string, string> = {
  react: "react",
  "next.js": "nextjs",
  nextjs: "nextjs",
  next: "nextjs",
  typescript: "typescript",
  ts: "typescript",
  css: "css",
  css3: "css",
  "node.js": "nodejs",
  nodejs: "nodejs",
  node: "nodejs",
  postgresql: "postgresql",
  postgres: "postgresql",
  supabase: "supabase",
  git: "git",
  docker: "docker",
  playwright: "playwright",
  vercel: "vercel",
};

/** Marks drawn as type because the technology has no logo of its own. */
const TEXT_MARKS: Record<string, string> = { rest: "{REST}" };

export function stackMark(item: string): StackMark {
  const key = item.trim().toLowerCase();
  const logo = LOGOS[key];
  if (logo) return { kind: "logo", src: `/stack/${logo}.svg` };
  return { kind: "text", text: TEXT_MARKS[key] ?? item.trim() };
}

/** Centre of a logo, in percent of the field (x along the reading direction), and its resting tilt in degrees. */
export type Slot = { x: number; y: number; tilt: number };

/**
 * The design's twelve places, measured off the approved mockup (percent of the screen), in the order the items
 * come from the database: frontend, backend, tooling.
 */
const DESIGN: readonly Slot[] = [
  { x: 29.3, y: 36.6, tilt: 0 }, // React
  { x: 47.8, y: 35.7, tilt: 0 }, // Next.js
  { x: 65.5, y: 38.7, tilt: 9 }, // TypeScript
  { x: 17.6, y: 49.8, tilt: -4 }, // CSS
  { x: 35, y: 54.6, tilt: -8 }, // Node.js
  { x: 47.2, y: 60, tilt: 0 }, // PostgreSQL
  { x: 58.6, y: 54, tilt: 0 }, // Supabase
  { x: 77, y: 55.2, tilt: -6 }, // REST
  { x: 22.6, y: 71.1, tilt: 0 }, // Git
  { x: 38.2, y: 77, tilt: -6 }, // Docker
  { x: 55.7, y: 75.6, tilt: 0 }, // Playwright
  { x: 69.4, y: 72.7, tilt: 8 }, // Vercel
];

const round = (v: number) => Math.round(v * 10) / 10;

/**
 * Where `n` logos sit. `wide` is the stepped desktop screen, where the field is the whole section: up to twelve take
 * the design's places, more fall into a staggered grid over the same area. `narrow` is the phone, a field of its
 * own under the title: three staggered columns.
 */
export function fieldSlots(n: number, layout: "wide" | "narrow"): Slot[] {
  if (layout === "wide") {
    if (n <= DESIGN.length) return DESIGN.slice(0, n);
    const cols = Math.ceil(Math.sqrt(n * 2.2));
    const rows = Math.ceil(n / cols);
    const step = 70 / cols;
    return Array.from({ length: n }, (_, i) => {
      const r = Math.floor(i / cols);
      const c = i % cols;
      return {
        x: round(14 + (c + (r % 2) * 0.5) * step),
        y: round(rows === 1 ? 56 : 38 + (r * 38) / (rows - 1)),
        tilt: DESIGN[i % DESIGN.length].tilt,
      };
    });
  }
  const rows = Math.ceil(n / 3);
  return Array.from({ length: n }, (_, i) => {
    const r = Math.floor(i / 3);
    const c = i % 3;
    return {
      x: [20, 50, 80][c],
      y: round(((r + 0.5 + (c === 1 ? 0.3 : 0) - 0.15) / rows) * 100),
      tilt: DESIGN[i % DESIGN.length].tilt,
    };
  });
}

/** Seeded 0..1 noise, so every logo drifts its own way but the same way on every load. */
function noise(i: number, k: number): number {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** How one logo floats: seconds per rise and fall, where in that cycle it starts, pixels it rises, degrees it sways. */
export type FloatMotion = { duration: number; delay: number; rise: number; sway: number };

export function floatMotion(i: number): FloatMotion {
  const duration = Math.round((5 + 4 * noise(i, 1)) * 100) / 100;
  return {
    duration,
    // Negative, so each starts part-way through its own cycle instead of all leaving together.
    delay: -Math.round(noise(i, 2) * duration * 1000) / 1000,
    rise: Math.round((6 + 8 * noise(i, 3)) * 10) / 10,
    sway: Math.round((noise(i, 4) * 2 - 1) * 3 * 10) / 10,
  };
}
