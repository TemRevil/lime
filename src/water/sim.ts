import type { Origin } from "./origin";
import { stepProgress, type Progress } from "./progress";
import { RENDER, VERTEX } from "./shaders";

export type { Origin };

export type RunOptions = {
  /** Half the length of the source line; 0 is a single drop (a round wave). */
  half?: number;
  /** Waves bounce back off the frame. On by default. */
  bounce?: boolean;
};

export type Water = {
  /**
   * Resolves when the wave has run out: "forward" once it has left the screen (the canvas then shows exactly the
   * incoming snapshot), or "back" if it was pulled all the way back to where it came from (the canvas then shows
   * exactly the outgoing one).
   */
  run(from: HTMLCanvasElement, to: HTMLCanvasElement, origin: Origin, ms: number, options?: RunOptions): Promise<"forward" | "back">;
  /** Sends the running wave back the way it came (-1) or on again (1), from wherever it has got to. False if none is running. */
  setDirection(dir: 1 | -1): boolean;
  dispose(): void;
};

/** Half the length of the source line along the frame edge (viewport height = 1). */
const SOURCE_HALF = 0.3;
/** How strong the waves that bounce off the far edge and the side edges are, next to the original (1). */
const BOUNCE_FAR = 0.5;
const BOUNCE_SIDE = 0.3;
/** How far (viewport heights) a bounced wave travels back before it has faded away; its trailing rings need a bit more. */
const BOUNCE_REACH = 0.55;
const BOUNCE_TRAIL = 0.45;
const REFRACT = 0.1;
const BLUR_LEVELS = 1.5;
const SHADE = 0.04;

