/**
 * The macro lens and the film: what is out of focus melts into discs, bright things bleed a little, blacks are deep, grain lives.
 * Adapted from others, both MIT (THIRD_PARTY_NOTICES.md): film() from Minimal AgX by Benjamin Wrensch, h() from Hash without Sine by Dave Hoskins.
 */
import type { Frame } from '../contracts';
import { Fullscreen, FULLSCREEN_VS, type GL } from '../gl/gl';
import { smooth } from '../math';
import { HEAD, IGN, PLACE } from './glsl';
import { makeFbo, Prog, Rt } from './glx';
import type { Light } from './light';
import { place, type View } from './view';

const LEVELS = 6;
/** Radius of the disc of something infinitely far away, as a share of the picture's height, at lens = 1. */
export const APERTURE = 0.034;
/** The largest disc in front of the focus: paper that flies past the lens stays paper (the vertex shader does the same for film pictures). */
const NEAR = 0.012;
/** What of a depth makes the size of its disc: the lens as four numbers, in pixels of the half picture. */
export const optics = (f: Frame): [number, number, number, number] => { const h = f.height, inf = f.cam.lens * APERTURE * h * 0.5; return inf > 0.3 ? [inf, f.cam.focus, APERTURE * h * 0.62, NEAR * h * 0.5] : [0, 1, 0, 0]; };
export const COC = 'uniform vec4 uLens; float disc(float z) { float r = clamp(uLens.x * (z - uLens.y) / max(z, 1e-6), -uLens.w, uLens.z); return sign(r) * max(abs(r) - 0.45, 0.0); }\n#define SOFT(k) smoothstep(0.25, 1.1, abs(k))\n'; // x = radius at infinity, y = focus, z = largest behind the focus, w = in front of it; in pixels of the half picture; behind +, in front -

