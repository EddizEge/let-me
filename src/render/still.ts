/** Many pictures become one: over time while the page plays (every picture looks through another corner of the pixel), or summed up for a film picture. */
import type { Frame } from '../contracts';
import { Fullscreen, FULLSCREEN_VS, type GL } from '../gl/gl';
import { HEAD, PLACE } from './glsl';
import { Prog, Rt } from './glx';
import { COC, optics } from './lens';
import { place, type View } from './view';

export class Still {
  private hist: [Rt, Rt]; private flip = 0; private fresh = true; private p: Prog; private sum: [Rt, Rt]; private pAdd: Prog;
  constructor(gl: GL, private tri: Fullscreen) {
    this.hist = [new Rt(gl, gl.RGBA16F), new Rt(gl, gl.RGBA16F)]; this.sum = [new Rt(gl, gl.RGBA32F, 'nearest'), new Rt(gl, gl.RGBA32F, 'nearest')];
    this.p = new Prog(gl, FULLSCREEN_VS, `${HEAD} out vec4 o; uniform sampler2D uCur, uD, uHist; ${PLACE} uniform mat4 uPrev; uniform vec2 uJit; uniform vec4 uScr; uniform float uCut, uKeep;
${COC}vec3 enc(vec3 c) { c /= 1.0 + max(c.r, max(c.g, c.b)); return vec3(dot(c, vec3(0.25, 0.5, 0.25)), dot(c, vec3(0.5, 0.0, -0.5)), dot(c, vec3(-0.25, 0.5, -0.25))); }
vec3 dec(vec3 y) { vec3 c = max(vec3(y.x + y.y - y.z, y.x + y.z, y.x - y.y - y.z), 0.0); return c / max(1.0 - max(c.r, max(c.g, c.b)), 1e-3); }
bool broken(vec3 c) { return (floatBitsToUint(c.r + c.g + c.b) & 0x7f800000u) == 0x7f800000u; }
vec3 history(vec2 uv) { // Catmull-Rom in five taps
  vec2 p = uv * uScr.xy, c = floor(p - 0.5) + 0.5, f = p - c, f2 = f * f, f3 = f2 * f, w0 = -0.5 * f3 + f2 - 0.5 * f, w1 = 1.5 * f3 - 2.5 * f2 + 1.0, w2 = -1.5 * f3 + 2.0 * f2 + 0.5 * f, w3 = 0.5 * f3 - 0.5 * f2, w12 = w1 + w2;
  vec2 t0 = (c - 1.0) * uScr.zw, t3 = (c + 2.0) * uScr.zw, t12 = (c + w2 / w12) * uScr.zw;
  vec4 s = vec4(textureLod(uHist, vec2(t12.x, t0.y), 0.0).rgb, 1.0) * (w12.x * w0.y) + vec4(textureLod(uHist, vec2(t0.x, t12.y), 0.0).rgb, 1.0) * (w0.x * w12.y) + vec4(textureLod(uHist, t12, 0.0).rgb, 1.0) * (w12.x * w12.y)
    + vec4(textureLod(uHist, vec2(t3.x, t12.y), 0.0).rgb, 1.0) * (w3.x * w12.y) + vec4(textureLod(uHist, vec2(t12.x, t3.y), 0.0).rgb, 1.0) * (w12.x * w3.y);
  return max(s.rgb / s.a, 0.0);
}
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy), hi = ivec2(uScr.xy) - 1; vec2 j = uJit * 0.5 * uScr.xy;
  vec3 sum = vec3(0.0), m1 = vec3(0.0), m2 = vec3(0.0); float wt = 0.0, zn = 1.0, clear = 0.0, c0 = 1.0, c1 = 0.0; ivec2 zp = px;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    ivec2 q = clamp(px + ivec2(x, y), ivec2(0), hi); vec3 c = texelFetch(uCur, q, 0).rgb; if (broken(c)) c = vec3(0.0); vec3 e = enc(clamp(c, 0.0, 2000.0));
    vec2 o = vec2(x, y) - j; float w = exp(-2.3 * dot(o, o)); sum += e * w; wt += w; m1 += e; m2 += e * e;
    float z = texelFetch(uD, q, 0).r, s = 1.0 - SOFT(disc(lin(z))); if (z < zn) { zn = z; zp = q; } clear += s * w; c0 = min(c0, s); c1 = max(c1, s); // how much of the pixel is in focus: for the lens
  }
  vec3 cur = sum / wt; vec2 at = (vec2(zp) + 0.5) * uScr.zw; float d = texelFetch(uD, zp, 0).r; vec3 dir = ray(at);
  vec4 pc = d >= 1.0 ? uPrev * vec4(dir, 0.0) : uPrev * vec4(uOrg + dir * lin(d), 1.0);
  vec2 off = pc.xy / pc.w * 0.5 + 0.5 - (at - uJit * 0.5), uv = vUv + off;
  if (uCut > 0.5 || pc.w <= 0.0 || any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) { o = vec4(dec(cur), clear / wt); return; }
  m1 /= 9.0; vec3 sd = sqrt(max(m2 / 9.0 - m1 * m1, 0.0)); float speed = length(off * uScr.xy);
  vec3 h = enc(history(uv)), box = sd * mix(1.5, 1.0, clamp(speed * 0.2, 0.0, 1.0)) + 0.0006, dl = h - m1; vec3 u = abs(dl / box); float mx = max(u.x, max(u.y, u.z)); if (mx > 1.0) h = m1 + dl / mx;
  float now = max(uKeep, clamp(speed * 0.010, 0.0, 0.10)); o = vec4(dec(mix(h, cur, now)), mix(clamp(textureLod(uHist, uv, 0.0).a, c0, c1), clear / wt, now));
}`, 'still.time');
    this.pAdd = new Prog(gl, FULLSCREEN_VS, `${HEAD} out vec4 o; uniform sampler2D uA, uB; uniform float uK;
void main() { vec4 a = texelFetch(uA, ivec2(gl_FragCoord.xy), 0); if ((floatBitsToUint(a.r + a.g + a.b) & 0x7f800000u) == 0x7f800000u) a = vec4(0.0); o = mix(texelFetch(uB, ivec2(gl_FragCoord.xy), 0), vec4(min(a.rgb, vec3(400.0)), 1.0), uK); }`, 'still.sum', undefined, true);
  }
  /** The last finished picture: what neighbours throw their light with. */
  get last(): Rt { return this.hist[this.flip]; }
  resize(w: number, h: number): void { for (const r of this.hist) if (r.resize(w, h)) this.fresh = true; }
  cut(): void { this.fresh = true; }
  time(f: Frame, v: View, color: WebGLTexture, depth: WebGLTexture, prev: Float32Array): Rt {
    const old = this.hist[this.flip], cur = this.hist[(this.flip ^= 1)]; cur.bind(); this.p.use(); place(this.p, f, v);
    this.p.tex('uCur', 0, color).tex('uD', 1, depth).tex('uHist', 2, old.tex).m4('uPrev', prev).f('uJit', v.jitter[0], v.jitter[1]).f('uScr', f.width, f.height, 1 / f.width, 1 / f.height).f('uCut', this.fresh ? 1 : 0).f('uKeep', 0.07).f('uLens', ...optics(f));
    this.tri.draw(); this.fresh = false; return cur;
  }
  /** Picture i of a film picture: the running mean, in full precision. */
  add(i: number, color: WebGLTexture, w: number, h: number): Rt {
    for (const r of this.sum) r.resize(w, h); const a = this.sum[i & 1], b = this.sum[(i & 1) ^ 1]; a.bind(); this.pAdd.use().tex('uA', 0, color).tex('uB', 1, b.tex).f('uK', 1 / (i + 1)); this.tri.draw(); return a;
  }
}
