/**
 * What a surface is made of, before any light falls on it. hand = 1: coloured paper, cut and folded by somebody;
 * towards 0 the fibres are pressed flat, the edges come true, the colour goes, a glaze grows over it, and it is porcelain.
 * Written into three pictures: 0 = colour (square root), thinness; 1 = normal, hand, gloss (+2 = metal); 2 = light of its own.
 */
import { OCT, UNIFORMS } from './glsl';

/**
 * The same paper in words a compiler gets through in 0.2 s instead of 0.4: for what comes later in browsers that compile while the story is already playing (Firefox). Another
 * dice for wear and pencil, no fingerprints, and where the lamp of 2076 never shines nobody asks for it (handmade = false).
 */
const hasty = (handmade: boolean) => (s: string): string => {
  const cut = (t: string, a: string, b: string, to: string): string => { const i = t.indexOf(a), j = t.indexOf(b, i); return i < 0 || j < 0 ? t : t.slice(0, i) + to + t.slice(j); };
  s = cut(s, 'float h21(vec2 p) {', 'float wob(', 'float h21(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\n');
  s = cut(s, 'float wob(', '/** Grain', 'float wob(float x, float s) { return clamp(textureLod(uFibre, vec2(x * 0.021, s * 0.377), 0.0).w * 3.0 - 1.0, 0.0, 1.0); }\n');
  s = cut(s, 'if (vEdge < 0.5 && small > 26.0', '  if (vEdge > 0.5)', '}\n'); return handmade ? s : s.replace('stays ? 1.0 : handAt(w)', 'stays ? 1.0 : uHand');
};
/**
 * packed: all three pictures in one target of 128 bits. Direct3D compiles a program for a single target while it links, and once more, on the spot, when it first draws
 * into three: 0.4 s of standing still for every new kind of thing in the story, 14 s in all. With one target nothing is left to compile. UNPACK lays the three out again.
 */
