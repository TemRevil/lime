/** A year of work, day by day: the arithmetic behind the Developer section's graph and streak. Pure, no DOM. */
export type Day = { date: string; count: number };
export type Level = 0 | 1 | 2 | 3 | 4;

const DAY = 86_400_000;

/** Days in a row with work, up to today; a day that is not over yet does not break it. Dates are UTC, as the calendar's are. */
export function streakOf(days: readonly Day[], today: string): number {
  const counts = new Map(days.map((d) => [d.date, d.count]));
  let at = Date.parse(today);
  const worked = () => (counts.get(new Date(at).toISOString().slice(0, 10)) ?? 0) > 0;
  if (!worked()) at -= DAY;
  let streak = 0;
  for (; worked(); at -= DAY) streak++;
  return streak;
}

/**
 * How busy each day was among the days with work, in quarters. Not a share of the busiest day: one exceptional day would
 * wash out all the others.
 */
export function levelsOf(days: readonly Day[]): Level[] {
  const counts = days.map((d) => d.count).filter((n) => n > 0).sort((a, b) => a - b);
  const quarter = (q: number) => counts[Math.min(counts.length - 1, Math.floor(counts.length * q))];
  const steps = [quarter(0.25), quarter(0.5), quarter(0.75)];
  return days.map(({ count }) => (count <= 0 ? 0 : ((1 + steps.filter((s) => count > s).length) as Level)));
}

/** The row a year's first day stands in, Sunday at the top, and how many columns of weeks the year takes. */
export function yearShape(days: readonly Day[]): { offset: number; weeks: number } {
  const offset = days.length ? new Date(days[0].date).getUTCDay() : 0;
  return { offset, weeks: Math.ceil((offset + days.length) / 7) };
}

/** Each month's name goes over the week its first day is in. */
export function monthColumns(days: readonly Day[]): { date: string; week: number }[] {
  const { offset } = yearShape(days);
  return days.flatMap((d, i) => (d.date.endsWith("-01") ? [{ date: d.date, week: Math.floor((offset + i) / 7) }] : []));
}
