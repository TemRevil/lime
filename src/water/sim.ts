import type { Origin } from "./origin";
import { DROP, NORMALS, RENDER, UPDATE, VERTEX } from "./shaders";

export type { Origin };

export type Water = {
  /** Resolves when the water has settled and the canvas shows exactly the incoming snapshot. */
  run(from: HTMLCanvasElement, to: HTMLCanvasElement, origin: Origin, ms: number): Promise<void>;
  dispose(): void;
};

/** Cells along the short side of the field. Wider screens get proportionally more cells, so cells stay square. */
const GRID = 256;
/** Wave updates per millisecond of the transition. Sets how fast the front crosses the screen. */
const STEPS_PER_MS = 0.5;
/** At most this many updates in one frame, so a slow frame catches up without stalling the page. */
const MAX_STEPS_PER_FRAME = 40;
/** Thickness of the wave front where it leaves the edge, and half the length of the source line (height = 1). */
const DROP_RADIUS = 0.07;
const SOURCE_HALF = 0.3;
const DROP_STRENGTH = 0.05;
const REFRACT = 0.08;
const BLUR_LEVELS = 5;
const SHADE = 0.16;
/** Follow-up pulses, as [progress, strength factor], so several crests cross the screen. */
const PULSES: readonly [number, number][] = [
  [0.1, 0.7],
  [0.2, 0.5],
  [0.3, 0.35],
];

type Target = { texture: WebGLTexture; framebuffer: WebGLFramebuffer };

