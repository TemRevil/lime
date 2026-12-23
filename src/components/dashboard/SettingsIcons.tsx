import type { ReactNode } from "react";

// The settings page's glyphs, drawn on the same 24 grid and 1.8 stroke as the dock and aside.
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

/** Horizontal sliders: the same settings mark the aside's Settings entry uses. */
export function SlidersIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <path d="M4 7h9M19 7h1M4 17h1M9 17h11" />
      <circle cx="16" cy="7" r="2.2" />
      <circle cx="7" cy="17" r="2.2" />
    </Svg>
  );
}

/** A gauge, for the Availability tab: where you sit between empty and full. */
export function GaugeIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <path d="M4 17a8 8 0 0 1 16 0" />
      <path d="M12 17l4-5.2" />
      <circle cx="12" cy="17" r="1.3" />
    </Svg>
  );
}

/** Angle brackets, for the Tech Stack tab. */
export function TechStackIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <path d="m9 7-5 5 5 5M15 7l5 5-5 5" />
    </Svg>
  );
}

/** A head and shoulders, for the Account tab. */
export function AccountIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <circle cx="12" cy="8" r="3.4" />
      <path d="M5 20c.8-3.6 3.5-5.6 7-5.6s6.2 2 7 5.6" />
    </Svg>
  );
}

/** The same calendar the aside's Calendar entry uses. */
export function CalendarIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M8 3v4M16 3v4M3.5 10h17" />
    </Svg>
  );
}

/** A plug, for the MCP tab. */
export function McpIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <path d="M9 3.5v4M15 3.5v4" />
      <path d="M6.5 7.5h11v3a5.5 5.5 0 0 1-11 0z" />
      <path d="M12 16v4.5" />
    </Svg>
  );
}

export function ClockIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </Svg>
  );
}

/** Two overlapping pages, for copy buttons. */
export function CopyIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h9" />
    </Svg>
  );
}

/** A tick, for the copied / connected states. */
export function CheckIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <path d="m4.5 12.5 5 5 10-11" />
    </Svg>
  );
}

export function ChevronDownIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <path d="m6.5 9.5 5.5 5.5 5.5-5.5" />
    </Svg>
  );
}
