import type { ReactNode } from "react";
import type { ProjectCategory } from "@/lib/projects/schema";

const CATEGORY_SHAPES: Record<ProjectCategory, ReactNode> = {
  web: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17" />
      <path d="M12 3.5c2.3 2.3 3.5 5.2 3.5 8.5s-1.2 6.2-3.5 8.5c-2.3-2.3-3.5-5.2-3.5-8.5s1.2-6.2 3.5-8.5Z" />
    </>
  ),
  mobile: (
    <>
      <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
      <path d="M10.5 5.5h3" />
      <path d="M11 18.5h2" />
    </>
  ),
  "open-source": (
    <>
      <path d="M8.5 7.5 4 12l4.5 4.5" />
      <path d="M15.5 7.5 20 12l-4.5 4.5" />
      <path d="M13.5 5l-3 14" />
    </>
  ),
  tool: (
    <path d="M14.6 4.4a4.2 4.2 0 0 0-5.5 5.5L4.3 14.7a1.7 1.7 0 0 0 2.4 2.4l4.8-4.8a4.2 4.2 0 0 0 5.5-5.5l-2.7 2.7-2.6-2.6 2.9-2.5Z" />
  ),
};

type IconProps = { className?: string };

/**
 * A project's category as a line icon: globe (web), phone (mobile), code
 * (open-source), wrench (tool). Decorative - the category is always written
 * next to it - so it is hidden from assistive tech.
 */
export function ProjectIcon({ category, className }: IconProps & { category: ProjectCategory }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {CATEGORY_SHAPES[category]}
    </svg>
  );
}

/** The eye beside a view count. */
export function EyeIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

/** The magnifier in the projects search field. */
export function SearchIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5" />
    </svg>
  );
}
