/** Triangles that mean something: unlike the paper kit, the corners carry whatever this scene's own GLSL wants to read from them. */
import { Stuff } from '../../contracts';
import { colour, type Colour, type Mesh } from '../../kit/paper';
import { type Vec3 } from '../../math';

export type Four = [number, number, number, number];
const NONE: Four = [0, 0, 0, 0], tight = (x: number): number => Math.round((x < -1 ? -1 : x > 1 ? 1 : x) * 127);
export class Net {
  // written straight into what goes to the graphics card (40 bytes a corner), twice as large whenever it is full: a planet has 150,000 corners, and the page has to open quickly
  private bytes = new ArrayBuffer(256 * 40); private f = new Float32Array(this.bytes); private u = new Uint32Array(this.bytes); private s8 = new Int8Array(this.bytes); private n = 0;
  private idx = new Uint32Array(768); private m = 0; private tone = 0;
  get count(): number { return this.n; }
  get triangles(): number { return this.m / 3; }
  paint(c: Colour, stuff: Stuff = Stuff.Paper): this { const [r, g, b] = colour(c).map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255)); this.tone = (r | g << 8 | b << 16 | stuff << 24) >>> 0; return this; }
  /** One corner; returns its number. edge 1 = the cut side of the card. */
  at(p: Vec3, n: Vec3, uv: Four = NONE, part = 0, edge = 0): number {
    const o = this.n * 10; if (o + 10 > this.f.length) { const b = new ArrayBuffer(this.bytes.byteLength * 2); new Uint8Array(b).set(new Uint8Array(this.bytes)); this.bytes = b; this.f = new Float32Array(b); this.u = new Uint32Array(b); this.s8 = new Int8Array(b); }
    const f = this.f, s = this.s8, k = o * 4 + 12; f[o] = p[0]; f[o + 1] = p[1]; f[o + 2] = p[2]; s[k] = tight(n[0]); s[k + 1] = tight(n[1]); s[k + 2] = tight(n[2]); s[k + 3] = tight(edge); f[o + 4] = uv[0]; f[o + 5] = uv[1]; f[o + 6] = uv[2]; f[o + 7] = uv[3]; this.u[o + 8] = this.tone; f[o + 9] = part; return this.n++;
  }
  tri(a: number, b: number, c: number): this { if (this.m + 3 > this.idx.length) { const i = new Uint32Array(this.idx.length * 2); i.set(this.idx); this.idx = i; } const i = this.idx, m = this.m; i[m] = a; i[m + 1] = b; i[m + 2] = c; this.m = m + 3; return this; }
  quad(a: number, b: number, c: number, d: number): this { return this.tri(a, b, c).tri(a, c, d); }
  /** min, max: how large the scene's GLSL makes one copy of size 1 (the corners themselves may be anything). */
  mesh(gl: WebGL2RenderingContext, min: Vec3 = [-0.5, 0, -0.5], max: Vec3 = [0.5, 1, 0.5]): Mesh {
    const vao = gl.createVertexArray()!, vb = gl.createBuffer()!, index = gl.createBuffer()!;
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(this.bytes, 0, this.n * 40), gl.STATIC_DRAW);
    for (const [i, k, type, unit, o] of [[0, 3, gl.FLOAT, false, 0], [1, 4, gl.BYTE, true, 12], [2, 4, gl.FLOAT, false, 16], [4, 1, gl.FLOAT, false, 36]] as const) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, type, unit, 40, o); }
    gl.enableVertexAttribArray(3); gl.vertexAttribIPointer(3, 1, gl.UNSIGNED_INT, 40, 32);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.idx.subarray(0, this.m), gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { vao, count: this.m, index, size: Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]), min, max, triangles: this.triangles };
  }
}
