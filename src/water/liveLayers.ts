import type { Size } from "./snapshot";

/**
 * Marks a part of a section that never holds still (the stack's drifting logos, its palm in the air). A cached snapshot
 * would show it where it was when the snapshot was taken, so the snapshot leaves it out (`isLiveLayer`), and every wave
 * draws it on a copy of the snapshot where it is at that moment (`withLiveLayers`).
 */
export const LIVE_LAYER = "data-live-layer";

export function isLiveLayer(node: Node): boolean {
  return node instanceof Element && node.hasAttribute(LIVE_LAYER);
}

/**
 * The section's snapshot with its live layers drawn on, as they are now. A layer is drawn at its current transform
 * (an animation's too): the centre of its on-screen box is where its own centre went, and the transform's linear part
 * turns and scales it about there. Returns the snapshot itself when the section has nothing live.
 */
export function withLiveLayers(base: HTMLCanvasElement, section: HTMLElement, size: Size): HTMLCanvasElement {
  const layers = [...section.querySelectorAll<HTMLElement>(`[${LIVE_LAYER}]`)];
  if (!layers.length) return base;
  const out = document.createElement("canvas");
  out.width = base.width;
  out.height = base.height;
  const ctx = out.getContext("2d");
  if (!ctx) return base;
  ctx.drawImage(base, 0, 0);
  const origin = section.getBoundingClientRect();
  const scale = base.width / size.w;

  for (const el of layers) {
    const style = getComputedStyle(el);
    const opacity = Number(style.opacity);
    if (style.display === "none" || style.visibility === "hidden" || !opacity) continue;
    const box = el.getBoundingClientRect();
    if (!box.width || !box.height) continue;
    const m = style.transform && style.transform !== "none" ? new DOMMatrix(style.transform) : new DOMMatrix();
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(box.x - origin.x + box.width / 2, box.y - origin.y + box.height / 2);
    ctx.transform(m.a, m.b, m.c, m.d, 0, 0);
    ctx.globalAlpha = opacity;
    if (style.filter && style.filter !== "none") ctx.filter = style.filter;
    drawContent(ctx, el, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  return out;
}

/** Draws an element's picture into the box (x, y, w, h): itself if it is a picture, else its pictures and its words. */
function drawContent(ctx: CanvasRenderingContext2D, el: HTMLElement, x: number, y: number, w: number, h: number) {
  if (el instanceof HTMLCanvasElement || el instanceof HTMLImageElement) {
    if (el instanceof HTMLImageElement && !el.complete) return;
    ctx.drawImage(el, x, y, w, h);
    return;
  }
  for (const child of el.children) {
    if (!(child instanceof HTMLElement)) continue;
    const cx = x + child.offsetLeft - el.offsetLeft;
    const cy = y + child.offsetTop - el.offsetTop;
    if (child instanceof HTMLCanvasElement || child instanceof HTMLImageElement) {
      drawContent(ctx, child, cx, cy, child.offsetWidth, child.offsetHeight);
    } else if (child.textContent?.trim()) {
      const s = getComputedStyle(child);
      ctx.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
      ctx.letterSpacing = s.letterSpacing === "normal" ? "0px" : s.letterSpacing;
      ctx.fillStyle = s.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      // Where CSS puts the baseline: the font's ascent below the top, after half of the leftover line height.
      const text = child.textContent.trim();
      const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = ctx.measureText(text);
      const lineHeight = s.lineHeight === "normal" ? ascent + descent : parseFloat(s.lineHeight);
      const baseline = cy + (child.offsetHeight - lineHeight) / 2 + (lineHeight - ascent - descent) / 2 + ascent;
      ctx.fillText(text, cx + child.offsetWidth / 2, baseline);
    }
  }
}
