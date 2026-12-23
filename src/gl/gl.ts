/**
 * WebGL2 plumbing shared by every module: context, shader programs, half-float targets, the full-screen triangle, start-up.
 *
 * Direct3D may need seconds for one shader, so nobody waits for the compiler: a Program only hands its sources over, and the driver
 * works on all of them at once. Whatever draws or reads back while the page starts (baking, world generation) belongs in whenReady();
 * start() runs those jobs, in order, as soon as every program is linked. Using a Program earlier also works, but it freezes the page
 * until that one is done - fifty of them in a row took 25 seconds, all at once they take three.
 *
 * But all at once they also take every core of the processor, and then the page itself stands still. So a late Program sleeps until somebody
 * calls begin() (or uses it): the first picture waits only for what it needs, the rest is compiled a few at a time behind it.
 *
 * Firefox cannot tell whether a program is ready (no KHR_parallel_shader_compile). There one compiler works on one program after the other, behind the
 * page, and any question stands in the same queue and waits for all of them: asked too early, the page froze for half a minute. So nobody asks. Behind every
 * program goes a fence, and a fence can be looked at for nothing; the questions come once the queue is empty.
 */
import { thread } from './wait';

export type GL = WebGL2RenderingContext;

const linking = new Set<Program>(), patient = new Set<Program>();
const jobs: Array<() => unknown> = [], after: Array<() => unknown> = [];
let completion = 0; // COMPLETION_STATUS_KHR, where the browser can tell without waiting
/** One compiler, one program after the other (see above): whoever compiles while the story plays asks for one at a time. */
export const oneByOne = (): boolean => !completion;
let queued = false;
/** ...and right now its queue is full (the first picture's programs): whatever is sent to the card would make the page stand still until it is through. Work that can wait asks here. */
export const crowded = (): boolean => queued;

