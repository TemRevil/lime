import type { ReactNode } from "react";

// The tags page's own glyphs, drawn on the same 24 grid and 1.8 stroke as the dock and aside.
function Svg({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/** The label shape with its hole - the same tag the aside's Tags entry uses. */
export function TagIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <path d="M3.5 12.2V5.5a2 2 0 0 1 2-2h6.7l8.3 8.3a2 2 0 0 1 0 2.8l-6.7 6.7a2 2 0 0 1-2.8 0z" />
      <circle cx="8" cy="8" r="1.2" />
    </Svg>
  );
}

export function PlusIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <path d="M12 5v14M5 12h14" />
    </Svg>
  );
}

/** Two people, for the Contributors tab. */
export function UsersIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.5 20c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" />
      <path d="M15.5 5.2a3.2 3.2 0 0 1 0 5.9" />
      <path d="M17.5 15.3c1.8.5 3 2.1 3.3 4.7" />
    </Svg>
  );
}