export function createWater(canvas: HTMLCanvasElement): Water {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false });
  if (!gl || !gl.getExtension("EXT_color_buffer_float")) throw new Error("WebGL2 water is not supported here");
  const ctx = gl;

  function compile(fragment: string) {
    const program = ctx.createProgram();
    for (const [type, source] of [
      [ctx.VERTEX_SHADER, VERTEX],
      [ctx.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = ctx.createShader(type)!;
      ctx.shaderSource(shader, source);
      ctx.compileShader(shader);
      if (!ctx.getShaderParameter(shader, ctx.COMPILE_STATUS)) throw new Error(ctx.getShaderInfoLog(shader) ?? "shader error");
      ctx.attachShader(program, shader);
    }
    ctx.linkProgram(program);
    if (!ctx.getProgramParameter(program, ctx.LINK_STATUS)) throw new Error(ctx.getProgramInfoLog(program) ?? "link error");
    return program;
  }

  const programs = { drop: compile(DROP), update: compile(UPDATE), normals: compile(NORMALS), render: compile(RENDER) };
  const vao = ctx.createVertexArray();
  ctx.bindVertexArray(vao);

  function target(w: number, h: number): Target {
    const texture = ctx.createTexture()!;
    ctx.bindTexture(ctx.TEXTURE_2D, texture);
    ctx.texImage2D(ctx.TEXTURE_2D, 0, ctx.RGBA16F, w, h, 0, ctx.RGBA, ctx.HALF_FLOAT, null);
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR);
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MAG_FILTER, ctx.LINEAR);
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_S, ctx.CLAMP_TO_EDGE);
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_T, ctx.CLAMP_TO_EDGE);
    const framebuffer = ctx.createFramebuffer()!;
    ctx.bindFramebuffer(ctx.FRAMEBUFFER, framebuffer);
    ctx.framebufferTexture2D(ctx.FRAMEBUFFER, ctx.COLOR_ATTACHMENT0, ctx.TEXTURE_2D, texture, 0);
    if (ctx.checkFramebufferStatus(ctx.FRAMEBUFFER) !== ctx.FRAMEBUFFER_COMPLETE) throw new Error("float render target is incomplete");
    ctx.clearColor(0, 0, 0, 0);
    ctx.clear(ctx.COLOR_BUFFER_BIT);
    return { texture, framebuffer };
  }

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

  let field: { w: number; h: number; a: Target; b: Target } | null = null;
  let cancel: (() => void) | null = null;

  function freeField() {
    if (!field) return;
    for (const t of [field.a, field.b]) {
      ctx.deleteTexture(t.texture);
      ctx.deleteFramebuffer(t.framebuffer);
    }
    field = null;
  }

  function ensureField(w: number, h: number) {
    if (field && field.w === w && field.h === h) {
      for (const t of [field.a, field.b]) {
        ctx.bindFramebuffer(ctx.FRAMEBUFFER, t.framebuffer);
        ctx.clearColor(0, 0, 0, 0);
        ctx.clear(ctx.COLOR_BUFFER_BIT);
      }
      return field;
    }
    freeField();
    field = { w, h, a: target(w, h), b: target(w, h) };
    return field;
  }

  function bind(program: WebGLProgram) {
    ctx.useProgram(program);
    return {
      f: (name: string, v: number) => ctx.uniform1f(ctx.getUniformLocation(program, name), v),
      v2: (name: string, x: number, y: number) => ctx.uniform2f(ctx.getUniformLocation(program, name), x, y),
      tex: (name: string, unit: number, texture: WebGLTexture) => {
        ctx.activeTexture(ctx.TEXTURE0 + unit);
        ctx.bindTexture(ctx.TEXTURE_2D, texture);
        ctx.uniform1i(ctx.getUniformLocation(program, name), unit);
      },
    };
  }

  function run(from: HTMLCanvasElement, to: HTMLCanvasElement, origin: Origin, ms: number): Promise<void> {
    if (ctx.isContextLost()) return Promise.reject(new Error("WebGL context lost"));
    cancel?.();

    canvas.width = from.width;
    canvas.height = from.height;
    const aspect = canvas.width / canvas.height;
    const f = ensureField(Math.round(GRID * aspect), GRID);
    const delta: [number, number] = [1 / f.w, 1 / f.h];
    const uvOrigin = { x: origin.x, y: 1 - origin.y };
    const axis = origin.axis === "h" ? { x: 1, y: 0 } : { x: 0, y: 1 };
    const segmentDistance = (cx: number, cy: number) => {
      const dx = (cx - uvOrigin.x) * aspect;
      const dy = cy - uvOrigin.y;
      const along = dx * axis.x + dy * axis.y;
      return Math.hypot(Math.max(Math.abs(along) - SOURCE_HALF, 0), Math.hypot(dx - along * axis.x, dy - along * axis.y));
    };
    const maxDist = Math.max(...[0, 1].flatMap((cx) => [0, 1].map((cy) => segmentDistance(cx, cy))));

    const tFrom = snapshotTexture(from);
    const tTo = snapshotTexture(to);
    let read = f.a;
    let write = f.b;
    const swap = () => ([read, write] = [write, read]);

    function simPass(program: WebGLProgram, setup: (u: ReturnType<typeof bind>) => void) {
      ctx.bindFramebuffer(ctx.FRAMEBUFFER, write.framebuffer);
      ctx.viewport(0, 0, f.w, f.h);
      const u = bind(program);
      u.tex("uInfo", 0, read.texture);
      setup(u);
      ctx.drawArrays(ctx.TRIANGLES, 0, 3);
      swap();
    }

    const drop = (x: number, y: number, radius: number, strength: number) =>
      simPass(programs.drop, (u) => {
        u.v2("uCenter", x, y);
        u.v2("uAxis", axis.x, axis.y);
        u.f("uHalf", SOURCE_HALF);
        u.f("uRadius", radius);
        u.f("uStrength", strength);
        u.f("uAspect", aspect);
      });
    const update = () => simPass(programs.update, (u) => u.v2("uDelta", delta[0], delta[1]));
    const normals = () => simPass(programs.normals, (u) => u.v2("uDelta", delta[0], delta[1]));

    function draw(progress: number) {
      ctx.bindFramebuffer(ctx.FRAMEBUFFER, null);
      ctx.viewport(0, 0, canvas.width, canvas.height);
      const u = bind(programs.render);
      u.tex("uFrom", 0, tFrom);
      u.tex("uTo", 1, tTo);
      u.tex("uInfo", 2, read.texture);
      u.v2("uOrigin", uvOrigin.x, uvOrigin.y);
      u.v2("uAxis", axis.x, axis.y);
      u.f("uHalf", SOURCE_HALF);
      u.f("uAspect", aspect);
      u.f("uProgress", progress);
      u.f("uRefract", REFRACT);
      u.f("uBlur", BLUR_LEVELS);
      u.f("uShade", SHADE);
      u.f("uMaxDist", maxDist);
      ctx.drawArrays(ctx.TRIANGLES, 0, 3);
    }

    drop(uvOrigin.x, uvOrigin.y, DROP_RADIUS, DROP_STRENGTH);
    let pulse = 0;

    return new Promise<void>((resolve, reject) => {
      const start = performance.now();
      const totalSteps = ms * STEPS_PER_MS;
      let stepsDone = 0;
      let frame = 0;
      let done = false;

      const finish = (error?: Error) => {
        if (done) return;
        done = true;
        cancelAnimationFrame(frame);
        ctx.deleteTexture(tFrom);
        ctx.deleteTexture(tTo);
        if (cancel === stop) cancel = null;
        if (error) reject(error);
        else resolve();
      };
      const stop = () => finish();
      cancel = stop;

      const tick = (now: number) => {
        if (ctx.isContextLost()) return finish(new Error("WebGL context lost"));
        const progress = Math.min(1, (now - start) / ms);
        // The wave front depends on progress alone, not on how many frames the device managed to draw.
        const steps = Math.min(MAX_STEPS_PER_FRAME, Math.round(progress * totalSteps) - stepsDone);
        stepsDone += steps;
        while (pulse < PULSES.length && progress > PULSES[pulse][0]) {
          drop(uvOrigin.x, uvOrigin.y, DROP_RADIUS, DROP_STRENGTH * PULSES[pulse][1]);
          pulse++;
        }
        for (let i = 0; i < steps; i++) update();
        normals();
        draw(progress);
        if (progress >= 1) finish();
        else frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
  }

  function dispose() {
    cancel?.();
    freeField();
    for (const p of Object.values(programs)) ctx.deleteProgram(p);
    ctx.deleteVertexArray(vao);
    ctx.getExtension("WEBGL_lose_context")?.loseContext();
  }

  return { run, dispose };
}