export function createContext(canvas: HTMLCanvasElement): GL {
  const gl = canvas.getContext('webgl2', { alpha: false, depth: false, stencil: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('This browser has no WebGL 2, and this piece cannot be shown without it.');
  equip(gl); return gl;
}
/** What we need beyond plain WebGL 2. Ask again after the browser has taken the graphics card away and given it back. */
export function equip(gl: GL): void {
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.isContextLost()) throw new Error('This graphics card cannot draw into floating point textures.');
  for (const extra of ['OES_texture_float_linear', 'EXT_float_blend']) gl.getExtension(extra);
  completion = gl.getExtension('KHR_parallel_shader_compile')?.COMPLETION_STATUS_KHR ?? 0;
  // `flat` values come from the first corner of a triangle: Direct3D and Metal do that by themselves, for the last one they need another program or other indices. (With ours it is the same picture but for a few hems)
  if (!/[?&]pv=0\b/.test(location.search)) { const pv = gl.getExtension('WEBGL_provoking_vertex'); pv?.provokingVertexWEBGL(pv.FIRST_VERTEX_CONVENTION_WEBGL); }
}

export class Program {
  private readonly handle: WebGLProgram;
  private readonly stages: WebGLShader[] = [];
  private asleep = true;
  private fence: WebGLSync | null = null;
  private readonly spots = new Map<string, WebGLUniformLocation | null>();
  /** Writes depth only: it may not be drawn into a picture. */
  readonly blind: boolean;

  /** feedback: vertex outputs to capture (interleaved) with transform feedback. late: the first picture does not wait for it; it sleeps until begin(). */
  constructor(private readonly ctx: GL, private readonly vs: string, private readonly fs: string, readonly label: string, private readonly feedback?: string[], late = false) {
    this.handle = ctx.createProgram()!; this.blind = !/(?:^|[;})\n])\s*out\s+[^;(){}]*;/.test(fs);
    if (late) patient.add(this); else this.soon();
  }

  /** start() waits for it. (Firefox: and hands it over; earlier it would only stand in the way of what the page is still sending.) */
  soon(): this { patient.delete(this); linking.add(this); return completion ? this.begin() : this; }

  /** Hand the sources over; the driver works on them while the page goes on. */
  begin(): this {
    if (!this.asleep) return this;
    const ctx = this.ctx; this.asleep = false;
    for (const [kind, source] of [[ctx.VERTEX_SHADER, this.vs], [ctx.FRAGMENT_SHADER, this.fs]] as const) {
      const stage = ctx.createShader(kind)!;
      ctx.shaderSource(stage, source);
      ctx.compileShader(stage);
      ctx.attachShader(this.handle, stage);
      this.stages.push(stage);
    }
    if (this.feedback) ctx.transformFeedbackVaryings(this.handle, this.feedback, ctx.INTERLEAVED_ATTRIBS);
    ctx.linkProgram(this.handle); if (!completion) { this.fence = ctx.fenceSync(ctx.SYNC_GPU_COMMANDS_COMPLETE, 0); ctx.flush(); }
    return this;
  }

  /** Is the driver working on it? */
  get busy(): boolean { return !this.asleep && this.stages.length > 0 && !this.done; }

  /** Has the driver finished? Never waits. */
  get done(): boolean {
    if (this.asleep || completion) return !this.asleep && this.ctx.getProgramParameter(this.handle, completion) === true;
    if (this.fence && this.ctx.getSyncParameter(this.fence, this.ctx.SYNC_STATUS) === this.ctx.SIGNALED) { this.ctx.deleteSync(this.fence); this.fence = null; }
    return !this.fence;
  }

  get prog(): WebGLProgram {
    if (this.asleep || this.stages.length) this.finish();
    return this.handle;
  }

  /** Collect the result, or throw with the offending source lines. */
  finish(): void {
    this.begin(); const gl = this.ctx, stages = this.stages.splice(0);
    linking.delete(this); patient.delete(this);
    if (!stages.length) return;
    if (!gl.getProgramParameter(this.handle, gl.LINK_STATUS) && !gl.isContextLost()) {
      const notes = stages.map((s) => {
        const rows = (gl.getShaderSource(s) ?? '').split('\n');
        return (gl.getShaderInfoLog(s) ?? '').replace(/^\w+: \d+:(\d+).*$/gm, (hit, n: string) => `${hit}\n    ${n} | ${rows[+n - 1]?.trim()}`);
      });
      throw new Error([`Shader "${this.label}" failed.`, gl.getProgramInfoLog(this.handle), ...notes].filter(Boolean).join('\n'));
    }
    for (const s of stages) { gl.detachShader(this.handle, s); gl.deleteShader(s); }
  }

  use(): this { this.ctx.useProgram(this.prog); return this; }

  private spot(name: string): WebGLUniformLocation | null {
    let at = this.spots.get(name);
    if (at === undefined) this.spots.set(name, (at = this.ctx.getUniformLocation(this.prog, name)));
    return at;
  }

  /** float, vec2, vec3 or vec4, by the number of values. Names the shader does not use are ignored, here and below. */
  f(name: string, x: number, y?: number, z?: number, w?: number): this {
    const gl = this.ctx, at = this.spot(name);
    if (!at) return this;
    if (w !== undefined) gl.uniform4f(at, x, y!, z!, w);
    else if (z !== undefined) gl.uniform3f(at, x, y!, z);
    else if (y !== undefined) gl.uniform2f(at, x, y);
    else gl.uniform1f(at, x);
    return this;
  }
  i(name: string, x: number): this { const at = this.spot(name); if (at) this.ctx.uniform1i(at, x); return this; }
  v3(name: string, v: ArrayLike<number>): this { const at = this.spot(name); if (at) this.ctx.uniform3f(at, v[0], v[1], v[2]); return this; }
  m3(name: string, m: Float32Array): this { const at = this.spot(name); if (at) this.ctx.uniformMatrix3fv(at, false, m); return this; }
  m4(name: string, m: Float32Array): this { const at = this.spot(name); if (at) this.ctx.uniformMatrix4fv(at, false, m); return this; }

  /** Bind a texture to a unit and point the sampler at it. */
  tex(name: string, unit: number, texture: WebGLTexture | null, target: number = this.ctx.TEXTURE_2D): this {
    this.ctx.activeTexture(this.ctx.TEXTURE0 + unit);
    this.ctx.bindTexture(target, texture);
    return this.i(name, unit);
  }
}

