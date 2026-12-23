/**
 * Scissors, folds and glue: builds meshes out of sheets.
 *
 *   const p = new Paper().ink('#d9c7a5').box(1.2, 0.04, 0.7);   const mesh = p.mesh(gl);
 *
 * Metres, y up. A box stands on y = 0, centred in x and z. Every face knows its own middle and size (a_uv, a_half), so the paint
 * shop can draw pencil lines along its edges, wear them, or round them once nobody makes them by hand any more.
 */
import { Stuff } from '../contracts';
import { add, clamp, cross, dot, euler, len, mul, norm, qmul, qrot, sub, type Quat, type Vec3 } from '../math';

export interface Mesh { vao: WebGLVertexArrayObject; count: number; index: WebGLBuffer; /** the corners, 40 bytes each */ corners?: WebGLBuffer; /** largest extent, metres */ size: number; min: Vec3; max: Vec3; triangles: number }
export type Colour = string | Vec3;
/** '#d9c7a5' or [r, g, b] 0..1, as seen on the screen (sRGB). */
export const colour = (c: Colour): Vec3 => typeof c === 'string' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as Vec3 : c;

const STRIDE = 40;
export class Paper {
  private readonly v: number[] = []; // 14 numbers a vertex: pos 3, nor 3, edge 1, uv 2, half 2, colour+stuff packed 1, seed 1, free 1
  private readonly idx: number[] = [];
  private tone: Vec3 = [1, 1, 1];
  private stuff: Stuff = Stuff.Paper;
  private part = 1;
  private at: { pos: Vec3; rot: Quat; k: number }[] = [{ pos: [0, 0, 0], rot: [0, 0, 0, 1], k: 1 }];

  /** Colour and material of what follows. */
  ink(c: Colour, stuff: Stuff = Stuff.Paper): this { this.tone = colour(c); this.stuff = stuff; return this; }
  /** What follows is one piece of its own (its own grain, its own crookedness). Boxes and sheets do this by themselves. */
  piece(seed?: number): this { this.part = seed ?? this.part + 1; return this; }
  /** Everything inside f is moved, turned (euler radians or quaternion) and scaled together. */
  put(pos: Vec3, rot: Vec3 | Quat, f: (p: this) => void, k = 1): this {
    const o = this.at[this.at.length - 1], q = rot.length === 4 ? rot : euler(...rot);
    this.at.push({ pos: add(o.pos, mul(qrot(o.rot, pos), o.k)), rot: qmul(o.rot, q), k: o.k * k }); f(this); this.at.pop(); return this;
  }

