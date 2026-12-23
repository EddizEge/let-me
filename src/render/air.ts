/**
 * Light that has been somewhere before: the lamp falls on the table, the table throws it at the ceiling, the ceiling at the wall. A few
 * hundred spots of the last picture are small lamps for a coarse grid of points round what the camera looks at (16 x 12 x 16; every point
 * keeps how much comes from where), and shade.ts reads that grid. No noise, no map to make beforehand, and it works from table to planet.
 */
import type { Frame } from '../contracts';
import { Fullscreen, FULLSCREEN_VS, type GL } from '../gl/gl';
import { mad, sub, type Vec3 } from '../math';
import { HEAD, OCT, PLACE } from './glsl';
import { makeFbo, makeTex, Prog, type Rt } from './glx';
import { place, type View } from './view';

const NX = 16, NY = 12, NZ = 16, SX = 26, SY = 15;
/** What a shader needs to read the grid: air(place relative to the eye, normal) = mean light arriving there. */
export const AIR = `
uniform sampler2D uAir0, uAir1, uAir2; uniform vec3 uAirAt; uniform float uAirR;                 // corner (relative to the eye), width
vec3 air(vec3 p, vec3 n) {
  if (uAirR <= 0.0) return vec3(0.0);
  vec3 g = (p + n * uAirR * 0.045 - uAirAt) / uAirR; vec3 q = clamp(g * vec3(${NX}.0, ${NY}.0, ${NZ}.0) - 0.5, vec3(0.0), vec3(${NX - 1}.0, ${NY - 1}.0, ${NZ - 1}.0)); float y0 = min(floor(q.y), ${NY - 2}.0), f = q.y - y0;
  vec2 u = vec2((q.x + 0.5) / ${NX * NY}.0, (q.z + 0.5) / ${NZ}.0), a = u + vec2(y0 / ${NY}.0, 0.0), b = a + vec2(1.0 / ${NY}.0, 0.0); vec4 k = vec4(n, 1.0);
  return max(vec3(dot(mix(textureLod(uAir0, a, 0.0), textureLod(uAir0, b, 0.0), f), k), dot(mix(textureLod(uAir1, a, 0.0), textureLod(uAir1, b, 0.0), f), k), dot(mix(textureLod(uAir2, a, 0.0), textureLod(uAir2, b, 0.0), f), k)), 0.0);
}`;