/** Start-up work that draws or reads back. Runs in the order it was registered, after all shaders are linked. A promise is waited for. */
export function whenReady(job: () => unknown, late = false): void { (late ? after : jobs).push(job); }

/** The first picture is on the screen: from now on start() also waits for what was late. */
export function rest(): void { [...patient].forEach((p) => p.soon()); jobs.push(...after.splice(0)); }

/** Wait for the compiler without freezing the page, then run the start-up jobs. progress goes from 0 to 1. */
export async function start(progress: (share: number) => void = thread): Promise<void> {
  const breathe = (): Promise<void> => new Promise((r) => { setTimeout(r, 8); });
  let done = 0;
  const tell = (): void => progress(done / Math.max(1, done + linking.size + jobs.length));
  // Every question goes to the GPU process, which is busy compiling: a dozen at a time in turn, or the page only asks and stands still.
  for (let turn = 0; linking.size; turn += 12) {
    const all = [...linking];
    if (!completion) { // the first question waits for the whole queue: not before the last one is through
      queued = true; for (const p of all) p.begin();
      const ready = all.filter((p) => p.done).length; progress(ready / (all.length + jobs.length)); if (ready === all.length) { queued = false; for (const p of all) { p.finish(); done++; } }
      await breathe(); continue;
    }
    for (let i = 0; i < Math.min(12, all.length); i++) {
      const p = all[(turn + i) % all.length];
      if (!p.done) continue;
      p.finish(); done++;
    }
    tell();
    await breathe();
  }
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    await job(); done++; tell();
    await breathe();
  }
  progress(1);
}

/** Half-float colour target. Texture and framebuffer stay the same objects when it is resized. */
export class Target {
  readonly tex: WebGLTexture;
  readonly fbo: WebGLFramebuffer;
  w = 0;
  h = 0;

  constructor(private readonly ctx: GL, w: number, h: number, linear = true) {
    const gl = ctx, filter = linear ? gl.LINEAR : gl.NEAREST;
    this.tex = gl.createTexture()!;
    this.fbo = gl.createFramebuffer()!;
    this.resize(w, h);
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, filter);
    for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  resize(w: number, h: number): void {
    const gl = this.ctx, nw = Math.max(1, Math.floor(w)), nh = Math.max(1, Math.floor(h));
    if (nw === this.w && nh === this.h) return;
    this.w = nw; this.h = nh;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, nw, nh, 0, gl.RGBA, gl.HALF_FLOAT, null);
  }

  bind(): void {
    this.ctx.bindFramebuffer(this.ctx.FRAMEBUFFER, this.fbo);
    this.ctx.viewport(0, 0, this.w, this.h);
  }

  dispose(): void { this.ctx.deleteTexture(this.tex); this.ctx.deleteFramebuffer(this.fbo); }
}

/** One triangle that covers the screen; it needs no buffers, the corners come from gl_VertexID. */
export class Fullscreen {
  private readonly none: WebGLVertexArrayObject;
  constructor(private readonly ctx: GL) { this.none = ctx.createVertexArray()!; }
  draw(): void {
    this.ctx.bindVertexArray(this.none);
    this.ctx.drawArrays(this.ctx.TRIANGLES, 0, 3);
  }
}

export const FULLSCREEN_VS = `#version 300 es
out vec2 vUv;
void main() {
  vUv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0; // (0,0) (2,0) (0,2)
  gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0);
}`;
