/** "Just now", "3 h ago", "Nov 2, 2026": a short, readable age for a timestamp. */
export function timeAgo(iso: string, now: Date): string {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "";
  const seconds = Math.max(0, Math.round((now.getTime() - then) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} d ago`;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(then));
}

/**
 * The projects to show in a "top projects" list: most viewed first, ties by
 * title so the order never jumps between two reads, at most `limit`.
 */
export function topProjects<T extends { id: string; title: string }>(
  projects: readonly T[],
  views: Record<string, number>,
  limit = 5,
): T[] {
  return [...projects]
    .sort((a, b) => (views[b.id] ?? 0) - (views[a.id] ?? 0) || a.title.localeCompare(b.title))
    .slice(0, limit);
}
