import { describe, expect, it } from "vitest";
import { createStepGate, nextIndex, stackHasRoom } from "./navigator";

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

  it("judges a gesture by when its events were made, so a busy page delivering them late never makes a second step", () => {
    const { gate, advance } = setup();
    // One flick, 25 events made 4 ms apart. The page is busy: the first few arrive at once, the step runs and ends,
    // and the rest of the same flick trickle in afterwards, four per slow frame (150 ms apart).
    const made = Array.from({ length: 25 }, (_, i) => i * 4);
    const steps = made.slice(0, 5).map((at) => gate.push(50, false, at));
    advance(1600);
    gate.unlock();
    made.slice(5).forEach((at, i) => {
      if (i % 4 === 0) advance(150);
      steps.push(gate.push(50, false, at));
    });
    expect(sum(steps)).toBe(1);
  });

  it("frees input after timeoutMs even if unlock() is never called", () => {
    const { gate, advance } = setup();
    expect(gate.push(200)).toBe(1);
    advance(2100);
    expect(gate.push(200)).toBe(1);
  });
});

describe("createStepGate interruption", () => {
  it("lets a deliberate flick the other way through while locked, so a step can be cancelled halfway", () => {
    const { gate, advance } = setup();
    expect(gate.push(200)).toBe(1);
    advance(300);
    let got = 0;
    for (let i = 0; i < 6; i++) {
      got += gate.push(-40, true);
      advance(16);
    }
    expect(got).toBe(-1);
  });

  it("still ignores the inertia tail of the flick that started the step", () => {
    const { gate, advance } = setup();
    expect(gate.push(200)).toBe(1);
    let steps = 0;
    for (let i = 0; i < 40; i++) {
      advance(16);
      steps += Math.abs(gate.push(60, true));
    }
    expect(steps).toBe(0);
  });

  it("does not interrupt unless asked to", () => {
    const { gate, advance } = setup();
    expect(gate.push(200)).toBe(1);
    advance(300);
    expect(gate.push(-300, false)).toBe(0);
  });

  it("never chains more steps in the same direction while one is in flight, however the events are spaced", () => {
    const { gate, advance } = setup();
    expect(gate.push(200)).toBe(1);
    let steps = 0;
    for (let i = 0; i < 4; i++) {
      advance(400); // (inside the lock's 2 s timeout) a busy machine spacing a burst far apart
      steps += Math.abs(gate.push(200, true));
    }
    expect(steps).toBe(0);
  });

  it("a cancel's own inertia tail does not start another step", () => {
    const { gate, advance } = setup();
    expect(gate.push(200)).toBe(1);
    advance(300);
    expect(gate.push(-200, true)).toBe(-1);
    let steps = 0;
    for (let i = 0; i < 40; i++) {
      advance(16);
      steps += Math.abs(gate.push(-60, true));
    }
    expect(steps).toBe(0);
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

describe("stackHasRoom", () => {
  const stack = { scrollTop: 200, scrollHeight: 1200, clientHeight: 400 }; // 800px of travel

  it("takes the wheel while the card stack can still move that way", () => {
    expect(stackHasRoom(stack, 100)).toBe(true);
    expect(stackHasRoom(stack, -100)).toBe(true);
  });

  it("gives the wheel back to the section at either end", () => {
    expect(stackHasRoom({ ...stack, scrollTop: 0 }, -100)).toBe(false);
    expect(stackHasRoom({ ...stack, scrollTop: 800 }, 100)).toBe(false);
    expect(stackHasRoom({ ...stack, scrollTop: 799 }, 100)).toBe(false);
  });

  it("has no room when the element cannot scroll at all", () => {
    expect(stackHasRoom({ scrollTop: 0, scrollHeight: 400, clientHeight: 400 }, 100)).toBe(false);
    expect(stackHasRoom(stack, 0)).toBe(false);
  });
});