export class Air {
  private spots: { a: WebGLTexture; b: WebGLTexture; fbo: WebGLFramebuffer }; private grid: { t: WebGLTexture[]; fbo: WebGLFramebuffer }[]; private flip = 0; private pSpot: Prog; private pGrid: Prog; private at: Vec3 = [0, 0, 0]; private r = 0;
  constructor(private gl: GL, private tri: Fullscreen) {
    const tex = (w: number, h: number, f: 'nearest' | 'linear'): WebGLTexture => makeTex(gl, { format: gl.RGBA16F, w, h, filter: f });
    const a = makeTex(gl, { format: gl.RGBA32F, w: SX, h: SY, filter: 'nearest' }), b = tex(SX, SY, 'nearest'); this.spots = { a, b, fbo: makeFbo(gl, [{ tex: a }, { tex: b }]) };
    this.grid = [0, 1].map(() => { const t = [0, 1, 2].map(() => tex(NX * NY, NZ, 'linear')); return { t, fbo: makeFbo(gl, t.map((x) => ({ tex: x }))) }; });
    this.pSpot = new Prog(gl, FULLSCREEN_VS, `${HEAD.replace('in vec2 vUv;', '')} layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; uniform sampler2D uD, uN, uLit; uniform vec2 uShake; uniform vec4 uScr; uniform vec2 uTan; ${PLACE} ${OCT}
void main() { // one small lamp: where, how large; how bright, which way it faces
  vec2 uv = (gl_FragCoord.xy - 0.5 + uShake) / vec2(${SX}.0, ${SY}.0); float d = texelFetch(uD, ivec2(uv * uScr.xy), 0).r; oA = vec4(0.0); oB = vec4(0.0); if (d >= 1.0) return;
  float z = lin(d); vec3 dir = ray(uv), p = uOrg + dir * z, n = unoct(texelFetch(uN, ivec2(uv * uScr.xy), 0).xy); float c = max(-dot(n, normalize(dir)), 0.12);
  vec3 l = min(textureLod(uLit, uv, 0.0).rgb, vec3(12.0)); // area in units of the grid's width squared, so that half floats hold it from table to planet
  oA = vec4(p, uintBitsToFloat(packHalf2x16(vec2(4.0 * uTan.x * uTan.y * z * z / ${SX * SY}.0 / c, l.b)))); oB = vec4(oct(n), l.rg);
}`, 'air.spots');
    this.pGrid = new Prog(gl, FULLSCREEN_VS, `${HEAD.replace('in vec2 vUv;', '')} precision highp float; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform sampler2D uA, uB; uniform vec3 uAt, uWas; uniform float uR, uWasR, uKeep; uniform sampler2D u0, u1, u2; ${OCT}
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); vec3 g = (vec3(float(c.x % ${NX}), float(c.x / ${NX}), float(c.y)) + 0.5) / vec3(${NX}.0, ${NY}.0, ${NZ}.0), p = uAt + g * uR; vec4 r = vec4(0.0), q = vec4(0.0), b = vec4(0.0); float soft = uR * uR * 0.0032;
  for (int y = 0; y < ${SY}; y++) for (int x = 0; x < ${SX}; x++) {
    vec4 A = texelFetch(uA, ivec2(x, y), 0), B = texelFetch(uB, ivec2(x, y), 0); vec2 h = unpackHalf2x16(floatBitsToUint(A.w)); if (h.x <= 0.0) continue; float area = h.x * uR * uR;
    vec3 d = A.xyz - p; float l2 = dot(d, d); d *= inversesqrt(l2 + 1e-12); float m = max(-dot(unoct(B.xy), d), 0.0) * area / (3.1416 * (l2 + soft + area * 0.3)); vec4 s = vec4(d * 0.5, 0.25) * m; r += s * B.z; q += s * B.w; b += s * h.y;
  }
  if (uKeep > 0.0) { // what was there a moment ago, at this same place
    vec3 w = clamp((p - uWas) / uWasR * vec3(${NX}.0, ${NY}.0, ${NZ}.0) - 0.5, vec3(0.0), vec3(${NX - 1}.0, ${NY - 1}.0, ${NZ - 1}.0)); float y0 = min(floor(w.y), ${NY - 2}.0), f = w.y - y0; vec2 u = vec2((w.x + 0.5) / ${NX * NY}.0 + y0 / ${NY}.0, (w.z + 0.5) / ${NZ}.0), v = u + vec2(1.0 / ${NY}.0, 0.0);
    r = mix(r, mix(textureLod(u0, u, 0.0), textureLod(u0, v, 0.0), f), uKeep); q = mix(q, mix(textureLod(u1, u, 0.0), textureLod(u1, v, 0.0), f), uKeep); b = mix(b, mix(textureLod(u2, u, 0.0), textureLod(u2, v, 0.0), f), uKeep);
  }
  o0 = r; o1 = q; o2 = b;
}`, 'air.grid');
  }
  cut(): void { this.r = 0; }
  /** lit: the last picture, small and soft. keep: how much of the grid before stays. */
  render(f: Frame, v: View, depth: WebGLTexture, normal: WebGLTexture, lit: Rt, keep: number, shake: [number, number]): void {
    const gl = this.gl, r = f.cam.dist * 2.5, eye = f.cam.eye, at = sub(mad(eye, v.fwd, f.cam.dist * 0.92), [r / 2, r * 0.42, r / 2]), old = this.grid[this.flip], cur = this.grid[(this.flip ^= 1)];
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.spots.fbo); gl.viewport(0, 0, SX, SY); this.pSpot.use(); place(this.pSpot, f, v); this.pSpot.tex('uD', 0, depth).tex('uN', 1, normal).tex('uLit', 2, lit.tex).f('uShake', ...shake).f('uScr', f.width, f.height, 1 / f.width, 1 / f.height).f('uTan', v.tan[0] / r, v.tan[1] / r); this.tri.draw();
    gl.bindFramebuffer(gl.FRAMEBUFFER, cur.fbo); gl.viewport(0, 0, NX * NY, NZ); this.pGrid.use().tex('uA', 0, this.spots.a).tex('uB', 1, this.spots.b).tex('u0', 2, old.t[0]).tex('u1', 3, old.t[1]).tex('u2', 4, old.t[2]).v3('uAt', sub(at, eye)).f('uR', r).v3('uWas', sub(this.at, eye)).f('uWasR', this.r || 1).f('uKeep', this.r ? keep : 0); this.tri.draw();
    this.at = at; this.r = r;
  }
  bind(p: Prog, unit: number, eye: Vec3): void { const g = this.grid[this.flip]; p.tex('uAir0', unit, g.t[0]).tex('uAir1', unit + 1, g.t[1]).tex('uAir2', unit + 2, g.t[2]).v3('uAirAt', sub(this.at, eye)).f('uAirR', this.r); }
}
