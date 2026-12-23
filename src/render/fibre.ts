/** The sheet itself: a few thousand fibres laid down at random, pressed, and photographed once. Tiles in both directions; xy = slope, z = light and dark flecks, w = height. */
import { Fullscreen, FULLSCREEN_VS, whenReady, type GL } from '../gl/gl';
import { HEAD } from './glsl';
import { makeFbo, makeTex, Prog } from './glx';

const N = 1024, FIBRES = 5200, SEG = 6;

export function bakeFibre(gl: GL, tri: Fullscreen): WebGLTexture {
  const out = makeTex(gl, { format: gl.RGBA8, w: N, levels: Math.log2(N) + 1, filter: 'mip', wrap: gl.REPEAT, aniso: 8 });
  const strokes = new Prog(gl, `#version 300 es
precision highp float; out vec2 vS; flat out vec2 vA;
vec4 h4(float n) { return fract(sin(vec4(n, n + 1.3, n + 2.9, n + 4.7) * vec4(12.9898, 78.233, 37.719, 57.583)) * 43758.5453); }
void main() { // one bent strip; four copies, so that what leaves on one side comes back on the other
  float id = float(gl_InstanceID >> 2) + 1.0; vec4 a = h4(id * 0.731), b = h4(id * 1.917 + 3.0); int c = gl_InstanceID & 3;
  float t = float(gl_VertexID >> 1) / ${SEG}.0, side = float(gl_VertexID & 1) * 2.0 - 1.0, len = mix(0.012, 0.075, b.x * b.x), wide = mix(0.0009, 0.0021, b.y), w = a.z * 6.2832 + (b.z - 0.5) * 2.4 * (t - 0.5), bend = (b.w - 0.5) * 1.6;
  vec2 d = vec2(cos(w), sin(w)), o = vec2(-d.y, d.x), p = a.xy + d * (t - 0.5) * len + o * (bend * (t - 0.5) * (t - 0.5) * len + side * wide * (1.0 - pow(abs(t * 2.0 - 1.0), 4.0) * 0.8));
  p -= vec2(c & 1, c >> 1) * step(0.5, a.xy) * 1.0 - vec2(c & 1, c >> 1) * (1.0 - step(0.5, a.xy));
  vS = vec2(side, t); vA = vec2(mix(0.10, 0.42, a.w * a.w), h4(id * 5.1).x); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`, `#version 300 es
precision highp float; in vec2 vS; flat in vec2 vA; out vec4 o;
void main() { float r = 1.0 - vS.x * vS.x; o = vec4(vA.x * r, vA.y > 0.80 ? r * 0.55 : 0.0, vA.y < 0.13 ? r * 0.6 : 0.0, 1.0); }`, 'fibre.strokes');
  // in two steps, how high the sheet is and then how it slopes: with everything in one, five times over, the compiler needed 1.2 s for it
  const heap = new Prog(gl, FULLSCREEN_VS, `${HEAD} out vec4 o; uniform sampler2D uS;
float h(ivec2 p, int m) { p = ((p % m) + m) % m; uint n = uint(p.x) * 1597334677u ^ uint(p.y) * 3812015801u ^ uint(m) * 2912667907u; n = (n ^ (n >> 15)) * 2246822519u; return float((n ^ (n >> 13)) & 0xffffu) / 65535.0; }
float no(vec2 u, int m) { vec2 p = u * float(m); ivec2 i = ivec2(floor(p)); vec2 f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(h(i, m), h(i + ivec2(1, 0), m), f.x), mix(h(i + ivec2(0, 1), m), h(i + ivec2(1, 1), m), f.x), f.y); }
float high(vec2 u) { return texture(uS, u).r * 0.85 + (no(u, 230) - 0.5) * 0.42 + (no(u + 0.31, 118) - 0.5) * 0.50 + (no(u + 0.17, 47) - 0.5) * 0.42 + (no(u + 0.7, 460) - 0.5) * 0.18; }
void main() { o = vec4(high(vUv), no(vUv + 0.4, 9) * 0.5 + no(vUv + 0.9, 21) * 0.3 + no(vUv + 0.2, 47) * 0.2, 0.0, 1.0); }`, 'fibre.heap');
  const press = new Prog(gl, FULLSCREEN_VS, `${HEAD} out vec4 o; uniform sampler2D uS, uT;
vec2 at(int x, int y) { return texelFetch(uT, (ivec2(gl_FragCoord.xy) + ivec2(x, y)) & ${N - 1}, 0).rg; }
void main() {
  vec2 t = at(0, 0); float c = t.x, dx = at(1, 0).x - at(-1, 0).x, dy = at(0, 1).x - at(0, -1).x;
  vec4 s = texture(uS, vUv); float cloud = t.y, fleck = 0.5 + (min(s.g, 1.0) - min(s.b, 1.0)) * 0.42 + (cloud - 0.5) * 0.34 + (c - 0.55) * 0.10;
  o = vec4(clamp(vec2(dx, dy) * 0.9 + 0.5, 0.0, 1.0), clamp(fleck, 0.0, 1.0), clamp(c * 0.6 + 0.2, 0.0, 1.0));
}`, 'fibre.press');
  whenReady(() => {
    const raw = makeTex(gl, { format: gl.RGBA16F, w: N, wrap: gl.REPEAT }), high = makeTex(gl, { format: gl.RG32F, w: N, filter: 'nearest' }), h = makeFbo(gl, [{ tex: high }]), a = makeFbo(gl, [{ tex: raw }]), b = makeFbo(gl, [{ tex: out }]), none = gl.createVertexArray()!;
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindFramebuffer(gl.FRAMEBUFFER, a); gl.viewport(0, 0, N, N); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); strokes.use(); gl.bindVertexArray(none); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, FIBRES * 4); gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, h); heap.use().tex('uS', 0, raw); tri.draw(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); press.use().tex('uS', 0, raw).tex('uT', 1, high); tri.draw();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, out); gl.generateMipmap(gl.TEXTURE_2D);
    for (const x of [a, b, h]) gl.deleteFramebuffer(x); gl.deleteTexture(raw); gl.deleteTexture(high); gl.deleteVertexArray(none);
  });
  return out;
}
