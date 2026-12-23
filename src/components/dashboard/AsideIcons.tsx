import type { ReactNode } from "react";

// Hand-drawn line icons on a 24 grid, in the same 1.8 stroke as the site's dock.
function Svg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

export const icons = {
  chevron: (
    <Svg>
      <path d="M14.5 6.5 9 12l5.5 5.5" />
    </Svg>
  ),
  sections: (
    <Svg>
      <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="2" />
    </Svg>
  ),
  projects: (
    <Svg>
      <path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />
    </Svg>
  ),
  tags: (
    <Svg>
      <path d="M3.5 12.2V5.5a2 2 0 0 1 2-2h6.7l8.3 8.3a2 2 0 0 1 0 2.8l-6.7 6.7a2 2 0 0 1-2.8 0z" />
      <circle cx="8" cy="8" r="1.2" />
    </Svg>
  ),
  settings: (
    <Svg>
      <path d="M4 7h9M19 7h1M4 17h1M9 17h11" />
      <circle cx="16" cy="7" r="2.2" />
      <circle cx="7" cy="17" r="2.2" />
    </Svg>
  ),
  calendar: (
    <Svg>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M8 3v4M16 3v4M3.5 10h17" />
    </Svg>
  ),
  audience: (
    <Svg>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </Svg>
  ),
  analytics: (
    <Svg>
      <path d="M4 20V10M10 20V4M16 20v-7M21 20H3" />
    </Svg>
  ),
};
