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
  /**
   * `interrupt` says a step in flight may be cut short: while locked, a deliberate flick the other way still counts;
   * more of the same direction never does.
   * `at` is when the event was made (`WheelEvent.timeStamp`), on the same clock as `now`. Gestures are judged by it,
   * not by when the event is handled: a busy page hands a flick over late and spaced out, and spacing measured on
   * arrival would split one flick into two steps.
   */
  push(deltaY: number, interrupt?: boolean, at?: number): -1 | 0 | 1;
  unlock(): void;
};

export function createStepGate({ threshold, timeoutMs, quietMs, now }: StepGateOptions): StepGate {
  let acc = 0;
  let locked = false;
  let lockedAt = 0;
  let lastEventAt = -Infinity;
  let armed = true;
  let lastDir: -1 | 1 = 1;
  let counter = 0;

  return {
    push(deltaY, interrupt = false, at) {
      const t = at ?? now();
      const gap = t - lastEventAt;
      lastEventAt = t;
      if (gap >= quietMs) counter = 0;

      if (locked && t - lockedAt >= timeoutMs) locked = false;
      if (locked) {
        if (!interrupt) return 0;
        // Only movement against the step's direction counts. More of the same direction (the flick's own inertia, or
        // a busy machine spacing the events out) must never chain into further steps.
        if (Math.sign(deltaY) === -lastDir) counter += deltaY;
        if (Math.abs(counter) < threshold) return 0;
        const dir = counter > 0 ? 1 : -1;
        counter = 0;
        acc = 0;
        lastDir = dir;
        lockedAt = t;
        armed = false;
        return dir;
      }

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
      counter = 0;
      lastDir = dir;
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

/** True while an inner card stack can still take this wheel before the section itself moves on. */
export function stackHasRoom(
  el: { scrollTop: number; scrollHeight: number; clientHeight: number },
  deltaY: number,
): boolean {
  const max = el.scrollHeight - el.clientHeight;
  if (deltaY > 0) return el.scrollTop < max - 1;
  if (deltaY < 0) return el.scrollTop > 1;
  return false;
}
