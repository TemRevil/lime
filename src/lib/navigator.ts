export type StepGateOptions = {
  /** Summed wheel delta that counts as one deliberate step. */
  threshold: number;
  /** A lock always frees after this long, even if unlock() never comes (a transition that hangs must not trap the visitor). */
  timeoutMs: number;
  /** Wheel events closer together than this belong to one gesture, so a trackpad's inertia tail never starts a second step. */
  quietMs: number;
  now: () => number;
};

export type StepGate = {
  push(deltaY: number): -1 | 0 | 1;
  unlock(): void;
};

export function createStepGate({ threshold, timeoutMs, quietMs, now }: StepGateOptions): StepGate {
  let acc = 0;
  let locked = false;
  let lockedAt = 0;
  let lastEventAt = -Infinity;
  let armed = true;

  return {
    push(deltaY) {
      const t = now();
      const gap = t - lastEventAt;
      lastEventAt = t;

      if (locked && t - lockedAt >= timeoutMs) locked = false;
      if (locked) return 0;

      if (!armed) {
        if (gap < quietMs) return 0;
        armed = true;
        acc = 0;
      } else if (gap >= quietMs) {
        acc = 0;
      }

      acc += deltaY;
      if (Math.abs(acc) < threshold) return 0;

      const dir = acc > 0 ? 1 : -1;
      acc = 0;
      locked = true;
      lockedAt = t;
      armed = false;
      return dir;
    },
    unlock() {
      locked = false;
    },
  };
}

export function nextIndex(index: number, dir: -1 | 1, count: number): number {
  return Math.min(count - 1, Math.max(0, index + dir));
}
