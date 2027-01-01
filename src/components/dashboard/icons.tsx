import type { ReactNode } from "react";

// The dashboard's icons: hand-drawn lines on a 24 grid, in the same 1.8 stroke as the site's dock.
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
  projects: (
    <Svg>
      <path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />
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
  logout: (
    <Svg>
      <path d="M10 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H10" />
      <path d="M15 8l4 4-4 4M19 12H9.5" />
    </Svg>
  ),
  people: (
    <Svg>
      <circle cx="9" cy="8.5" r="3.5" />
      <path d="M2.8 19.5c.5-3.3 3-5.2 6.2-5.2s5.7 1.9 6.2 5.2M15.5 5.3a3.5 3.5 0 0 1 0 6.4M17.6 14.8c2 .7 3.3 2.3 3.6 4.7" />
    </Svg>
  ),
  layers: (
    <Svg>
      <path d="m12 3.5 8.5 4.6L12 12.7 3.5 8.1z" />
      <path d="m3.5 12.2 8.5 4.6 8.5-4.6M3.5 16.1l8.5 4.5 8.5-4.5" />
    </Svg>
  ),
  plus: (
    <Svg>
      <path d="M12 5v14M5 12h14" />
    </Svg>
  ),
  close: (
    <Svg>
      <path d="m6 6 12 12M18 6 6 18" />
    </Svg>
  ),
  check: (
    <Svg>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </Svg>
  ),
  more: (
    <Svg>
      <path d="M5.5 12h.01M12 12h.01M18.5 12h.01" strokeWidth="2.8" />
    </Svg>
  ),
  eye: (
    <Svg>
      <path d="M2.8 12S6 5.8 12 5.8 21.2 12 21.2 12 18 18.2 12 18.2 2.8 12 2.8 12z" />
      <circle cx="12" cy="12" r="2.8" />
    </Svg>
  ),
  edit: (
    <Svg>
      <path d="M4 20l.9-4.2L15.8 4.9a2 2 0 0 1 2.8 0l.5.5a2 2 0 0 1 0 2.8L8.2 19.1z" />
      <path d="m14 6.8 3.2 3.2" />
    </Svg>
  ),
  code: (
    <Svg>
      <path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.8 4.5l-3.6 15" />
    </Svg>
  ),
  trash: (
    <Svg>
      <path d="M4.5 6.5h15M9.5 6.5V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v1.5M6.5 6.5l.8 12a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9l.8-12M10.2 10.5v6M13.8 10.5v6" />
    </Svg>
  ),
  name: (
    <Svg>
      <path d="M5 7V5.5A1.5 1.5 0 0 1 6.5 4h11A1.5 1.5 0 0 1 19 5.5V7M12 4v16M9 20h6" />
    </Svg>
  ),
  image: (
    <Svg>
      <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
      <circle cx="8.8" cy="9.8" r="1.6" />
      <path d="m4 17 4.5-4 3.5 3 3.5-4 5 5" />
    </Svg>
  ),
  text: (
    <Svg>
      <path d="M4 6h16M4 10.7h16M4 15.3h16M4 20h9" />
    </Svg>
  ),
  alert: (
    <Svg>
      <path d="M12 4.5 21 19.5H3z" />
      <path d="M12 10.2v3.6M12 16.4h.01" />
    </Svg>
  ),
  bulb: (
    <Svg>
      <path d="M12 3.5a6 6 0 0 0-3.2 11.1l.7.4v2h5v-2l.7-.4A6 6 0 0 0 12 3.5z" />
      <path d="M9.5 20.5h5" />
    </Svg>
  ),
  link: (
    <Svg>
      <path d="M10 14a4 4 0 0 0 5.7 0l3.1-3.1a4 4 0 0 0-5.7-5.7L12 6.3" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3.1 3.1a4 4 0 0 0 5.7 5.7l1.1-1.1" />
    </Svg>
  ),
  globe: (
    <Svg>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.4 2.3 3.6 5.2 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.2-3.6-8.5S9.6 5.8 12 3.5z" />
    </Svg>
  ),
  download: (
    <Svg>
      <path d="M12 4.5v11M7.5 11.3l4.5 4.5 4.5-4.5M4.5 15.5v2.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-2.5" />
    </Svg>
  ),
  upload: (
    <Svg>
      <path d="M12 15.5V4.5M7.5 8.7 12 4.2l4.5 4.5M4.5 15.5v2.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-2.5" />
    </Svg>
  ),
};