  private vert(p: Vec3, n: Vec3, edge: number, u: number, w: number, hu: number, hw: number): number {
    const o = this.at[this.at.length - 1], q = add(o.pos, mul(qrot(o.rot, p), o.k)), m = qrot(o.rot, n), c = this.tone.map((x) => Math.round(clamp(x, 0, 1) * 255));
    this.v.push(q[0], q[1], q[2], m[0], m[1], m[2], edge, u * o.k, w * o.k, hu * o.k, hw * o.k, c[0] | c[1] << 8 | c[2] << 16 | this.stuff << 24, this.part, 0);
    return this.v.length / 14 - 1;
  }
  /** Flat four-cornered face, corners counter-clockwise as seen from its front. div = cuts, for sheets that bend. */
  face(a: Vec3, b: Vec3, c: Vec3, d: Vec3, edge = 0, div: [number, number] = [1, 1], bend?: (p: Vec3) => Vec3): this {
    const n = norm(cross(sub(b, a), sub(d, a))), hu = len(sub(b, a)) / 2, hw = len(sub(d, a)) / 2, [du, dw] = div, first = this.v.length / 14;
    const at = (s: number, t: number): Vec3 => { const p = add(add(mul(a, (1 - s) * (1 - t)), mul(b, s * (1 - t))), add(mul(c, s * t), mul(d, (1 - s) * t))); return bend ? bend(p) : p; };
    for (let j = 0; j <= dw; j++) for (let i = 0; i <= du; i++) {
      const s = i / du, t = j / dw, p = at(s, t), e = 1e-3;
      const m = bend ? norm(cross(sub(at(s + e, t), at(s - e, t)), sub(at(s, t + e), at(s, t - e)))) : n;
      this.vert(p, m, edge, (s * 2 - 1) * hu, (t * 2 - 1) * hw, hu, hw);
    }
    for (let j = 0; j < dw; j++) for (let i = 0; i < du; i++) { const k = first + j * (du + 1) + i, l = k + du + 1; this.idx.push(k, k + 1, l + 1, k, l + 1, l); }
    return this;
  }
  /** Folded box standing on y = 0. skip: faces left out, any of 'xXyYzZ' (small = negative side; 'Y' = no lid, 'Z' = open to the viewer). */
  box(w: number, h: number, d: number, skip = '', at: Vec3 = [0, 0, 0]): this {
    this.part++; const x = w / 2, z = d / 2, p = (a: number, b: number, c: number): Vec3 => [at[0] + a, at[1] + b, at[2] + c];
    if (!skip.includes('Z')) this.face(p(-x, 0, z), p(x, 0, z), p(x, h, z), p(-x, h, z));
    if (!skip.includes('z')) this.face(p(x, 0, -z), p(-x, 0, -z), p(-x, h, -z), p(x, h, -z));
    if (!skip.includes('X')) this.face(p(x, 0, z), p(x, 0, -z), p(x, h, -z), p(x, h, z));
    if (!skip.includes('x')) this.face(p(-x, 0, -z), p(-x, 0, z), p(-x, h, z), p(-x, h, -z));
    if (!skip.includes('Y')) this.face(p(-x, h, z), p(x, h, z), p(x, h, -z), p(-x, h, -z));
    if (!skip.includes('y')) this.face(p(-x, 0, -z), p(x, 0, -z), p(x, 0, z), p(-x, 0, z));
    return this;
  }
  /** One sheet w x h in the xy plane, lower edge at y = 0, front towards +z, thick metres through. bend moves points (it must keep y = 0 sensible). */
  sheet(w: number, h: number, thick = 0.002, bend?: (p: Vec3) => Vec3, div: [number, number] = bend ? [12, 12] : [1, 1]): this {
    this.part++; const x = w / 2, t = thick / 2, f = bend;
    this.face([-x, 0, t], [x, 0, t], [x, h, t], [-x, h, t], 0, div, f); this.face([x, 0, -t], [-x, 0, -t], [-x, h, -t], [x, h, -t], 0, div, f);
    const rim = (a: Vec3, b: Vec3, n: number): void => { const s: Vec3 = [0, 0, thick]; this.face(sub(a, mul(s, 0.5)), sub(b, mul(s, 0.5)), add(b, mul(s, 0.5)), add(a, mul(s, 0.5)), 1, [n, 1], f); };
    rim([-x, 0, 0], [x, 0, 0], div[0]); rim([x, 0, 0], [x, h, 0], div[1]); rim([x, h, 0], [-x, h, 0], div[0]); rim([-x, h, 0], [-x, 0, 0], div[1]);
    return this;
  }
  /** Card cut along an outline ([x, y], counter-clockwise, no holes) in the xy plane, thick metres through. */
  cut(outline: [number, number][], thick = 0.003): this {
    this.part++; const t = thick / 2, o = area(outline) < 0 ? [...outline].reverse() : outline, tri = ears(o);
    const xs = o.map((p) => p[0]), ys = o.map((p) => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    for (const s of [1, -1]) { // half = 0: an irregular outline, the paint shop leaves its edges to the rim
      const k = o.map((p) => this.vert([p[0], p[1], s * t], [0, 0, s], 0, (p[0] - cx) * s, p[1] - cy, 0, 0));
      for (let i = 0; i < tri.length; i += 3) s > 0 ? this.idx.push(k[tri[i]], k[tri[i + 1]], k[tri[i + 2]]) : this.idx.push(k[tri[i]], k[tri[i + 2]], k[tri[i + 1]]);
    }
    o.forEach((a, i) => { const b = o[(i + 1) % o.length]; this.face([a[0], a[1], -t], [b[0], b[1], -t], [b[0], b[1], t], [a[0], a[1], t], 1); });
    return this;
  }
  /** Rolled or turned: profile = [radius, height] from bottom to top. seg = sides (8 = clearly folded, 32 = round). smooth = shaded round. */
  turn(profile: [number, number][], seg = 16, smooth = true): this {
    this.part++;
    // normal of every ring of the profile, [out, up]; where two rings meet at less than 35 degrees the surface is round and they share one
    const rings = profile.slice(0, -1).map(([r, y], i): [number, number] => { const [r1, y1] = profile[i + 1], h = Math.hypot(r1 - r, y1 - y) || 1e-6; return [(y1 - y) / h, (r - r1) / h]; });
    const at = (i: number, j: number): [number, number] => { const a = rings[i], b = rings[j]; if (!smooth || !b || a[0] * b[0] + a[1] * b[1] < 0.819) return a; const n = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(n[0], n[1]) || 1; return [n[0] / l, n[1] / l]; };
    for (let i = 0; i + 1 < profile.length; i++) {
      const [r0, y0] = profile[i], [r1, y1] = profile[i + 1], h = Math.hypot(r1 - r0, y1 - y0) || 1e-6, low = at(i, i - 1), high = at(i, i + 1);
      for (let s = 0; s < seg; s++) {
        const a = (s / seg) * Math.PI * 2, b = ((s + 1) / seg) * Math.PI * 2, m = (a + b) / 2, hw = ((r0 + r1) / 2) * (b - a) / 2;
        const v = (r: number, y: number, g: number, u: number, w: number): number => { const e = smooth ? g : m, [nr, ny] = w < 0 ? low : high; return this.vert([Math.sin(g) * r, y, Math.cos(g) * r], [Math.sin(e) * nr, ny, Math.cos(e) * nr], 0, u, w, smooth ? 0 : hw, h / 2); };
        const k0 = v(r0, y0, a, -hw, -h / 2), k1 = v(r0, y0, b, hw, -h / 2), k2 = v(r1, y1, b, hw, h / 2), k3 = v(r1, y1, a, -hw, h / 2);
        if (r0 > 1e-6) this.idx.push(k0, k1, k2); if (r1 > 1e-6) this.idx.push(k0, k2, k3);
      }
    }
    return this;
  }
  /** Thin round wire through the points. */
  wire(points: Vec3[], r = 0.002, seg = 6): this {
    this.part++; let side: Vec3 = [1, 0, 0]; let last: number[] = [];
    points.forEach((p, i) => {
      const dir = norm(sub(points[Math.min(i + 1, points.length - 1)], points[Math.max(i - 1, 0)])); if (Math.abs(dot(dir, side)) > 0.95) side = [0, 0, 1];
      const x = norm(cross(side, dir)), y = cross(dir, x); side = y;
      const ring = Array.from({ length: seg + 1 }, (_, s) => { const a = (s / seg) * Math.PI * 2, n = add(mul(x, Math.cos(a)), mul(y, Math.sin(a))); return this.vert(add(p, mul(n, r)), n, 0, a * r, i * r, 0, 0); });
      if (i) for (let s = 0; s < seg; s++) this.idx.push(last[s], last[s + 1], ring[s + 1], last[s], ring[s + 1], ring[s]);
      last = ring;
    });
    return this;
  }

  mesh(gl: WebGL2RenderingContext): Mesh {
    const n = this.v.length / 14, b = new ArrayBuffer(n * STRIDE), f = new Float32Array(b), u = new Uint32Array(b), i8 = new Int8Array(b), min: Vec3 = [1e9, 1e9, 1e9], max: Vec3 = [-1e9, -1e9, -1e9];
    for (let i = 0; i < n; i++) {
      const s = i * 14, o = i * 10, v = this.v;
      for (let k = 0; k < 3; k++) { f[o + k] = v[s + k]; min[k] = Math.min(min[k], v[s + k]); max[k] = Math.max(max[k], v[s + k]); i8[o * 4 + 12 + k] = Math.round(v[s + 3 + k] * 127); }
      i8[o * 4 + 15] = v[s + 6] * 127; for (let k = 0; k < 4; k++) f[o + 4 + k] = v[s + 7 + k];
      u[o + 8] = v[s + 11]; f[o + 9] = v[s + 12];
    }
    const vao = gl.createVertexArray()!, vb = gl.createBuffer()!, index = gl.createBuffer()!, wide = n > 65535;
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, b, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, STRIDE, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, STRIDE, 16);
    gl.enableVertexAttribArray(3); gl.vertexAttribIPointer(3, 1, gl.UNSIGNED_INT, STRIDE, 32);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.FLOAT, false, STRIDE, 36);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(this.idx), gl.STATIC_DRAW);
    gl.bindVertexArray(null); void wide;
    return { vao, count: this.idx.length, index, corners: vb, size: Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]), min, max, triangles: this.idx.length / 3 };
  }
}

const area = (o: [number, number][]): number => o.reduce((s, p, i) => { const q = o[(i + 1) % o.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
/** Ear clipping: triangles of a simple outline, counter-clockwise. */
export function ears(o: [number, number][]): number[] {
  const left = o.map((_, i) => i), out: number[] = [], side = (a: number[], b: number[], c: number[]): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let guard = 0; left.length > 3 && guard < 9999; guard++) {
    const n = left.length; let cut = -1;
    for (let i = 0; i < n && cut < 0; i++) {
      const a = o[left[(i + n - 1) % n]], b = o[left[i]], c = o[left[(i + 1) % n]];
      if (side(a, b, c) <= 1e-12) continue;
      if (left.every((k) => { const p = o[k]; return p === a || p === b || p === c || side(a, b, p) < 0 || side(b, c, p) < 0 || side(c, a, p) < 0; })) cut = i;
    }
    if (cut < 0) cut = 0;
    out.push(left[(cut + n - 1) % n], left[cut], left[(cut + 1) % n]); left.splice(cut, 1);
  }
  return [...out, ...left];
}
