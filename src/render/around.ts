/**
 * What stands close by: how much of the room a point still sees, and the light its neighbours throw on it (their colour in the last
 * picture). Half size; along every line the hidden directions are kept as 32 bits, so a thin sheet hides only what is behind it.
 */
import type { Frame, Quality } from '../contracts';
import { Fullscreen, FULLSCREEN_VS, type GL } from '../gl/gl';
import { HEAD, IGN, OCT, PLACE } from './glsl';
import { Prog, Rt } from './glx';
import { place, type View } from './view';

export class Around {
  readonly raw: Rt; readonly soft: Rt; private p: Partial<Record<Quality, Prog>> = {}; private make: (lines: number, steps: number, late: boolean) => Prog; private pBlur: Prog;
  constructor(gl: GL, private tri: Fullscreen) {
    this.raw = new Rt(gl, gl.RGBA16F, 'nearest'); this.soft = new Rt(gl, gl.RGBA16F, 'nearest');
    const make = (lines: number, steps: number, late: boolean): Prog => new Prog(gl, FULLSCREEN_VS, `${HEAD} out vec4 o; uniform sampler2D uD, uN, uLit; ${PLACE} ${OCT} ${IGN}
uniform vec4 uScr; uniform vec3 uRight, uUpv, uFwd; uniform vec2 uTan; uniform float uSeed, uRad, uThick, uBounce; uniform mat4 uPrev;
vec3 at(ivec2 q, out float d) { d = texelFetch(uD, q, 0).r; float z = lin(d); return vec3(((vec2(q) + 0.5) * uScr.zw * 2.0 - 1.0) * uTan * z, z); }
float count(uint v) { v = v - ((v >> 1) & 0x55555555u); v = (v & 0x33333333u) + ((v >> 2) & 0x33333333u); return float((((v + (v >> 4)) & 0x0F0F0F0Fu) * 0x01010101u) >> 24); }
vec3 cam(vec3 n) { return vec3(dot(n, uRight), dot(n, uUpv), dot(n, uFwd)); }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy) * 2, hi = ivec2(uScr.xy) - 1; float d; vec3 P = at(min(c, hi), d); o = vec4(0.0, 0.0, 0.0, 1.0); if (d >= 1.0) return;
  vec3 n = cam(unoct(texelFetch(uN, c, 0).xy)), V = -normalize(P); P += V * P.z * 0.0006;
  float n1 = ign(gl_FragCoord.xy + uSeed), n2 = fract(n1 * 17.31 + 0.37), far = clamp(uRad / (P.z * uTan.y) * 0.5 * uScr.y, 3.0, uScr.y * 0.42);
  vec4 was = uPrev * vec4(uOrg + ray((vec2(c) + 0.5) * uScr.zw) * P.z, 1.0); vec2 move = was.xy / was.w * 0.5 + 0.5 - (vec2(c) + 0.5) * uScr.zw;
  vec3 sum = vec3(0.0); float open = 0.0, all = 0.0;
  for (int i = 0; i < ${lines}; i++) {
    float w = (float(i) + n1) * ${(Math.PI / lines).toFixed(6)}; vec2 dir = vec2(cos(w), sin(w)); vec3 D = vec3(dir, 0.0); D = normalize(D - V * dot(D, V));
    float nd = dot(n, D), nv = dot(n, V), len = sqrt(nd * nd + nv * nv) + 1e-4, tilt = atan(nd, nv); uint hid = 0u;
    for (int s = -1; s <= 1; s += 2) for (int k = 0; k < ${steps}; k++) {
      float t = (float(k) + n2 + 0.08) / ${steps}.0; ivec2 q = c + ivec2(dir * float(s) * (far * t * t + 1.6)); if (any(lessThan(q, ivec2(0))) || any(greaterThan(q, hi))) break;
      float e; vec3 S = at(q, e); if (e >= 1.0) continue; vec3 v = S - P; float l = length(v), fade = clamp(1.6 - 1.6 * l / uRad, 0.0, 1.0); if (fade <= 0.0) continue;
      vec3 b = v - V * (uThick + l * 0.12); vec2 h = vec2(atan(dot(v, D), dot(v, V)), atan(dot(b, D), dot(b, V))); h = 0.5 + 0.5 * sin(clamp(h - tilt, -1.5708, 1.5708)); if (h.x > h.y) h = h.yx;
      uint from = uint(clamp(h.x * 32.0 + 0.5, 0.0, 32.0)), to = uint(clamp(h.y * 32.0 + 0.5, 0.0, 32.0)); if (to <= from) continue;
      uint bits = (to - from >= 32u ? 0xFFFFFFFFu : ((1u << (to - from)) - 1u)) << from, fresh = bits & ~hid; if (fresh == 0u) continue;
      if (uBounce > 0.0) { vec3 m = cam(unoct(texelFetch(uN, q, 0).xy)); float faces = clamp(dot(m, -v) / l * 4.0 + 0.2, 0.0, 1.0); if (faces > 0.0) sum += min(textureLod(uLit, (vec2(q) + 0.5) * uScr.zw + move, 0.0).rgb, vec3(24.0)) * (count(fresh) / 32.0 * faces * fade * len); }
      if (fade > n1 * 0.8) hid |= bits;
    }
    open += (1.0 - count(hid) / 32.0) * len; all += len;
  }
  o = vec4(sum / all * uBounce, open / all);
}`, `around.${lines}`, undefined, late);
    this.make = make;
    this.pBlur = new Prog(gl, FULLSCREEN_VS, `${HEAD} out vec4 o; uniform sampler2D uT, uD, uN; ${PLACE} ${OCT} uniform vec4 uScr;
void main() { ivec2 c = ivec2(gl_FragCoord.xy), hi = ivec2(uScr.xy) - 1; float z = lin(texelFetch(uD, c * 2, 0).r); vec3 n = unoct(texelFetch(uN, c * 2, 0).xy); vec4 s = vec4(0.0); float w = 0.0;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { ivec2 q = clamp(c + ivec2(x, y), ivec2(0), hi); float k = exp(-abs(lin(texelFetch(uD, q * 2, 0).r) - z) / (z * 0.006)) * pow(max(dot(unoct(texelFetch(uN, q * 2, 0).xy), n), 0.0), 6.0) * (abs(x) == 2 ? 0.5 : 1.0) * (abs(y) == 2 ? 0.5 : 1.0) + 1e-5; s += texelFetch(uT, q, 0) * k; w += k; } o = s / w; }`, 'around.blur');
  }
  /** Made when a tier first asks for it (low has none); true once it can be used without waiting. */
  ready(t: Quality, late: boolean): boolean { return t === 'low' || (this.p[t] ??= t === 'high' ? this.make(2, 6, late) : this.make(1, 6, late)).begin().done; }
  render(f: Frame, v: View, depth: WebGLTexture, normal: WebGLTexture, lit: WebGLTexture | null, prev: Float32Array, seed: number): void {
    const w = f.width >> 1, h = f.height >> 1; this.raw.resize(w, h); this.soft.resize(w, h);
    const t = f.quality === 'high' ? 'high' : 'medium'; this.ready(t, false); this.raw.bind(); const p = this.p[t]!; p.use(); place(p, f, v);
    p.tex('uD', 0, depth).tex('uN', 1, normal).tex('uLit', 2, lit).f('uScr', f.width, f.height, 1 / f.width, 1 / f.height).v3('uRight', v.right).v3('uUpv', v.up).v3('uFwd', v.fwd).f('uTan', v.tan[0], v.tan[1])
      .f('uSeed', seed).f('uRad', f.cam.dist * 0.30).f('uThick', f.cam.dist * 0.008).f('uBounce', lit ? 1 : 0).m4('uPrev', prev);
    this.tri.draw();
    this.soft.bind(); this.pBlur.use(); place(this.pBlur, f, v); this.pBlur.tex('uT', 0, this.raw.tex).tex('uD', 1, depth).tex('uN', 2, normal).f('uScr', w, h, 1 / w, 1 / h); this.tri.draw();
  }
}