export class Lens {
  private a: Rt; private tile: Rt; private wide: Rt; private far: Rt; private near: Rt; private both: WebGLFramebuffer | null = null; private mips: Rt[] = []; private ups: Rt[] = [];
  private pA: Prog; private pTile: Prog; private pWide: Prog; private pDisc: Prog; private pDown: Prog; private pFirst: Prog; private pUp: Prog; private pOut: Prog;
  constructor(private gl: GL, private tri: Fullscreen) {
    this.a = new Rt(gl, gl.RGBA16F); this.tile = new Rt(gl, gl.RG16F, 'nearest'); this.wide = new Rt(gl, gl.RG16F); this.far = new Rt(gl, gl.RGBA16F); this.near = new Rt(gl, gl.RGBA16F);
    for (let i = 0; i < LEVELS; i++) { this.mips.push(new Rt(gl, gl.RGBA16F)); this.ups.push(new Rt(gl, gl.RGBA16F)); }
    this.pA = new Prog(gl, FULLSCREEN_VS, `${HEAD} out vec4 o; uniform sampler2D uT, uD; uniform vec4 uScr; ${PLACE} ${COC}
void main() { ivec2 c = ivec2(gl_FragCoord.xy) * 2, hi = ivec2(uScr.xy) - 1; vec4 s = vec4(0.0); float near = 1e9, w = 0.0; float k[4];
  for (int i = 0; i < 4; i++) { k[i] = disc(lin(texelFetch(uD, min(c + ivec2(i & 1, i >> 1), hi), 0).r)); near = min(near, k[i]); }
  for (int i = 0; i < 4; i++) { vec3 t = min(texelFetch(uT, min(c + ivec2(i & 1, i >> 1), hi), 0).rgb, vec3(60.0)); float g = (1.0 / (1.0 + max(t.r, max(t.g, t.b)) * 0.4)) * (abs(k[i] - near) < 1.0 + abs(near) * 0.5 ? 1.0 : 0.05); s += vec4(t, 1.0) * g; }
  o = vec4(s.rgb / s.a, near); }`, 'lens.half');
    this.pTile = new Prog(gl, FULLSCREEN_VS, `${HEAD} out vec4 o; uniform sampler2D uT; uniform vec4 uScr;
void main() { ivec2 c = ivec2(gl_FragCoord.xy) * 8, hi = ivec2(uScr.xy) - 1; vec2 m = vec2(0.0); for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { float k = texelFetch(uT, min(c + ivec2(x, y) * 2 + 1, hi), 0).a; m = max(m, vec2(-k, k)); } o = vec4(m, 0.0, 1.0); }`, 'lens.tile');
    this.pWide = new Prog(gl, FULLSCREEN_VS, `${HEAD} out vec4 o; uniform sampler2D uT; uniform vec4 uScr;
void main() { ivec2 c = ivec2(gl_FragCoord.xy), hi = ivec2(uScr.xy) - 1; vec2 m = vec2(0.0); for (int y = -3; y <= 3; y++) for (int x = -3; x <= 3; x++) { vec2 k = texelFetch(uT, clamp(c + ivec2(x, y), ivec2(0), hi), 0).rg; float d = max(length(vec2(x, y)) - 1.0, 0.0) * 8.0; m = max(m, vec2(k.x >= d ? k.x : 0.0, abs(x) + abs(y) < 2 ? k.y : 0.0)); } o = vec4(m, 0.0, 1.0); }`, 'lens.wide');
    this.pDisc = new Prog(gl, FULLSCREEN_VS, `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; in vec2 vUv; layout(location=0) out vec4 oB; layout(location=1) out vec4 oF; uniform sampler2D uT, uW; uniform vec4 uScr; uniform int uTaps; ${IGN}
void main() {
  vec4 c = textureLod(uT, vUv, 0.0); vec2 w = textureLod(uW, vUv, 0.0).rg; float R = max(w.x, max(abs(c.a), min(w.y, abs(c.a) + 1.0))); oB = c; oF = vec4(0.0); if (R < 0.7) return;
  int N = uTaps; float a = ign(gl_FragCoord.xy) * 6.2832, own = max(c.a, 0.0), cell = R * R / float(N); vec4 B = vec4(c.rgb, 1.0) * 0.6, F = vec4(0.0); float mip = max(0.0, log2(R / 7.0));
  for (int i = 0; i < N; i++) {
    float t = (float(i) + 0.5) / float(N), r = R * sqrt(t), g = a + float(i) * 2.39996323; vec4 s = textureLod(uT, vUv + vec2(cos(g), sin(g)) * r * uScr.zw, 0.0); float k = s.a;
    if (k < -0.6) { float q = max(-k, 0.8), m = clamp(q - r + 0.7, 0.0, 1.0); F += vec4(s.rgb, 1.0) * (m * cell / (q * q)); }
    float e = k > c.a + 0.5 ? min(k, own * 1.6 + 0.2) : k; B += vec4(s.rgb, 1.0) * clamp(max(e, c.a < -0.6 ? R : 0.0) - r + 0.7, 0.0, 1.0) * (k < -0.6 ? 0.02 : 1.0);
  }
  oB = vec4(B.rgb / B.a, c.a); float al = clamp(F.a * 1.05, 0.0, 1.0); oF = vec4(F.rgb / max(F.a, 1e-4) * al, al);
}`, 'lens.discs');
    this.pFirst = new Prog(gl, FULLSCREEN_VS, `${HEAD} out vec4 o; uniform sampler2D uB, uF; uniform vec2 uPx; vec3 t(vec2 d) { vec2 u = vUv + d * uPx; vec4 f = textureLod(uF, u, 0.0); vec3 c = min(textureLod(uB, u, 0.0).rgb * (1.0 - f.a) + f.rgb, vec3(80.0)); return c; }
void main() { vec4 s = vec4(0.0); for (int i = 0; i < 5; i++) { vec3 c = t(i == 0 ? vec2(0.0) : vec2(i & 1, i >> 1 & 1) * 2.0 - 1.0); float w = (i == 0 ? 0.5 : 1.0) / (1.0 + max(c.r, max(c.g, c.b)) * 0.3); s += vec4(c, 1.0) * w; } o = vec4(s.rgb / s.a, 1.0); }`, 'lens.first');
    this.pDown = new Prog(gl, FULLSCREEN_VS, `${HEAD} out vec4 o; uniform sampler2D uT; uniform vec2 uPx; vec4 t(float x, float y) { return textureLod(uT, vUv + vec2(x, y) * uPx, 0.0); }
void main() { o = (t(-1.0, -1.0) + t(1.0, -1.0) + t(-1.0, 1.0) + t(1.0, 1.0)) * 0.125 + t(0.0, 0.0) * 0.125 + (t(-2.0, -2.0) + t(2.0, -2.0) + t(-2.0, 2.0) + t(2.0, 2.0)) * 0.03125 + (t(-2.0, 0.0) + t(2.0, 0.0) + t(0.0, 2.0) + t(0.0, -2.0)) * 0.0625; }`, 'lens.down');
    this.pUp = new Prog(gl, FULLSCREEN_VS, `${HEAD} out vec4 o; uniform sampler2D uT, uB; uniform vec2 uPx; uniform float uMix; vec4 t(float x, float y) { return textureLod(uB, vUv + vec2(x, y) * uPx, 0.0); }
void main() { vec4 s = t(0.0, 0.0) * 4.0 + (t(1.0, 0.0) + t(-1.0, 0.0) + t(0.0, 1.0) + t(0.0, -1.0)) * 2.0 + t(1.0, 1.0) + t(-1.0, 1.0) + t(1.0, -1.0) + t(-1.0, -1.0); o = mix(textureLod(uT, vUv, 0.0), s / 16.0, uMix); }`, 'lens.up');
    this.pOut = new Prog(gl, FULLSCREEN_VS, `${HEAD} out vec4 o; uniform sampler2D uT, uD, uB, uF, uBloom, uHalo; uniform vec4 uScr, uFilm; uniform vec3 uGrade; uniform vec2 uSeed, uWords; uniform float uBlur, uSharpen; ${PLACE} ${COC}
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 film(vec3 c) { // AgX, with a little more contrast and colour
  c = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104) * c;
  c = clamp((log2(max(c, 1e-10)) + 10.4) / 13.9, 0.0, 1.0); vec3 x2 = c * c, x4 = x2 * x2; c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = pow(max(c, 0.0), vec3(uGrade.x)); l = pow(max(l, 0.0), uGrade.x); c = l + (c - l) * uGrade.y;
  return clamp(mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116) * c, 0.0, 1.0);
}
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy), hi = ivec2(uScr.xy) - 1; vec3 c = texelFetch(uT, px, 0).rgb;
  vec3 n = texelFetch(uT, min(px + ivec2(0, 1), hi), 0).rgb, s = texelFetch(uT, max(px - ivec2(0, 1), ivec2(0)), 0).rgb, e = texelFetch(uT, min(px + ivec2(1, 0), hi), 0).rgb, w = texelFetch(uT, max(px - ivec2(1, 0), ivec2(0)), 0).rgb;
  vec3 mn = min(c, min(min(n, s), min(e, w))), mx = max(c, max(max(n, s), max(e, w))), amp = sqrt(clamp(min(mn, mx) / max(mx, 1e-4), 0.0, 1.0)) * -uSharpen; c = max((c + (n + s + e + w) * amp) / (1.0 + 4.0 * amp), 0.0);
#define DISC(d) disc(lin(texelFetch(uD, clamp(px + d, ivec2(0), hi), 0).r))
  if (uBlur > 0.5) {
    float k = DISC(ivec2(0)), kw = DISC(ivec2(-1, 0)), ke = DISC(ivec2(1, 0)), ks = DISC(ivec2(0, -1)), kn = DISC(ivec2(0, 1)), K = k;
    vec2 off = vec2(float(kw < k - 1.0) - float(ke < k - 1.0), float(ks < k - 1.0) - float(kn < k - 1.0)); // next to something close and blurred: its smoothed edge is in this pixel, and would stay as a sharp line
    if (dot(off, off) > 0.0) c = texelFetch(uT, clamp(px + ivec2(off) * 2, ivec2(0), hi), 0).rgb;
    // how much of this pixel is in focus is gathered over many pictures (still.ts), or the edge of a sharp thing would crawl; along such an edge its smoothed line stays whole. What is out of focus takes nothing from the sharp thing next to it
    float low = min(k, min(min(kw, ke), min(ks, kn))), clear = texelFetch(uT, px, 0).a; if (abs(kw) > abs(K)) K = kw; if (abs(ke) > abs(K)) K = ke; if (abs(ks) > abs(K)) K = ks; if (abs(kn) > abs(K)) K = kn;
    if (K > 0.0) clear = mix(clear, smoothstep(0.0, 0.35, clear), smoothstep(0.5, 1.5, K - low));
    vec2 q = gl_FragCoord.xy * 0.5 - 0.5, h = fract(q); ivec2 at = ivec2(floor(q)), end = textureSize(uB, 0) - 1; vec4 b = vec4(0.0), f = vec4(0.0);
    for (int i = 0; i < 4; i++) { ivec2 o = ivec2(i & 1, i >> 1); vec4 s = texelFetch(uB, clamp(at + o, ivec2(0), end), 0); float d = s.a - K; b += vec4(s.rgb, 1.0) * ((o.x == 1 ? h.x : 1.0 - h.x) * (o.y == 1 ? h.y : 1.0 - h.y) + 1e-3) / (0.1 + d * d); }
    c = mix(b.rgb / b.a, c, clear); for (int i = 0; i < 4; i++) f += textureLod(uF, vUv + (vec2(i & 1, i >> 1) * 2.0 - 1.0) * uScr.zw * 1.2, 0.0) * 0.25; c = c * (1.0 - f.a) + f.rgb;
  }
  vec3 b = textureLod(uBloom, vUv, 0.0).rgb, hal = textureLod(uHalo, vUv, 0.0).rgb; c = mix(c, b, uFilm.x) + max(hal - 0.6, 0.0) * vec3(1.0, 0.30, 0.09) * uFilm.y;
  c *= 1.0 - max(uWords.x * smoothstep(0.80, 0.90, vUv.y), uWords.y * smoothstep(0.42, 0.10, vUv.x) * smoothstep(0.32, 0.52, vUv.y)); // a grey filter before the lens where the words will stand
  vec2 q = vUv * 2.0 - 1.0; float r = dot(q * vec2(0.92, 0.80), q * vec2(0.92, 0.80)); c *= uGrade.z * mix(1.0, 1.0 / ((1.0 + r * 0.30) * (1.0 + r * 0.30)), uFilm.w);
  c = film(c);
  float l = dot(c, vec3(0.3, 0.6, 0.1)); vec2 g = gl_FragCoord.xy; float gr = (h(g + uSeed) + h(g * 0.5 + uSeed.yx) + h(g + uSeed * 1.7 + 9.0) - 1.5) * 0.66;
  c += gr * uFilm.z * (0.35 + 1.3 * sqrt(l) * (1.0 - l)); c += (h(g + 71.0) + h(g + 17.0) - 1.0) / 255.0; o = vec4(c, 1.0);
}`, 'lens.film');
  }
  resize(w: number, h: number): void {
    const a = w >> 1, b = h >> 1; this.a.resize(a, b); this.tile.resize(Math.ceil(a / 8), Math.ceil(b / 8)); this.wide.resize(Math.ceil(a / 8), Math.ceil(b / 8));
    if (this.far.resize(a, b)) { this.near.resize(a, b); if (this.both) this.gl.deleteFramebuffer(this.both); this.both = makeFbo(this.gl, [{ tex: this.far.tex }, { tex: this.near.tex }]); }
    for (let i = 0; i < LEVELS; i++) { this.mips[i].resize(w >> (i + 2), h >> (i + 2)); this.ups[i].resize(w >> (i + 2), h >> (i + 2)); }
  }
  /** The last picture, a sixteenth of its size: what the air grid gathers its light from. */
  get small(): Rt { return this.mips[2]; }
  /** real: the discs are already in the picture (film), only light and film are left to do. */
  render(f: Frame, v: View, L: Light, color: WebGLTexture, depth: WebGLTexture, real: boolean): void {
    const gl = this.gl, tri = this.tri, w = f.width, h = f.height, lens = optics(f), blur = !real && lens[0] > 0, scr = (p: Prog, r: Rt): Prog => p.f('uScr', r.w, r.h, 1 / r.w, 1 / r.h);
    this.a.bind(); this.pA.use(); place(this.pA, f, v); this.pA.tex('uT', 0, color).tex('uD', 1, depth).f('uScr', w, h, 1 / w, 1 / h).f('uLens', blur ? lens[0] : 0, lens[1], blur ? lens[2] : 0, blur ? lens[3] : 0); tri.draw();
    if (blur) {
      this.tile.bind(); scr(this.pTile.use().tex('uT', 0, this.a.tex), this.a); tri.draw(); this.wide.bind(); scr(this.pWide.use().tex('uT', 0, this.tile.tex), this.tile); tri.draw();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.both); gl.viewport(0, 0, this.far.w, this.far.h); scr(this.pDisc.use().tex('uT', 0, this.a.tex).tex('uW', 1, this.wide.tex).i('uTaps', f.quality === 'high' ? 44 : f.quality === 'medium' ? 32 : 18), this.a); tri.draw();
    } else { this.near.bind(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    const b = blur ? this.far : this.a;
    this.mips[0].bind(); this.pFirst.use().tex('uB', 0, b.tex).tex('uF', 1, this.near.tex).f('uPx', 1 / b.w, 1 / b.h); tri.draw();
    this.pDown.use(); for (let i = 1; i < LEVELS; i++) { const s = this.mips[i - 1]; this.mips[i].bind(); this.pDown.tex('uT', 0, s.tex).f('uPx', 1 / s.w, 1 / s.h); tri.draw(); }
    this.pUp.use(); for (let i = LEVELS - 2; i >= 0; i--) { const s = i === LEVELS - 2 ? this.mips[LEVELS - 1] : this.ups[i + 1]; this.ups[i].bind(); this.pUp.tex('uT', 0, this.mips[i].tex).tex('uB', 1, s.tex).f('uPx', 1 / s.w, 1 / s.h).f('uMix', 0.58); tri.draw(); }
    // every picture of a film moved by hand was exposed on its own
    const beat = Math.floor(f.tick * 12 + 0.5), rnd = (n: number): number => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }, flick = 1 + (rnd(beat) - 0.5) * 0.022 * smooth(0.15, 0.9, f.hand), seed = f.hand > 0.3 ? beat : Math.floor(f.t * 24);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); this.pOut.use(); place(this.pOut, f, v);
    this.pOut.tex('uT', 0, color).tex('uD', 1, depth).tex('uB', 2, b.tex).tex('uF', 3, this.near.tex).tex('uBloom', 4, this.ups[0].tex).tex('uHalo', 5, this.ups[2].tex).f('uScr', w, h, 1 / w, 1 / h).f('uLens', ...lens).f('uBlur', blur ? 1 : 0).f('uSharpen', real ? 0.03 : f.quality === 'low' ? 0.08 : 0.15)
      .f('uWords', ...L.words).f('uFilm', L.bloom, L.halo, 0.012 + 0.030 * smooth(0, 1, f.hand), L.corners).f('uGrade', L.contrast, L.colour, L.expose * flick).f('uSeed', rnd(seed) * 917, rnd(seed + 0.5) * 631); tri.draw();
  }
}
