"use client";

import { useEffect, useRef, useState } from "react";
import { STEPPED_QUERY } from "@/hooks/useSectionNavigator";
import { WIND, windSway } from "@/lib/wind";
import { PALM_FRAGMENT, PALM_VERTEX } from "./palmShader";

const SRC = "/stack/palm-shadow.webp";
const WIDTH = 1600;
const HEIGHT = 668;
/** The soft second shadow's offset on the wall, in CSS pixels (down and away from the corner). */
const SHADOW_OFFSET = { x: -26, y: 34 };
/** Backing pixels per CSS pixel, at most: a soft shadow gains nothing from more. */
const MAX_RATIO = 1.5;

/**
 * The palm's shadow, moved by the air. The still picture is the first paint, and stays for reduced motion and for
 * browsers without WebGL2; when the canvas has drawn its first frame (the wind starts from rest, so that frame is the
 * still picture) it takes over. It draws only while it can be seen: not on a section that is off screen or not the
 * one shown, and not while the water covers the page.
 */
export function Palm({ className, liveClassName }: { className: string; liveClassName: string }) {
  const img = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const el = canvas.current;
    const still = img.current;
    if (!el || !still || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // The canvas keeps its last frame so the water's snapshot of this section can copy it.
    const gl = el.getContext("webgl2", { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false, depth: false, stencil: false });
    if (!gl) return;

    const program = link(gl);
    if (!program) return;
    const u = (name: string) => gl.getUniformLocation(program, name);
    const uniforms = {
      sway: u("uSway"),
      swayLag: u("uSwayLag"),
      shadowLag: u("uShadowLag"),
      time: u("uTime"),
      maxAngle: u("uMaxAngle"),
      aspect: u("uAspect"),
      shadowOffset: u("uShadowOffset"),
      ink: u("uInk"),
    };
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(program);
    gl.uniform1f(uniforms.maxAngle, WIND.maxAngle);
    gl.uniform1f(uniforms.aspect, WIDTH / HEIGHT);
    gl.uniform3fv(uniforms.ink, inkColour());

    const stepped = window.matchMedia(STEPPED_QUERY);
    const section = el.closest("section");
    let onScreen = true;
    const seen = new IntersectionObserver(([entry]) => (onScreen = entry.isIntersecting));
    seen.observe(el);

    let size = { w: 0, h: 0 };
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, MAX_RATIO);
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      size = { w, h };
      el.width = Math.round(w * ratio);
      el.height = Math.round(h * ratio);
      gl.viewport(0, 0, el.width, el.height);
      gl.uniform2f(uniforms.shadowOffset, SHADOW_OFFSET.x / w, SHADOW_OFFSET.y / h);
    };
    const sized = new ResizeObserver(resize);
    sized.observe(el);

    let frame = 0;
    let wait: ReturnType<typeof setTimeout> | undefined;
    let alive = true;
    // The wind's own clock: it runs only while the palm is drawn, so a palm seen again carries on from the frame it
    // left (and from the frame the water's snapshot copied) instead of jumping ahead.
    let elapsed = 0;
    let drawn = false;
    let last = 0;
    const visible = () =>
      onScreen &&
      !(stepped.matches && section?.getAttribute("data-active") === "false") &&
      // The deck holds still while the water draws its picture of the page (Deck.tsx `holdStill`).
      !el.closest("[data-waving]");

    const render = () => {
      const t = elapsed / 1000;
      gl.uniform1f(uniforms.time, t);
      gl.uniform1f(uniforms.sway, windSway(t));
      gl.uniform1f(uniforms.swayLag, windSway(t - WIND.lag));
      gl.uniform1f(uniforms.shadowLag, windSway(t - WIND.lag * 1.4));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // The still picture steps aside only once there is a drawn frame to show instead.
      if (!drawn) {
        drawn = true;
        setLive(true);
      }
    };
    const draw = (now: number) => {
      if (!alive) return;
      if (!size.w || !visible()) {
        // Out of sight: no frames at all (not even empty ones), just a look now and then.
        last = 0;
        wait = setTimeout(() => (frame = requestAnimationFrame(draw)), 250);
        return;
      }
      frame = requestAnimationFrame(draw);
      elapsed += last ? Math.min(now - last, 100) : 0;
      last = now;
      render();
    };

    const texture = gl.createTexture();
    const begin = () => {
      if (!alive) return;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, still);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      // Fronds cross the top and right edges; reading past them repeats the edge, which reads as more frond.
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      resize();
      // The palm at rest is drawn at once, seen or not, so the water's picture of this section (which copies the canvas)
      // shows the same palm that is there when the section opens.
      if (size.w) render();
      draw(performance.now());
    };
    still.decode().then(begin, () => undefined);

    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      clearTimeout(wait);
      seen.disconnect();
      sized.disconnect();
      // Not loseContext(): the canvas stays, and a remount (React's dev double run) would get the dead context back.
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      setLive(false);
    };
  }, []);

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- a fixed decorative overlay, and the shader's texture */}
      <img
        ref={img}
        className={className}
        src={SRC}
        alt=""
        aria-hidden="true"
        width={WIDTH}
        height={HEIGHT}
        decoding="async"
        data-still-palm={live ? "replaced" : undefined}
        data-live-layer
      />
      <canvas ref={canvas} className={`${className} ${liveClassName}`} aria-hidden="true" data-palm={live ? "live" : "waiting"} data-live-layer />
    </>
  );
}

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

function link(gl: WebGL2RenderingContext) {
  const vs = compile(gl, gl.VERTEX_SHADER, PALM_VERTEX);
  const fs = compile(gl, gl.FRAGMENT_SHADER, PALM_FRAGMENT);
  if (!vs || !fs) return null;
  const program = gl.createProgram()!;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

/** The page's ink, as the shader's 0..1 colour. */
function inkColour(): [number, number, number] {
  const hex = getComputedStyle(document.documentElement).getPropertyValue("--ink").trim();
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return [12 / 255, 10 / 255, 9 / 255];
  return [parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255];
}
