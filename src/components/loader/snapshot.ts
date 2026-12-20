import type { Size } from "@/water/snapshot";
import { LOADING_BOX, LOADING_LETTERS } from "./glyphs";
import { STROKE, wordWidth } from "./layout";

/**
 * The loader as the water's starting picture: the page colour with the finished word in the middle, drawn straight from
 * the glyph paths, so the first water frame matches the loader on screen without rasterising the DOM. With `word`
 * (Arabic), the middle is that text in the loader's own font instead — the typed counterpart of the glyphs.
 */
export function loaderCanvas({ w, h, ratio }: Size, word?: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas is not available");

  const style = getComputedStyle(document.body);
  ctx.fillStyle = style.backgroundColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (word) {
    // The loader element carries the Arabic font stack; the body alone would still name Inter Tight.
    const loaderEl = document.querySelector("[data-loader]");
    const family = (loaderEl ? getComputedStyle(loaderEl).fontFamily : "") || style.fontFamily;
    ctx.font = `700 ${Math.round(Math.min(w * 0.12, 120) * ratio)}px ${family}`;
    ctx.fillStyle = style.color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(word, canvas.width / 2, canvas.height / 2);
    return canvas;
  }

  const scale = (wordWidth(w) / LOADING_BOX.w) * ratio;
  const dx = canvas.width / 2 - (LOADING_BOX.x + LOADING_BOX.w / 2) * scale;
  const dy = canvas.height / 2 - (LOADING_BOX.y + LOADING_BOX.h / 2) * scale;
  ctx.setTransform(scale, 0, 0, scale, dx, dy);
  ctx.fillStyle = style.color;
  ctx.strokeStyle = style.color;
  ctx.lineWidth = STROKE;
  ctx.lineJoin = "round";
  for (const letter of LOADING_LETTERS) {
    const path = new Path2D(letter.d);
    ctx.fill(path);
    ctx.stroke(path);
  }
  return canvas;
}
