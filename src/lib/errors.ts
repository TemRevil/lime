import type { DoodleName } from "@/components/errors/doodles";

/** The hairline figures the error pages draw (components in `@lucasmarkes/hairline/react`). */
export type FigureName = "Padlock" | "Vault" | "Loupe" | "Slow" | "Exploded" | "Plug" | "Dish";

/** Each code has a page designed on its own; this names which. */
export type DesignName = "ruled" | "keyhole" | "stamp" | "void" | "trail" | "echo" | "shards" | "cable" | "wait" | "signal";

export type ErrorInfo = {
  code: number;
  /** Short label shown beside the number, e.g. "Not found". */
  label: string;
  title: string;
  /** The phrase of the title the brush goes under. */
  mark: string;
  text: string;
  design: DesignName;
  /** The hairline drawing, for the designs that have one. */
  figure?: FigureName;
  /** Accessible name of the drawing; present exactly when there is a drawing. */
  figureLabel?: string;
  /** Hand-drawn icons the design scatters, if any. */
  icons: readonly DoodleName[];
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
    mark: "did not make sense",
    text: "Something in the address or the form was not in a shape the site could read. Go back and try it again.",
    design: "ruled",
    icons: [],
  },
  401: {
    code: 401,
    label: "Sign in first",
    title: "This door needs a key",
    mark: "a key",
    text: "You have to sign in before you can see this page. Once you have, it will be right here.",
    design: "keyhole",
    figure: "Padlock",
    figureLabel: "A padlock with its shackle in",
    icons: ["key"],
  },
  403: {
    code: 403,
    label: "Forbidden",
    title: "This one is locked",
    mark: "locked",
    text: "You are signed in, but this page is not meant for you. If that seems wrong, write to me and I will have a look.",
    design: "stamp",
    figure: "Vault",
    figureLabel: "A vault door with a dial and three bolts",
    icons: [],
  },
  404: {
    code: 404,
    label: "Not found",
    title: "Nothing here but empty paper",
    mark: "empty paper",
    text: "The page you are looking for was moved, renamed, or never existed. The address may have a typo in it.",
    design: "void",
    figure: "Loupe",
    figureLabel: "A loupe over a blank ruled sheet",
    icons: ["ghost"],
  },
  408: {
    code: 408,
    label: "Request timeout",
    title: "That took too long",
    mark: "too long",
    text: "The request did not finish in time and was dropped. Your connection may be slow. Try again in a moment.",
    design: "trail",
    figure: "Slow",
    figureLabel: "Crates riding slowly through a gate",
    icons: [],
    again: "Try again",
  },
  429: {
    code: 429,
    label: "Too many requests",
    title: "Slow down a little",
    mark: "Slow down",
    text: "There have been too many requests in a short time. Wait a minute, then carry on.",
    design: "echo",
    icons: [],
    again: "Try again",
  },
  500: {
    code: 500,
    label: "Server error",
    title: "Something came apart",
    mark: "came apart",
    text: "An error on my side stopped this page from loading. It is not you. Try again, and if it keeps happening, let me know.",
    design: "shards",
    figure: "Exploded",
    figureLabel: "An app window taken apart into four layers",
    icons: ["warning", "bolt"],
    again: "Try again",
  },
  502: {
    code: 502,
    label: "Bad gateway",
    title: "The line dropped",
    mark: "dropped",
    text: "The server that should have answered sent back something broken. This usually passes by itself, so try again soon.",
    design: "cable",
    figure: "Plug",
    figureLabel: "A plug on its cord that stops short of the socket",
    icons: [],
    again: "Try again",
  },
  503: {
    code: 503,
    label: "Unavailable",
    title: "Back in a moment",
    mark: "a moment",
    text: "The site cannot load its content right now. It is probably being updated or restarted. Try again in a minute.",
    design: "wait",
    icons: [],
    again: "Try again",
  },
  504: {
    code: 504,
    label: "Gateway timeout",
    title: "No answer came back",
    mark: "No answer",
    text: "The server behind this page took too long to reply. Give it a moment and try again.",
    design: "signal",
    figure: "Dish",
    figureLabel: "A dish on a gimbal, aimed and waiting",
    icons: [],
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
