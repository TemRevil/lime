import { describe, expect, it } from "vitest";
import { fieldSlots, floatMotion, stackMark } from "./stackField";

describe("stackMark", () => {
  it("gives each stack item its brand logo", () => {
    expect(stackMark("React")).toEqual({ kind: "logo", src: "/stack/react.svg" });
    expect(stackMark("Next.js")).toEqual({ kind: "logo", src: "/stack/nextjs.svg" });
    expect(stackMark("CSS")).toEqual({ kind: "logo", src: "/stack/css.svg" });
    expect(stackMark("Node.js")).toEqual({ kind: "logo", src: "/stack/nodejs.svg" });
    expect(stackMark("PostgreSQL")).toEqual({ kind: "logo", src: "/stack/postgresql.svg" });
  });

  it("reads names loosely: case and spaces do not matter", () => {
    expect(stackMark("  typescript ")).toEqual(stackMark("TypeScript"));
    expect(stackMark("Postgres")).toEqual(stackMark("PostgreSQL"));
  });

  it("draws REST as its braces mark, since it has no logo", () => {
    expect(stackMark("REST")).toEqual({ kind: "text", text: "{REST}" });
  });

  it("falls back to the name itself for an item with no logo, so a new row still shows", () => {
    expect(stackMark("Rust")).toEqual({ kind: "text", text: "Rust" });
  });
});

describe("fieldSlots", () => {
  it("places twelve items where the design puts them, React first", () => {
    const slots = fieldSlots(12, "wide");
    expect(slots).toHaveLength(12);
    expect(slots[0]).toMatchObject({ x: 29.3, y: 36.6 });
    expect(slots[11]).toMatchObject({ x: 69.4, y: 72.7 });
  });

  it("is the same every time", () => {
    expect(fieldSlots(17, "wide")).toEqual(fieldSlots(17, "wide"));
    expect(fieldSlots(9, "narrow")).toEqual(fieldSlots(9, "narrow"));
  });

  for (const layout of ["wide", "narrow"] as const) {
    for (const n of [1, 5, 12, 13, 20]) {
      it(`${layout}: ${n} items stay inside the field and never sit on each other`, () => {
        const slots = fieldSlots(n, layout);
        expect(slots).toHaveLength(n);
        for (const s of slots) {
          expect(s.x).toBeGreaterThanOrEqual(8);
          expect(s.x).toBeLessThanOrEqual(92);
          expect(s.y).toBeGreaterThanOrEqual(layout === "wide" ? 30 : 4);
          expect(s.y).toBeLessThanOrEqual(layout === "wide" ? 82 : 96);
        }
        for (let i = 0; i < n; i++) {
          for (let j = i + 1; j < n; j++) {
            const apart = Math.abs(slots[i].x - slots[j].x) >= 9 || Math.abs(slots[i].y - slots[j].y) >= 9;
            expect(apart, `slots ${i} and ${j} overlap`).toBe(true);
          }
        }
      });
    }
  }

  it("narrow: three columns, so a phone shows every logo at a readable size", () => {
    const xs = new Set(fieldSlots(12, "narrow").map((s) => Math.round(s.x / 10)));
    expect(xs.size).toBe(3);
  });
});

describe("floatMotion", () => {
  it("drifts slowly and gently, each logo out of step with the others", () => {
    const all = Array.from({ length: 12 }, (_, i) => floatMotion(i));
    for (const m of all) {
      expect(m.duration).toBeGreaterThanOrEqual(5);
      expect(m.duration).toBeLessThanOrEqual(9);
      expect(m.delay).toBeLessThanOrEqual(0);
      expect(m.rise).toBeGreaterThanOrEqual(6);
      expect(m.rise).toBeLessThanOrEqual(14);
      expect(Math.abs(m.sway)).toBeLessThanOrEqual(3);
    }
    expect(new Set(all.map((m) => m.delay)).size).toBe(12);
    expect(floatMotion(3)).toEqual(floatMotion(3));
  });
});
