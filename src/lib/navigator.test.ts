import { describe, expect, it } from "vitest";
import { createStepGate, nextIndex } from "./navigator";

function setup(over: Partial<Parameters<typeof createStepGate>[0]> = {}) {
  let t = 0;
  const gate = createStepGate({ threshold: 100, timeoutMs: 2000, quietMs: 120, now: () => t, ...over });
  return {
    gate,
    advance: (ms: number) => {
      t += ms;
    },
    // a trackpad flick: n events 16 ms apart
    flick: (dy: number, n: number) => {
      const steps: number[] = [];
      for (let i = 0; i < n; i++) {
        steps.push(gate.push(dy));
        t += 16;
      }
      return steps;
    },
  };
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + Math.abs(b), 0);

describe("createStepGate", () => {
  it("turns a burst of 20 wheel events into exactly one step", () => {
    const { flick } = setup();
    const steps = flick(40, 20);
    expect(sum(steps)).toBe(1);
    expect(steps.find((s) => s !== 0)).toBe(1);
  });

  it("ignores deltas that never reach the threshold", () => {
    const { flick } = setup();
    expect(sum(flick(5, 10))).toBe(0);
  });

  it("steps backward for negative deltas", () => {
    const { flick } = setup();
    expect(flick(-60, 3).find((s) => s !== 0)).toBe(-1);
  });

  it("gives no second step while locked, even for a fresh gesture", () => {
    const { gate, advance } = setup();
    expect(gate.push(200)).toBe(1);
    advance(500); // quiet gap, but still inside the transition
    expect(gate.push(200)).toBe(0);
  });

  it("allows the next gesture after unlock() and a quiet gap", () => {
    const { gate, advance } = setup();
    expect(gate.push(200)).toBe(1);
    advance(1200);
    gate.unlock();
    expect(gate.push(200)).toBe(1);
  });

  it("does not treat the inertia tail of the same flick as a new gesture", () => {
    const { gate, advance } = setup();
    expect(gate.push(200)).toBe(1);
    // transition ends at 1200 ms, but wheel events keep arriving every 16 ms
    let steps = 0;
    for (let t = 0; t < 1400; t += 16) {
      advance(16);
      if (t === 1184) gate.unlock();
      steps += Math.abs(gate.push(150));
    }
    expect(steps).toBe(0);
  });

  it("frees input after timeoutMs even if unlock() is never called", () => {
    const { gate, advance } = setup();
    expect(gate.push(200)).toBe(1);
    advance(2100);
    expect(gate.push(200)).toBe(1);
  });
});

describe("nextIndex", () => {
  it("moves one section and stays inside 0..count-1", () => {
    expect(nextIndex(0, 1, 5)).toBe(1);
    expect(nextIndex(4, 1, 5)).toBe(4);
    expect(nextIndex(0, -1, 5)).toBe(0);
    expect(nextIndex(3, -1, 5)).toBe(2);
  });
});
