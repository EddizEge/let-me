/**
 * Draws all batches, as one would photograph a model on a table:
 *   shadows of the two lamps -> what every surface is made of (paint.ts) -> what stands close by (around.ts) -> light (shade.ts)
 *   -> many pictures become one (still.ts) -> lens and film (lens.ts).
 * setSamples(n) with n > 1: every picture is the mean of n, each through another point of the pixel, the lens and the lamps.
 */
import { CENTRE, R, type Batch, type Bus, type Frame, type Inst, type Quality, type Scene, type Stage } from '../contracts';
import { equip, FULLSCREEN_VS, Fullscreen, oneByOne, type GL } from '../gl/gl';
import { cross, dot, mad, mul, mul4, norm, ortho, sub, type Mat4, type Vec3 } from '../math';
import { Air } from './air';
import { Around } from './around';
import { bakeFibre } from './fibre';
import { DEPTH_FS, VERTEX } from './glsl';
import { GpuTimer, makeFbo, makeTex, Prog, Rt } from './glx';
import { LAMP_FS, LAMP_VS, type LampOptions } from './lamps';
import { Lens } from './lens';
import { lights, type Light } from './light';
import { Governor } from '../governor';
import { PAINT, UNPACK } from './paint';
import { SHADE } from './shade';
import { Still } from './still';
import { Tables } from './tables';
import { halton, place, shifted, viewOf, type View } from './view';

const FLOATS = 24, SHARED = 224, CONE = 1.95; // CONE: tangent of half the angle the bulb's shadow map sees
const SM: Record<Quality, number> = { low: 1024, medium: 1536, high: 2048 };
interface Drawn extends Batch { inst: WebGLBuffer; data: Float32Array; vao: WebGLVertexArrayObject; main: Prog; flat: Prog; lamp: boolean }
/** Nobody has pulled the cord yet. */
const DAWN = { beat: 0, story: 0, since: 0, done: -1, first: 0, lamp: 0, lit: -1, year: 2026 } as Frame;
interface Shadow { tex: WebGLTexture; fbo: WebGLFramebuffer }
/** How a shadow map was looked into when it was drawn: matrix (relative to the eye of that picture), the lamp, its three axes, how wide the map is and how far the lamp may move before it has to be drawn again. */
interface Kept { m: Mat4; eye: Vec3; at: Vec3; x: Vec3; y: Vec3; z: Vec3; wide: number; far: number; tick: number; index: number; beat: number }

export interface Renderer extends Stage {
  add(s: Scene): void; render(f: Frame): void; resize(w: number, h: number): void; stats(): { draws: number; triangles: number; gpu: number; ms: Record<string, number> };
  /** 1 = as the page plays; more = a film picture made of n (true depth of field, true soft shadows, the same twice). */
  setSamples(n: number): void;
  /** Forget the timings so far (?prof). */
  clearTimes(): void;
}

/**
 * again: called when the browser has given the graphics card back after taking it away (another tab crashed, the laptop changed its card). Everything on it is
 * gone, so src/main.ts builds a new renderer and new scenes with the same gl and goes on in the same moment of the story. Left out: the page loads again.
 */