export function createWater(canvas: HTMLCanvasElement): Water {
  const context = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false });
  if (!context) throw new Error("WebGL2 water is not supported here");
  const ctx: WebGL2RenderingContext = context;

  const program = ctx.createProgram();
  for (const [type, source] of [
    [ctx.VERTEX_SHADER, VERTEX],
    [ctx.FRAGMENT_SHADER, RENDER],
  ] as const) {
    const shader = ctx.createShader(type)!;
    ctx.shaderSource(shader, source);
    ctx.compileShader(shader);
    if (!ctx.getShaderParameter(shader, ctx.COMPILE_STATUS)) throw new Error(ctx.getShaderInfoLog(shader) ?? "shader error");
    ctx.attachShader(program, shader);
  }
  ctx.linkProgram(program);
  if (!ctx.getProgramParameter(program, ctx.LINK_STATUS)) throw new Error(ctx.getProgramInfoLog(program) ?? "link error");
  const vao = ctx.createVertexArray();
  ctx.bindVertexArray(vao);

  function snapshotTexture(source: HTMLCanvasElement): WebGLTexture {
    const texture = ctx.createTexture()!;
    ctx.bindTexture(ctx.TEXTURE_2D, texture);
    ctx.pixelStorei(ctx.UNPACK_FLIP_Y_WEBGL, true);
    ctx.texImage2D(ctx.TEXTURE_2D, 0, ctx.RGBA8, ctx.RGBA, ctx.UNSIGNED_BYTE, source);
    ctx.generateMipmap(ctx.TEXTURE_2D);
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR_MIPMAP_LINEAR);
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MAG_FILTER, ctx.LINEAR);
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_S, ctx.CLAMP_TO_EDGE);
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_T, ctx.CLAMP_TO_EDGE);
    return texture;
  }

  const f = (name: string, v: number) => ctx.uniform1f(ctx.getUniformLocation(program, name), v);
  const v2 = (name: string, x: number, y: number) => ctx.uniform2f(ctx.getUniformLocation(program, name), x, y);
  const tex = (name: string, unit: number, texture: WebGLTexture) => {
    ctx.activeTexture(ctx.TEXTURE0 + unit);
    ctx.bindTexture(ctx.TEXTURE_2D, texture);
    ctx.uniform1i(ctx.getUniformLocation(program, name), unit);
  };

  let cancel: (() => void) | null = null;
  let steer: ((dir: 1 | -1) => void) | null = null;

  function run(from: HTMLCanvasElement, to: HTMLCanvasElement, origin: Origin, ms: number, options: RunOptions = {}): Promise<"forward" | "back"> {
    const half = options.half ?? SOURCE_HALF;
    const bounce = options.bounce ?? true;
    const gl = ctx;
    if (gl.isContextLost()) return Promise.reject(new Error("WebGL context lost"));
    cancel?.();

    canvas.width = from.width;
    canvas.height = from.height;
    const aspect = canvas.width / canvas.height;
    const uvOrigin = { x: origin.x, y: 1 - origin.y };
    const axis = origin.axis === "h" ? { x: 1, y: 0 } : { x: 0, y: 1 };
    // The drop, then its mirror images across the far frame edge and the two side edges: the wave bounces off each
    // one, weaker. Positions are in height units (x already multiplied by the aspect ratio); w is the strength and `start` is how far the image is from the frame edge it bounced off, where the reflected wave begins.
    const farY = uvOrigin.y < 0.5 ? 1 : 0;
    const ox = uvOrigin.x * aspect;
    const sources = [
      { x: ox, y: uvOrigin.y, w: 1, start: 0 },
      { x: ox, y: 2 * farY - uvOrigin.y, w: bounce ? BOUNCE_FAR : 0, start: 1 },
      { x: -ox, y: uvOrigin.y, w: bounce ? BOUNCE_SIDE : 0, start: ox },
      { x: 2 * aspect - ox, y: uvOrigin.y, w: bounce ? BOUNCE_SIDE : 0, start: aspect - ox },
    ];
    const segmentDistance = (s: { x: number; y: number }, cx: number, cy: number) => {
      const dx = cx * aspect - s.x;
      const dy = cy - s.y;
      const along = dx * axis.x + dy * axis.y;
      return Math.hypot(Math.max(Math.abs(along) - half, 0), Math.hypot(dx - along * axis.x, dy - along * axis.y));
    };
    // The wave front only needs to run as far as something is still visible: the whole screen for the drop itself,
    // and just the reach of each bounce (plus its trailing rings) for the reflections.
    const maxDist = Math.max(
      ...sources.filter((s) => s.w > 0).map((s, i) => {
        const farthest = Math.max(...[0, 1].flatMap((cx) => [0, 1].map((cy) => segmentDistance(s, cx, cy))));
        return i === 0 ? farthest : Math.min(farthest, s.start + BOUNCE_REACH + BOUNCE_TRAIL);
      }),
    );
    const sourceData = new Float32Array(sources.flatMap((s) => [s.x, s.y, s.w, s.start]));

    const tFrom = snapshotTexture(from);
    const tTo = snapshotTexture(to);

    function draw(progress: number) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(program);
      tex("uFrom", 0, tFrom);
      tex("uTo", 1, tTo);
      gl.uniform4fv(gl.getUniformLocation(program, "uSources"), sourceData);
      v2("uAxis", axis.x, axis.y);
      f("uHalf", half);
      f("uAspect", aspect);
      f("uProgress", progress);
      f("uRefract", REFRACT);
      f("uBlur", BLUR_LEVELS);
      f("uShade", SHADE);
      f("uMaxDist", maxDist);
      f("uReach", BOUNCE_REACH);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    return new Promise<"forward" | "back">((resolve, reject) => {
      let state: Progress = { p: 0, dir: 1 };
      let last = performance.now();
      let frame = 0;
      let done = false;

      const finish = (result?: "forward" | "back", error?: Error) => {
        if (done) return;
        done = true;
        cancelAnimationFrame(frame);
        gl.deleteTexture(tFrom);
        gl.deleteTexture(tTo);
        if (cancel === stop) {
          cancel = null;
          steer = null;
        }
        if (error) reject(error);
        else resolve(result ?? "forward");
      };
      const stop = () => finish();
      cancel = stop;
      steer = (dir) => {
        state = { ...state, dir };
      };

      const tick = (now: number) => {
        if (gl.isContextLost()) return finish(undefined, new Error("WebGL context lost"));
        // The wave depends on elapsed time alone, so it looks the same on slow and fast devices.
        state = stepProgress(state, now - last, ms);
        last = now;
        draw(state.p);
        if (state.done) finish(state.dir === 1 ? "forward" : "back");
        else frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
  }

  function setDirection(dir: 1 | -1): boolean {
    if (!steer) return false;
    steer(dir);
    return true;
  }

  function dispose() {
    cancel?.();
    ctx.deleteProgram(program);
    ctx.deleteVertexArray(vao);
    ctx.getExtension("WEBGL_lose_context")?.loseContext();
  }

  return { run, setDirection, dispose };
}