export const PAINT = (packed: boolean, quick = false, handmade = true): string => (quick ? hasty(handmade) : (s: string): string => s)(`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec3 vRel, vNor; in vec4 vUv; flat in vec4 vInk; flat in vec2 vSeed; flat in float vGlow; in float vEdge; in vec3 vIn, vLocal;
${packed ? 'out uvec4 oAll;' : 'layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec3 o2;'}
${UNIFORMS}
${OCT}
uniform sampler2D uFibre;
uniform vec3 uHalf;
float h21(vec2 p) { uvec2 b = floatBitsToUint(p + 0.0); uint n = b.x * 2654435769u ^ (b.y ^ 1779033703u) * 3144134277u; n = (n ^ n >> 15) * 2654435769u; n = (n ^ n >> 13) * 3144134277u; return float((n ^ n >> 16) >> 8) / 16777216.0; }
float wob(float x, float s) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h21(vec2(i, s)), h21(vec2(i + 1.0, s)), f); }
/** Grain of the sheet; as the camera leaves, one size fades into the next, so there is always paper to see and never a shimmer. */
vec4 fibre(vec2 uv) { vec4 a = texture(uFibre, uv * uGrain.x, uGrain.w) - 0.5, b = texture(uFibre, uv * uGrain.y + 0.37, uGrain.w) - 0.5; float m = uGrain.z; return mix(a, b, m) / sqrt(m * m + (1.0 - m) * (1.0 - m)); }

void main() {
  vec3 v = -normalize(vRel), w = vRel + uEye, dx = dFdx(vRel), dy = dFdy(vRel), g = cross(dx, dy), n = normalize(vNor);
  if (dot(g, v) < 0.0) g = -g; if (dot(n, g) < 0.0) n = -n;                                        // the side we look at
  vec2 ux = dFdx(vUv.xy), uy = dFdy(vUv.xy); vec3 q1 = cross(dy, n), q2 = cross(n, dx), T = q1 * ux.x + q2 * uy.x, B = q1 * ux.y + q2 * uy.y; T *= inversesqrt(max(dot(T, T), 1e-30)); B *= inversesqrt(max(dot(B, B), 1e-30));
  int stuff = int(vInk.a + 0.5); bool bead = distance(w, uBead.xyz) < uBead.w, stays = bead || stuff != 5 && vGlow > 0.0 && vGlow < 0.001; float hand = stays ? 1.0 : handAt(w), clay = 1.0 - hand, px = max(length(ux), length(uy)) + 1e-9, unit = uUnit;
  vec3 ink = pow(vInk.rgb, vec3(2.2)), col = ink, own = vec3(0.0); float thin = 0.0, gloss = 0.0;
  vec2 seed = fract(vSeed * vec2(17.31, 7.77) + vSeed.yx * 3.1) * 31.0; float rnd = h21(vSeed * 3.7 + 0.11), rnd2 = h21(vSeed * 5.3 + 2.7);
  if (stuff == 0) thin = 0.18; else if (stuff == 2) thin = 0.62; else if (stuff == 3) thin = 0.12;

  // the sheet. What was turned on a lathe or rolled takes its grain from where it is, not from its many small faces
  vec2 sheet = vUv.xy; if (vUv.z <= 0.0 && vUv.w > 0.0) { vec3 q = vIn * uHalf; sheet = abs(vLocal.y) > 0.62 ? q.xz : vec2(abs(q.x) + abs(q.z) > 1e-7 ? atan(q.x, q.z) * uHalf.x : 0.0, q.y); vec2 e = max(fwidth(sheet), 1e-9); if (e.x > px * 9.0) sheet.x = 0.0; }
  vec4 f = fibre(sheet + seed), wide = texture(uFibre, (sheet + seed.yx) * uGrain.x * 0.043) - 0.5; float rough = hand * hand;
  float red = smoothstep(3.0, 6.0, ink.r / max(max(ink.g, ink.b), 1e-3)) * step(0.02, ink.r); // the thread between two people: the only thing that never turns into porcelain
  col *= mix(1.0, 0.94 + 0.12 * rnd, hand); col *= vec3(1.0) + (vec3(rnd2, 0.5, 1.0 - rnd2) - 0.5) * 0.045 * hand;
  float tooth = stuff == 1 ? 1.15 : stuff == 6 ? 1.35 : stuff == 2 || stuff == 4 || stuff == 7 ? 0.45 : 1.0;
  col *= 1.0 + (f.z * 0.42 + wide.z * 0.13) * hand * tooth;
  // folds, cuts, and the traces of the one who made them
  vec2 hf = vUv.zw, bend = vec2(0.0);
  if (hf.x > 0.0 && hf.y > 0.0) {
    vec2 d = hf - abs(vUv.xy), s = sign(vUv.xy); float small = min(hf.x, hf.y), r = min(mix(7.5, 1.5, smoothstep(0.0, 0.7, hand)) * unit, small * mix(0.92, 0.4, hand)), show = smoothstep(0.35, 1.6, r / px);
    vec2 t = clamp(1.0 - d / r, 0.0, 1.0); bend = s * t * mix(t, vec2(1.0), 0.35) * show * 0.95;
    float e = min(d.x, d.y), along = (d.x < d.y ? vUv.y : vUv.x) / unit, which = d.x < d.y ? s.x : s.y + 5.0, luck = h21(vec2(which, rnd * 9.0)), scale = smoothstep(5.0, 20.0, small / unit) * hand, fat = max(0.50, px / unit * 0.62), pale = min(1.0, 0.50 / fat);
    if (vEdge < 0.5 && scale > 0.0) {
      // pencil: where the ruler lay. It keeps a little off the fold, runs over the corner and catches on the tooth of the paper
      float off = 1.6 + 2.6 * h21(vec2(luck, 2.0)) + 0.35 * wob(along * 0.02 + rnd * 40.0, which), line = 1.0 - smoothstep(fat * 0.45, fat * 1.35, abs(e / unit - off));
      float lead = line * step(luck, 0.70) * (0.45 + 0.55 * wob(along * 0.013 + luck * 30.0, 3.0)) * clamp(0.75 + f.w * 1.6, 0.0, 1.3) * pale;
      col = mix(col, vec3(0.055, 0.052, 0.048), clamp(lead * 0.62, 0.0, 0.8) * scale);
      // the cut or the fold itself: the colour is only on the surface, underneath the card is pale; hands have rubbed the corners
      float width = 0.75 + 1.15 * wob(along * 0.045 + rnd * 9.0, 1.0) * wob(along * 0.31, 8.0) + 0.4 * step(fract(luck * 3.7), 0.4), wear = 1.0 - smoothstep(max(width * 0.45, px / unit * 0.3), max(width * 1.1, px / unit), e / unit);
      wear *= 0.62 + 0.38 * smoothstep(0.3, 0.7, wob(along * 0.09, 4.0)); float corner = 1.0 - smoothstep(2.0, 7.0, length(d) / unit + f.w * 5.0); wear = max(wear, corner * 0.85);
      col = mix(col, mix(col * 1.25, vec3(0.80, 0.77, 0.71), 0.62), wear * scale * mix(0.5, 1.0, show));
      // glue that came out at the seam
      float seam = step(0.60, fract(luck * 7.3)), bead = seam * smoothstep(0.52, 0.72, wob(along * 0.035 + luck * 11.0, 5.0)), run = 1.2 + 4.2 * wob(along * 0.12, 6.0) * bead, glue = seam * (1.0 - smoothstep(run * 0.7, run, e / unit)) * mix(0.35, 1.0, bead) * scale;
      gloss = max(gloss, 0.80 * glue); col *= 1.0 - 0.16 * glue; f.xy *= 1.0 - 0.8 * glue;
    }
    if (vEdge < 0.5 && small > 26.0 * unit && fract(rnd * 13.7) < 0.22) { // somebody held it here
      vec2 c = (vec2(h21(vec2(rnd, 4.0)), h21(vec2(rnd, 6.0))) - 0.5) * 1.5 * (hf - 14.0 * unit), q = (vUv.xy - c) / unit; float w = rnd2 * 6.28; q = mat2(cos(w), -sin(w), sin(w), cos(w)) * q; vec2 b = q / vec2(6.2, 8.6); float in1 = 1.0 - smoothstep(0.62, 1.0, length(b) + f.w * 0.5);
      if (in1 > 0.0) { vec2 h = q - vec2(0.8, -2.0); float swirl = length(h * vec2(1.0, 0.72)) + 1.1 * sin(atan(h.y, h.x) * 2.0 + 0.7) + 0.5 * wide.z; float ridge = mix(0.55, smoothstep(-0.25, 0.55, sin(swirl * 4.6)), clamp(1.35 - 1.3 * px / unit, 0.0, 1.0)); col *= 1.0 - 0.17 * in1 * ridge * hand * hand; }
    }
  }
  if (vEdge > 0.5) { float lay = texture(uFibre, vec2(vUv.x * uGrain.x * 0.7, vUv.y * uGrain.x * 5.0) + seed).z - 0.5; col = mix(col, mix(col, vec3(0.80, 0.77, 0.71), 0.5) * (1.0 + lay * 0.6), hand); thin *= 0.5; } // the white heart of the card
  vec2 bump = (f.xy * 0.18 * tooth + wide.xy * 0.07) * mix(0.10, 1.0, rough) * smoothstep(0.02, 0.22, hand);
  if (vUv.z > 0.0) bump += wide.xy * 0.012 * clay;                                                                   // no glaze runs perfectly flat

  n = normalize(n - (T * bump.x + B * bump.y) + T * bend.x + B * bend.y); n = normalize(n + v * max(0.0, 0.10 - dot(n, v)));                     // a rounded edge still faces the lens

  // paper -> glazed white
  float grey = dot(ink, vec3(0.30, 0.59, 0.11)), most = max(max(ink.r, ink.g), max(ink.b, 0.04)); vec3 hue = ink / most;
  vec3 china = vec3(0.835, 0.838, 0.842) * mix(vec3(1.0), hue, 0.13) * mix(0.80, 1.0, smoothstep(0.0, 0.42, grey)) * (0.985 + 0.03 * rnd);
  if (stuff == 4) { gloss = mix(0.62, 0.93, clay) + 2.0; col = mix(col, mix(col, vec3(0.80, 0.74, 0.62), 0.55), clay); thin = 0.0; }
  else if (stuff == 7) { gloss = 0.86; col = mix(col * 0.8, mix(vec3(0.60, 0.70, 0.74), hue * 0.8, 0.35), clay * 0.8); n = normalize(n + (T * wide.x + B * wide.y) * 0.16); }
  else { col = mix(col, china, smoothstep(0.03, 1.0, clay) * (1.0 - red)); thin = mix(thin, stuff == 2 ? 0.55 : 0.0, clay); hand = max(hand, red); }

  // what glows: a lamp in the upper middle of the thing. Its inside is lit by it, its outside lets it through like a lantern
  own = ink * max(red * uMore.x * 0.6, bead ? uMore.y : 0.0); // the thread, and the wooden bead at its end, which nobody has replaced: the last warm thing in a dark room
  if (stuff == 5) { own = ink * (vGlow > 0.0 ? vGlow : 1.0) * 7.0; col = ink; thin = 0.0; }
  else if (vGlow > 0.001) {
    vec3 at = (vec3(0.0, 0.42, 0.0) - vIn) * uHalf; float l = length(at) + 1e-5, far = l / (max(max(uHalf.x, uHalf.y), uHalf.z) + 1e-5);
    own = ink * vGlow * 3.0 * mix(1.35 / (0.30 + 1.6 * far * far), 1.0, 0.25 + 0.5 * clay);
  }
  // + 4 in the second picture's third number: a bent surface
  ${packed ? 'vec4 o0, o1; vec3 o2;' : ''} o0 = vec4(sqrt(clamp(col, 0.0, 1.0)), thin); o1 = vec4(oct(n), hand + (length(fwidth(vNor)) * unit > 1e-5 * length(fwidth(vRel)) ? 4.0 : 0.0), gloss); o2 = own;
  ${packed ? `uvec4 c = uvec4(clamp(o0, 0.0, 1.0) * 255.0 + 0.5); uint a = packHalf2x16(clamp(o2.rg, 0.0, 6e4)), b = packHalf2x16(vec2(clamp(o2.b, 0.0, 6e4), 0.0));
  oAll = uvec4(c.r | c.g << 8 | c.b << 16 | c.a << 24, packHalf2x16(o1.xy), packHalf2x16(o1.zw), (a & 0x7FF0u) >> 4 | (a >> 16 & 0x7FF0u) << 7 | (b & 0x7FE0u) << 17);` : ''}
}`);
export const UNPACK = `#version 300 es
precision highp float; precision highp int; uniform highp usampler2D uAll; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec3 o2;
void main() {
  uvec4 a = texelFetch(uAll, ivec2(gl_FragCoord.xy), 0); o0 = vec4(a.x & 255u, a.x >> 8 & 255u, a.x >> 16 & 255u, a.x >> 24) / 255.0;
  o1 = vec4(unpackHalf2x16(a.y), unpackHalf2x16(a.z)); o2 = vec3(unpackHalf2x16((a.w & 0x7FFu) << 4 | (a.w >> 11 & 0x7FFu) << 20), unpackHalf2x16(a.w >> 22 << 5).x);
}`;