export function createRenderer(gl: GL, bus: Bus, again?: () => void): Renderer {
  equip(gl);
  const q = new URLSearchParams(location.search), scenes: Scene[] = [], tri = new Fullscreen(gl), progs = new Map<string, { main: Prog; flat: Prog }>(), timer = new GpuTimer(gl, q.has('prof'));
  const fibre = bakeFibre(gl, tri), around = new Around(gl, tri), air = new Air(gl, tri), still = new Still(gl, tri), lens = new Lens(gl, tri), lit = new Rt(gl, gl.RGBA16F), shade: Partial<Record<Quality, Prog>> = {};
  // everything is painted into one target where Direct3D draws (see PAINT); ?pack=0 and ?pack=1 choose by hand
  const info = gl.getExtension('WEBGL_debug_renderer_info'), packed = q.has('pack') ? q.get('pack') !== '0' : /Windows/.test(navigator.userAgent) || /direct3d|d3d\d/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))), paint = PAINT(packed), later = oneByOne() ? [PAINT(packed, true, false), PAINT(packed, true)] : [paint, paint], unpack = packed ? new Prog(gl, FULLSCREEN_VS, UNPACK, 'unpack') : null;
  const light = (t: Quality, late = false): Prog => (shade[t] ??= new Prog(gl, FULLSCREEN_VS, SHADE(t), `shade.${t}`, undefined, late));
  const raw = gl.createSampler()!, cmp = gl.createSampler()!, ubo = gl.createBuffer()!, shared = new Float32Array(SHARED / 4);
  for (const [s, f] of [[raw, gl.NEAREST], [cmp, gl.LINEAR]] as const) { gl.samplerParameteri(s, gl.TEXTURE_MIN_FILTER, f); gl.samplerParameteri(s, gl.TEXTURE_MAG_FILTER, f); gl.samplerParameteri(s, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.samplerParameteri(s, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
  gl.samplerParameteri(cmp, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.samplerParameteri(cmp, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferData(gl.UNIFORM_BUFFER, SHARED, gl.DYNAMIC_DRAW);

  let W = 0, H = 0, draws = 0, triangles = 0, samples = Math.max(1, Number(q.get('samples') ?? 1) || 1), slow = 0, size = 0, key: Shadow, bulb: Shadow, last: { vp: Mat4; eye: Vec3 } | null = null, lost = false, tier: Quality | null = null, shown = 0;
  let g0: WebGLTexture, g1: WebGLTexture, g2: WebGLTexture, depth: WebGLTexture, pack: WebGLTexture, gbuf: WebGLFramebuffer | null = null, whole: WebGLFramebuffer | null = null;
  /** Is there everything this tier draws with? What is missing is made; late: behind the pictures, nobody waits. */
  const able = (t: Quality, late: boolean): boolean => { const a = light(t, late).begin(), b = around.ready(t, late); return a.done && b; };
  able((q.get('q') as Quality) || new Governor(gl, null).now.quality, false); // the tier this card will begin with
  const map = (n: number): Shadow => { const tex = makeTex(gl, { format: gl.DEPTH_COMPONENT24, w: n }); return { tex, fbo: makeFbo(gl, [], { tex }) }; };
  const maps = (n: number): void => { if (n === size) return; kept[0] = kept[1] = null; if (size) for (const m of [key, bulb]) { gl.deleteTexture(m.tex); gl.deleteFramebuffer(m.fbo); } size = n; key = map(n); bulb = map(n); };
  gl.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; }, { once: true });
  gl.canvas.addEventListener('webglcontextrestored', () => { let hurt = 0; try { hurt = Number(sessionStorage.getItem('letme-hurt')); } catch { /* private window */ } if (again) again(); else if (hurt < 2) location.reload(); }, { once: true }); // (a card that gives up again and again is left alone: src/governor.ts says so)

  const tables = new Tables(gl), blocks = new WeakMap<Prog, [string, number][]>();
  const tie = (p: Prog): Prog => { const i = gl.getUniformBlockIndex(p.prog, 'Shared'); if (i !== gl.INVALID_INDEX) gl.uniformBlockBinding(p.prog, i, 0); for (const [name, at] of blocks.get(p) ?? []) { const k = gl.getUniformBlockIndex(p.prog, name); if (k !== gl.INVALID_INDEX) gl.uniformBlockBinding(p.prog, k, at); } return p; }, tied = new WeakSet<Prog>();
  let rested = 0; // when the one compiler was last busy (Frame.t)
  const needs = (b: Drawn): Prog[] => (b.lamp || b.cast === false ? [b.main] : [b.main, b.flat]); // what throws no shadow needs no program for it
  const jumps = q.has('at'), met = new WeakSet<Batch>(); // ?at= begins somewhere else, and waits for everything; what has been on the screen
  const program = (act: string, lamp: boolean): { main: Prog; flat: Prog } => {
    const id = (lamp ? 'lamp:' : '') + act; let p = progs.get(id); if (p) return p; const t = tables.take(act); act = t.act;
    if (lamp) { const main = new Prog(gl, LAMP_VS(act), LAMP_FS, 'lamps', undefined, !jumps); p = { main, flat: main }; } else p = { main: new Prog(gl, VERTEX(act), !scenes.length ? paint : later[scenes.length < 4 ? 0 : 1], 'paint', undefined, !jumps), flat: new Prog(gl, VERTEX(act, true), DEPTH_FS, 'shadow', undefined, !jumps) };
    for (const x of [p.main, p.flat]) blocks.set(x, t.blocks); progs.set(id, p); return p;
  };

  const batch: Stage['batch'] = (name, mesh, list, options = {}) => {
    const room = Math.max(options.room ?? 0, list.length, 1), data = new Float32Array(room * FLOATS), inst = gl.createBuffer()!, vao = gl.createVertexArray()!;
    gl.bindVertexArray(mesh.vao); // the mesh's own layout, copied into a vertex array that also reads the instances
    const corners = mesh.corners ?? (gl.getVertexAttrib(0, gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING) as WebGLBuffer); // one buffer, 40 bytes a corner, laid out by Paper.mesh. Every question makes the page wait for the compiler
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    for (const [i, n, type, unit, at] of [[0, 3, gl.FLOAT, false, 0], [1, 4, gl.BYTE, true, 12], [2, 4, gl.FLOAT, false, 16], [4, 1, gl.FLOAT, false, 36]] as const) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, unit, 40, at); }
    gl.enableVertexAttribArray(3); gl.vertexAttribIPointer(3, 1, gl.UNSIGNED_INT, 40, 32); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index);
    gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 6; i++) { gl.enableVertexAttribArray(5 + i); gl.vertexAttribPointer(5 + i, 4, gl.FLOAT, false, FLOATS * 4, i * 16); gl.vertexAttribDivisor(5 + i, 1); }
    gl.bindVertexArray(null);
    const { room: _, ...rest } = options, lamp = (options as LampOptions).lamp === true, d: Drawn = {
      name, mesh, count: list.length, inst, data, vao, ...program(options.act ?? '', lamp), ...rest, lamp,
      set(l: Inst[], from = 0) {
        l.forEach((x, i) => {
          const c = x.tint ?? [1, 1, 1], s = x.size ?? [1, 1, 1], r = x.rot ?? [0, 0, 0, 1], own = x.own ?? [0, 0, 0, 0], seed = x.seed ?? ((from + i) * 0.618034) % 1;
          data.set([...x.pos, 1, ...r, ...s, 0, ...c, x.glow ?? 0, seed, x.born ?? -1e6, x.gone ?? 1e6, 0, ...own], (from + i) * FLOATS);
        });
        gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferSubData(gl.ARRAY_BUFFER, from * FLOATS * 4, data, from * FLOATS, l.length * FLOATS);
      },
    };
    d.set(list); return d;
  };

  /** What everything drawn in one go shares. vp: place relative to the eye -> clip. */
  const share = (f: Frame, L: Light, vp: Mat4, lens: readonly number[] = [0, 0, 0, 0]): void => {
    const unit = f.cam.dist / 1000, l = Math.log2(unit * 460), k = Math.floor(l);
    shared.set(vp, 0); shared.set([...f.cam.eye, f.t, f.tick, f.year, f.hand, f.story, ...L.lamp76, L.lamp76R, ...L.axis, L.lamp76On, 2 ** -k, 2 ** -(k + 1), l - k, samples > 1 ? -0.7 : -0.5, ...L.isle.at, L.isle.r, L.thread, L.bead.own, L.voice, f.stop, ...L.bead.at, L.bead.r, ...lens, unit, f.first, f.since, f.done], 16);
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, shared);
  };
  const draw = (p: Prog, b: Drawn, unseen = false): void => {
    const m = b.mesh, sx = b.data[8], sy = b.data[9], sz = b.data[10]; p.use(); met.add(b); if (!tied.has(p)) { tie(p); tied.add(p); }
    p.f('uBatch', b.boil ?? 1, b.crooked ?? m.size * Math.max(sx, sy, sz) * 0.004, b.rise === 'none' ? 0 : b.rise === 'grow' ? 2 : 1, Math.max(m.max[1], 1e-3)).f('uMid', (m.min[0] + m.max[0]) / 2, (m.min[1] + m.max[1]) / 2, (m.min[2] + m.max[2]) / 2).f('uHalf', (m.max[0] - m.min[0]) / 2, (m.max[1] - m.min[1]) / 2, (m.max[2] - m.min[2]) / 2);
    gl.bindVertexArray(b.vao); if (unseen) { gl.drawElementsInstanced(gl.TRIANGLES, Math.min(m.count, 96), gl.UNSIGNED_INT, 0, 1); return; }
    gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0, b.count); draws++; triangles += m.triangles * b.count;
  };
  /**
   * After a picture, while the story is still in the first kitchen: three programs of what comes later are being compiled, in the order of the story, and now and then one thing that has not been
   * on the screen yet is drawn into a single pixel nobody sees. So its buffers move to the card and the driver finishes with it now, and not in the middle of the camera's way.
   */
  const warm = (paint: boolean, f: Frame): void => {
    const all = scenes.flatMap((s) => s.batches as Drawn[]).filter((b) => !met.has(b));
    if (oneByOne()) { // whatever the compiler does, the picture stands still meanwhile: before the cord is pulled nobody sees it; later one thing at a time, with a pause in between, and never while the camera travels
      if (all.some((b) => needs(b).some((p) => p.busy))) { rested = f.t; return; }
      for (const b of all) for (const p of needs(b)) if (p.done) void p.prog; // the questions are asked while nobody stands in the queue
      const still = f.first === 0 && f.cord.pull === 0, next = all.flatMap(needs).find((p) => !p.done);
      if (next && (still || (f.t - rested > 0.6 && f.story % 1 === 0))) { next.begin(); return; }
      paint = true;
    } else { let busy = 0; for (const b of all) for (const p of needs(b)) { if (busy < 3) p.begin(); if (p.busy && ++busy > 2) break; } }
    if (paint) for (const s of scenes) for (const b of s.batches as Drawn[]) {
      if (met.has(b) || !b.mesh.count || needs(b).some((p) => !p.done)) continue;
      gl.viewport(0, 0, 1, 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fibre); gl.bindFramebuffer(gl.FRAMEBUFFER, b.lamp ? lit.fbo : (whole ?? gbuf));
      if (b.lamp) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); b.main.use().tex('u0', 0, g0).tex('u1', 1, g1).tex('uD', 2, depth).tex('uAo', 3, null); draw(b.main, b, true); gl.disable(gl.BLEND); }
      else { gl.enable(gl.DEPTH_TEST); draw(b.main, b, true); if (b.cast !== false) { gl.bindFramebuffer(gl.FRAMEBUFFER, key.fbo); gl.viewport(0, 0, 1, 1); draw(b.flat, b, true); } gl.disable(gl.DEPTH_TEST); }
      gl.bindVertexArray(null); return;
    }
  };

  /**
   * A shadow map stays good for longer than one picture: what is moved by hand stands still between two poses, everything else has moved a hair's breadth. So it is drawn when there is a new pose, or
   * every third picture (the small lamp: every second), and at once when the lamp itself has moved, the place is another one or a film is taken.
   */
  const kept: [Kept | null, Kept | null] = [null, null];
  const due = (a: Kept, b: Kept, f: Frame, i: number): boolean => a.beat !== b.beat || b.index < a.index || dot(a.z, b.z) < 0.99997 || Math.hypot(...sub(a.at, b.at)) > b.far || Math.abs(a.wide - b.wide) > b.wide * 0.05 || (f.hand > 0.3 ? a.tick !== b.tick || b.index - a.index >= 4 : b.index - a.index >= (i ? 2 : 3));
  /** The story has jumped (a cut, a tool that looks at one moment): nothing of the picture before is true here, and a picture alone is rough. While it plays, no clock goes on by a second in one picture. */
  let was: Frame | null = null;
  const leapt = (f: Frame): boolean => {
    const a = was, on = (x: number, y: number): boolean => Math.max(y, 0) - Math.max(x, 0) < 1; was = f; if (!a) return false;
    if (Math.abs(f.story - a.story) > 0.5 || (a.ended >= 0 && f.ended < 0)) return true; // a cut: 2076, and at the next click it is 2026 again
    return !(f.beat === a.beat ? on(a.since, f.since) && a.since - f.since < 0.9 && on(a.done, f.done) && on(a.held, f.held) && on(a.turn, f.turn) : f.beat === a.beat + 1 && f.since < 1);
  };
  /** One picture (or one of the many a film picture is made of): light in every pixel, into lit. a, b: where inside the lamps, -1..1. */
  const one = (f: Frame, L: Light, v: View, all: Drawn[], turn: number, keep: number, sharp: boolean, a: [number, number], b: [number, number]): void => {
    const seed = 5.588238 * (turn % 64), list = all.filter((b) => !b.lamp), small = all.filter((b) => b.lamp);
    const c = f.cam, eye = c.eye, tier = f.quality, rough = tier === 'low';
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    // the big lamp
    const side: Vec3 = Math.abs(L.key[1]) < 0.95 ? [0, 1, 0] : [0, 0, 1], kx0 = norm(cross(side, L.key)), ky0 = cross(L.key, kx0), dir = sharp ? norm(mad(mad(L.key, kx0, a[0] * L.soft), ky0, a[1] * L.soft)) : L.key, kx = norm(cross(side, dir)), ky = cross(dir, kx);
    const r = L.fit.r, rel = sub(L.fit.at, eye), texel = (2 * r) / size, sx = Math.round((dot(kx, L.fit.at)) / texel) * texel - dot(kx, eye), sy = Math.round((dot(ky, L.fit.at)) / texel) * texel - dot(ky, eye), sz = dot(dir, rel);
    const kv: Mat4 = new Float32Array([kx[0], ky[0], dir[0], 0, kx[1], ky[1], dir[1], 0, kx[2], ky[2], dir[2], 0, -sx, -sy, -sz - r * 2, 1]), km = mul4(ortho(-r, r, -r, r, 0, r * 4), kv), bright = Math.max(...L.keyCol) > 1e-4;
    // the lamp over the table: its map looks along its axis
    const by0 = norm(cross(L.axis, [1, 0, 0])), bx0 = cross(by0, L.axis), at = sharp ? mad(mad(L.bulb, bx0, b[0] * L.bulbSize), by0, b[1] * L.bulbSize) : L.bulb, br = sub(at, eye), n = L.bulbR * 0.05, far = L.bulbR * 14, A = (far + n) / (far - n), B = (-2 * far * n) / (far - n), ax = L.axis, on = L.bulbOn > 0.004;
    const bm = new Float32Array([bx0[0] / CONE, by0[0] / CONE, ax[0] * A, ax[0], bx0[1] / CONE, by0[1] / CONE, ax[1] * A, ax[1], bx0[2] / CONE, by0[2] / CONE, ax[2] * A, ax[2], -dot(bx0, br) / CONE, -dot(by0, br) / CONE, -dot(ax, br) * A + B, -dot(ax, br)]);
    timer.begin('shadow'); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 2);
    const now = { eye, tick: f.tick, index: f.index, beat: f.beat }, fresh: [Kept, boolean][] = [[{ ...now, m: km, at: L.fit.at, x: kx, y: ky, z: dir, wide: r, far: r * 0.05 }, bright], [{ ...now, m: bm, at, x: bx0, y: by0, z: ax, wide: L.bulbR, far: 0.02 * L.bulbR }, on]];
    [key, bulb].forEach((m, i) => {
      const [k, go] = fresh[i], old = kept[i]; if (!go) { kept[i] = null; return; } if (!sharp && old && !due(old, k, f, i)) return;
      kept[i] = k; gl.bindFramebuffer(gl.FRAMEBUFFER, m.fbo); gl.viewport(0, 0, size, size); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); gl.clear(gl.DEPTH_BUFFER_BIT); share(f, L, k.m); for (const d of list) if (d.cast !== false) draw(d.flat, d);
    });
    gl.disable(gl.POLYGON_OFFSET_FILL); const K = kept[0] ?? fresh[0][0], Q = kept[1] ?? fresh[1][0], br1 = sub(Q.at, eye);

    timer.begin('paint'); share(f, L, v.vp, v.lens); gl.bindFramebuffer(gl.FRAMEBUFFER, whole ?? gbuf); gl.viewport(0, 0, W, H); gl.invalidateFramebuffer(gl.FRAMEBUFFER, whole ? [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT] : [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2, gl.DEPTH_ATTACHMENT]); gl.clear(gl.DEPTH_BUFFER_BIT); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fibre);
    for (const d of list) draw(d.main, d);
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(null);
    if (unpack) { gl.bindFramebuffer(gl.FRAMEBUFFER, gbuf); unpack.use().tex('uAll', 0, pack); tri.draw(); }

    const prev = last ? shifted(last.vp, sub(eye, last.eye)) : v.vp;
    if (!rough) { timer.begin('around'); around.render(f, v, depth, g1, last ? still.last.tex : null, prev, seed); }

    if (last) { timer.begin('air'); air.render(f, v, depth, g1, lens.small, keep, [halton(turn % 32 + 1, 2), halton(turn % 32 + 1, 3)]); }

    timer.begin('shade'); const p = light(tier); lit.bind(); p.use(); place(p, f, v);
    p.tex('u0', 0, g0).tex('u1', 1, g1).tex('u2', 2, g2).tex('uD', 3, depth).tex('uAo', 4, rough ? null : around.soft.tex).tex('uKeyRaw', 5, key.tex).tex('uBulbRaw', 6, bulb.tex).tex('uKeyMap', 7, key.tex).tex('uBulbMap', 8, bulb.tex);
    for (const [u, s] of [[5, raw], [6, raw], [7, cmp], [8, cmp]] as const) gl.bindSampler(u, s);
    p.m4('uKeyM', shifted(K.m, sub(eye, K.eye))).v3('uKeyX', K.x).v3('uKeyY', K.y).v3('uKeyDir', K.z).v3('uKeyCol', bright ? L.keyCol : [0, 0, 0]).f('uKeyS', 1 / size, 0.5, 2 * L.soft, L.soft * 0.24)
      .v3('uBulb', br1).v3('uBulbX', Q.x).v3('uBulbY', Q.y).v3('uBulbZ', Q.z).v3('uBulbCol', L.bulbCol).f('uBulbS', 1 / size, CONE, L.bulbSize, on ? L.bulbOn : 0).f('uBulbZR', n, far).f('uBulbR', L.bulbR)
      .f('uScr', W, H, 1 / W, 1 / H).f('uAoSize', W >> 1, H >> 1).f('uSeed', seed).f('uSharp', sharp ? 1 : 0).f('uAoOn', rough ? 0 : 1).f('uUnit', c.dist / 1000).f('uHand', f.hand).v3('uBack', L.back).v3('uBack1', L.back1).v3('uBack2', L.back2).f('uRise', L.rise).f('uBounce', L.bounce).v3('uPane', L.pane).v3('uFill', L.fill).f('uSky', L.sky, L.sun, L.haze / c.dist, Math.acos(1 / (1 + Math.max(eye[1], 0) / R))).f('uMix', L.through, L.edge, L.dust, c.dist)
      .v3('uBoxX', kx0).v3('uBoxY', ky0).v3('uBoxCol', L.box).v3('uRimDir', L.rim).v3('uRimCol', L.rimCol).v3('uUp', L.up).v3('uDown', L.down)
      .f('uCool', ...sub(L.cool.at, eye), L.cool.size).v3('uCoolCol', L.cool.col)
      .f('uCoolFrom', L.cool.from).v3('uCoolDir', norm(mad(mad(mul(v.fwd, -1), v.up, 0.7), v.right, -0.5)))
      .f('uCone', L.cone[0], L.cone[1]).f('uInside', L.bulbR * 0.30).f('uIsleAt', ...sub(L.isle.at, eye), L.isle.r).m4('uNow', v.vp).m4('uPrev', prev).f('uGlobe', ...sub(CENTRE, eye), L.globe).f('uOutside', L.outside).tex('uLit', 9, last ? still.last.tex : null)
      .f('uSpot', ...sub(L.spot.at, eye), L.spot.on).f('uShaft', L.spot.air, L.spot.wide, L.spot.opens, L.spot.far).f('uCap', Math.cos(L.spot.cap[1]), Math.cos(L.spot.cap[0]))
      .f('uMotes', L.motes, f.t % 3600).v3('uGoboAt', sub(L.gobo.at, eye)).f('uGobo', L.gobo.half[0], L.gobo.half[1], L.gobo.soft, L.gobo.on);
    air.bind(p, 10, eye); tri.draw(); for (const u of [5, 6, 7, 8]) gl.bindSampler(u, null);
    if (small.length) { // the scenes' own little lamps, added on top
      timer.begin('lamps'); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT);
      for (const b of small) { const s = b.main; s.use(); place(s, f, v); s.tex('u0', 0, g0).tex('u1', 1, g1).tex('uD', 2, depth).tex('uAo', 3, rough ? null : around.soft.tex).f('uScr', W, H, 1 / W, 1 / H).f('uAoOn', rough ? 0 : 1); draw(s, b); }
      gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.bindVertexArray(null);
    }
  };

  return {
    gl, bus, batch,
    /** The first picture waits for what stands there while the lamp is still dark. */
    add(s) { if (!scenes.length) for (const b of s.batches as Drawn[]) if (!b.when || b.when(DAWN)) needs(b).forEach((p) => p.soon()); scenes.push(s); }, clearTimes() { timer.reset(); },
    setSamples(n) { samples = Math.max(1, Math.round(n)); still.cut(); last = null; },
    resize(w, h) {
      if (gbuf) { for (const t of [g0, g1, g2, depth]) gl.deleteTexture(t); gl.deleteFramebuffer(gbuf); } if (whole) { gl.deleteTexture(pack); gl.deleteFramebuffer(whole); }
      W = w; H = h; lit.resize(w, h); still.resize(w, h); lens.resize(w, h); air.cut(); last = null;
      g0 = makeTex(gl, { format: gl.RGBA8, w, h, filter: 'nearest' }); g1 = makeTex(gl, { format: gl.RGBA16F, w, h, filter: 'nearest' }); g2 = makeTex(gl, { format: gl.R11F_G11F_B10F, w, h, filter: 'nearest' }); depth = makeTex(gl, { format: gl.DEPTH_COMPONENT32F, w, h, filter: 'nearest' });
      gbuf = makeFbo(gl, [{ tex: g0 }, { tex: g1 }, { tex: g2 }], packed ? undefined : { tex: depth });
      if (packed) { pack = makeTex(gl, { format: gl.RGBA32UI, w, h, filter: 'nearest' }); whole = makeFbo(gl, [{ tex: pack }], { tex: depth }); }
    },
    stats: () => ({ draws, triangles, gpu: Object.values(timer.ms).reduce((a, b) => a + b, 0), ms: { ...timer.ms } }),
    render(frame) {
      if (lost || gl.isContextLost()) return;
      shown++; slow = frame.dt > 0.021 ? slow + 1 : Math.max(0, slow - 2); if (slow === 20) able(frame.quality === 'high' ? 'medium' : 'low', true); // too slow for a while: the next tier will be asked for, and is compiled behind the pictures ...
      if (tier !== frame.quality && (!tier || able(frame.quality, true))) tier = frame.quality; // ... and used once it is there: changing never stops the picture
      const f = tier === frame.quality ? frame : { ...frame, quality: tier };
      for (const s of scenes) s.update?.(f);
      draws = triangles = 0; maps(SM[f.quality]);
      const L = lights(f), list = scenes.flatMap((s) => s.batches).filter((b) => b.count > 0 && (!b.when || b.when(f))) as Drawn[]; for (const b of list) needs(b).forEach((p) => p.begin()); // should one of them still be asleep, they are all woken together
      if (samples === 1) {
        let more = leapt(f) ? { high: 16, medium: 8, low: 4 }[f.quality] : 1; if (more > 1) { still.cut(); air.cut(); last = kept[0] = kept[1] = null; }
        while (more--) {
          const turn = f.index + more, n = (turn % 16) + 1, v = viewOf(f, ((halton(n, 2) - 0.5) * 2) / W, ((halton(n, 3) - 0.5) * 2) / H), prev = last ? shifted(last.vp, sub(f.cam.eye, last.eye)) : v.vp;
          draws = triangles = 0; one(f, L, v, list, turn, 0.90, false, [0, 0], [0, 0]);
          timer.begin('still'); const pic = still.time(f, v, lit.tex, depth, prev); last = { vp: viewOf(f).vp, eye: f.cam.eye };
          timer.begin('lens'); lens.render(f, v, L, pic.tex, depth, false);
        }
        timer.end(); if (shown > 10) warm(shown % 3 === 0, f); return;
      }
      // a film picture: nothing of the picture before is used, so that it comes out the same whenever it is asked for
      still.cut(); air.cut(); last = null; let pic: Rt = lit, v = viewOf(f); const ap = f.cam.lens * 0.034 * 2 * v.tan[1] * f.cam.focus;
      for (let i = -2; i < samples; i++) {
        const j = i + 3, disc = (x: number, y: number): [number, number] => { const r = Math.sqrt(halton(j, x)), w = halton(j, y) * Math.PI * 2; return [Math.cos(w) * r, Math.sin(w) * r]; }, g = Math.sqrt(-2 * Math.log(1 - halton(j, 2) * 0.96)) * 0.42, w = halton(j, 3) * Math.PI * 2, l = disc(5, 7);
        v = viewOf(f, (Math.cos(w) * g * 2) / W, (Math.sin(w) * g * 2) / H, i < 0 ? [0, 0] : [l[0] * ap, l[1] * ap], i < 0 ? 0 : ap);
        one(f, L, v, list, j, i < 0 ? 0 : 1 - 1 / (i + 2), true, disc(11, 13), disc(17, 19));
        if (i < 0) { lens.render(f, v, L, still.time(f, v, lit.tex, depth, v.vp).tex, depth, true); last = { vp: viewOf(f).vp, eye: f.cam.eye }; } else pic = still.add(i, lit.tex, W, H);
      }
      lens.render(f, v, L, pic.tex, depth, true); timer.end(); last = null;
    },
  };
}
void mul;
