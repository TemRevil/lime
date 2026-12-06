/** How the loader's word sits on the page. Shared by the SVG (CSS) and the canvas copy the water starts from, so they match. */
export const WORD_VW = 0.6;
export const WORD_MAX_PX = 520;
/** Pen thickness around each letter's outline, in the glyph coordinate space (font size = 100). */
export const STROKE = 1.6;

export const WORD_WIDTH_CSS = `min(${WORD_VW * 100}vw, ${WORD_MAX_PX}px)`;

export function wordWidth(viewportWidth: number): number {
  return Math.min(WORD_VW * viewportWidth, WORD_MAX_PX);
}
