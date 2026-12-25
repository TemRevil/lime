/**
 * A hand-drawn arrow with a loop in it, as SVG path data for a box of a given size: it leaves from the box's start edge
 * and lands on the far edge at `land` ("across"), or at the top, coming back over where it left ("up"). The loop keeps
 * its shape whatever the distance; only the line after it gets longer.
 */
export type ArrowWay = "across" | "up";

type Point = { x: number; y: number };

const MIN_WIDTH = 70;
const MIN_HEIGHT = 44;
const f = (n: number) => Math.round(n * 10) / 10;
const list = (...points: Point[]) => points.map((q) => `${f(q.x)} ${f(q.y)}`).join(", ");

export function loopArrow(way: ArrowWay, w: number, h: number, land = h * 0.46): { shaft: string; head: string } | null {
  if (w < MIN_WIDTH || h < MIN_HEIGHT) return null;
  const across = way === "across";
  const r = Math.min(h * 0.16, w * 0.12);
  // Points around the loop, from where it is entered: a leaning, handwritten loop, narrower than it is tall.
  const x = across ? Math.min(w * 0.34, h * 1.25) : w * 0.3;
  const y = across ? h * 0.78 : h * 0.92;
  const at = (dx: number, dy: number): Point => ({ x: x + dx * r, y: y + dy * r });

  const out = at(2.2, -0.35);
  const tip: Point = across ? { x: w, y: land } : { x: w * 0.42, y: 6 };
  const rest = w - out.x;
  // The last bend before the tip sets the direction it lands in.
  const bend: Point = across ? { x: w - Math.max(26, rest * 0.4), y: land - Math.min(h * 0.32, rest * 0.16) } : { x: w * 0.98, y: h * 0.26 };
  const away: Point = across ? { x: out.x + rest * 0.3, y: out.y - r * 0.7 } : { x: w * 0.98, y: out.y - r * 0.5 };

  const shaft = [
    `M ${list({ x: 2, y: y - r * 0.9 })}`,
    `C ${list({ x: x * 0.4, y: y + r * 0.35 }, at(1.35, 0.55), at(1.3, -1.25))}`,
    `C ${list(at(1.25, -2.2), at(0.6, -2.7), at(0, -2.45))}`,
    `C ${list(at(-0.75, -2.1), at(-0.75, -1.1), at(-0.15, -0.55))}`,
    `C ${list(at(0.4, -0.05), at(1.4, -0.1), out)}`,
    `C ${list(away, bend, tip)}`,
  ].join(" ");

  const a = Math.atan2(tip.y - bend.y, tip.x - bend.x);
  const size = Math.min(22, h * 0.21);
  const barb = (turn: number) => ({ x: tip.x + Math.cos(a + turn) * size, y: tip.y + Math.sin(a + turn) * size });
  return { shaft, head: `M ${list(barb(Math.PI - 0.62))} L ${list(tip)} L ${list(barb(Math.PI + 0.55))}` };
}
