import type { DoodleName } from "@/components/errors/doodles";

/** The hairline figures the error pages draw (components in `@lucasmarkes/hairline/react`). */
export type FigureName = "Format" | "Padlock" | "Vault" | "Loupe" | "Slow" | "Keyboard" | "Exploded" | "Plug" | "Router" | "Dish";

export type ErrorInfo = {
  code: number;
  /** Short label shown beside the number, e.g. "Not found". */
  label: string;
  title: string;
  text: string;
  /** Accessible name of the drawing. */
  figureLabel: string;
  figure: FigureName;
  /** Three hand-drawn icons floating round the figure. */
  icons: readonly [DoodleName, DoodleName, DoodleName];
  /** Label of the retry button; absent where trying again cannot help. */
  again?: string;
};

/** Every code the pages cover, in order. */
export const ERROR_CODES = [400, 401, 403, 404, 408, 429, 500, 502, 503, 504] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export const ERRORS: Record<ErrorCode, ErrorInfo & { code: ErrorCode }> = {
  400: {
    code: 400,
    label: "Bad request",
    title: "That request did not make sense",
    text: "Something in the address or the form was not in a shape the site could read. Go back and try it again.",
    figureLabel: "Ten lines of text, some of them crooked",
    figure: "Format",
    icons: ["circle-alert", "link", "arrow-left"],
  },
  401: {
    code: 401,
    label: "Sign in first",
    title: "This door needs a key",
    text: "You have to sign in before you can see this page. Once you have, it will be right here.",
    figureLabel: "A padlock with its shackle in",
    figure: "Padlock",
    icons: ["key", "lock", "shield"],
  },
  403: {
    code: 403,
    label: "Forbidden",
    title: "This one is locked",
    text: "You are signed in, but this page is not meant for you. If that seems wrong, write to me and I will have a look.",
    figureLabel: "A vault door with a dial and three bolts",
    figure: "Vault",
    icons: ["ban", "lock", "eye-off"],
  },
  404: {
    code: 404,
    label: "Not found",
    title: "Nothing here but empty paper",
    text: "The page you are looking for was moved, renamed, or never existed. The address may have a typo in it.",
    figureLabel: "A loupe over a blank ruled sheet",
    figure: "Loupe",
    icons: ["search", "circle-question-mark", "ghost"],
  },
  408: {
    code: 408,
    label: "Request timeout",
    title: "That took too long",
    text: "The request did not finish in time and was dropped. Your connection may be slow. Try again in a moment.",
    figureLabel: "Crates riding slowly through a gate",
    figure: "Slow",
    icons: ["gauge", "clouds", "refresh-cw"],
    again: "Try again",
  },
  429: {
    code: 429,
    label: "Too many requests",
    title: "Slow down a little",
    text: "There have been too many requests in a short time. Wait a minute, then carry on.",
    figureLabel: "A block of keys being pressed",
    figure: "Keyboard",
    icons: ["bolt", "gauge", "frown"],
    again: "Try again",
  },
  500: {
    code: 500,
    label: "Server error",
    title: "Something came apart",
    text: "An error on my side stopped this page from loading. It is not you. Try again, and if it keeps happening, let me know.",
    figureLabel: "An app window taken apart into four layers",
    figure: "Exploded",
    icons: ["warning", "bolt", "frown"],
    again: "Try again",
  },
  502: {
    code: 502,
    label: "Bad gateway",
    title: "The line dropped",
    text: "The server that should have answered sent back something broken. This usually passes by itself, so try again soon.",
    figureLabel: "A plug on its cord that stops short of the socket",
    figure: "Plug",
    icons: ["link", "bolt", "clouds"],
    again: "Try again",
  },
  503: {
    code: 503,
    label: "Unavailable",
    title: "Back in a moment",
    text: "The site cannot load its content right now. It is probably being updated or restarted. Try again in a minute.",
    figureLabel: "A router with its antennas up",
    figure: "Router",
    icons: ["database", "clouds", "refresh-cw"],
    again: "Try again",
  },
  504: {
    code: 504,
    label: "Gateway timeout",
    title: "No answer came back",
    text: "The server behind this page took too long to reply. Give it a moment and try again.",
    figureLabel: "A dish on a gimbal, aimed and waiting",
    figure: "Dish",
    icons: ["gauge", "clouds", "mail"],
    again: "Try again",
  },
};

export function isErrorCode(value: string): boolean {
  return /^[1-5]\d\d$/.test(value) && (ERROR_CODES as readonly number[]).includes(Number(value));
}

/** The page for a URL segment such as "404", or null when it is not one we cover. */
export function errorFor(segment: string): ErrorInfo | null {
  return isErrorCode(segment) ? ERRORS[Number(segment) as ErrorCode] : null;
}
