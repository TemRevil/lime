export type Progress = { p: number; dir: 1 | -1; done?: boolean };

/**
 * One step of the wave's progress (0 = just dropped, 1 = gone). It advances with elapsed time alone, so the wave looks
 * the same on slow and fast devices, and `dir` -1 pulls it back the way it came from wherever it had got to.
 */
export function stepProgress(s: Progress, dtMs: number, ms: number): Progress {
  const p = Math.min(1, Math.max(0, s.p + (s.dir * Math.max(0, dtMs)) / ms));
  const done = s.dir === 1 ? p >= 1 : p <= 0;
  return { p, dir: s.dir, done };
}
