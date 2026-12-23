/** Light on paper and on porcelain: one pass over the whole picture. */
import { R, type Quality } from '../contracts';
import { AIR } from './air';
import { HEAD, IGN, OCT, PLACE } from './glsl';

const TAPS: Record<Quality, [number, number]> = { low: [0, 5], medium: [6, 9], high: [12, 14] }; // to find what throws the shadow (closer together in the middle: thin things right in front of the paper count, too); to soften it

/** The room the glaze mirrors: a big soft box where the key light stands, a strip behind the scene, a dim floor. No map: it moves with the light plan. */
export const STUDIO = `
uniform vec3 uKeyDir, uBoxX, uBoxY, uBoxCol, uRimDir, uRimCol, uUp, uDown, uPane;
vec3 studio(vec3 d, float rough, float lamp) {
  float soft = 0.05 + rough * 1.1; vec3 c = mix(uDown, uUp, smoothstep(-0.35 - rough * 0.4, 0.45 + rough * 0.4, d.y)) * (0.75 + 0.45 * smoothstep(-0.2, 1.0, d.y));
  float z = dot(d, uKeyDir); if (z > 0.0) { vec2 q = abs(vec2(dot(d, uBoxX), dot(d, uBoxY)) / max(z, 1e-3)); float s = min(soft, uPane.y * 1.2); vec2 e = 1.0 - smoothstep(uPane.xy - s * 0.5, uPane.xy + s, q), x = smoothstep(vec2(0.0), vec2(0.02 + s * 0.4), q); c += lamp * uBoxCol * e.x * e.y * mix(1.0, x.x * x.y, uPane.z) / (1.0 + rough * 2.2) * min(1.0, uPane.x * uPane.y / (soft * soft)); }
  float k = dot(d, uRimDir); c += uRimCol * smoothstep(0.87 - soft * 0.5, 0.965 + soft * 0.03, k) / (1.0 + rough * 2.0);
  return c;
}`;

export const SHADE = (q: Quality): string => {
  const [find, blur] = TAPS[q];
  return `${HEAD}precision highp sampler2DShadow; precision highp sampler3D;
#define FIND ${find}
#define BLUR ${blur}
#define TIER ${q === 'high' ? 2 : q === 'medium' ? 1 : 0}
out vec4 o;
uniform sampler2D u0, u1, u2, uD, uAo, uKeyRaw, uBulbRaw; uniform sampler2DShadow uKeyMap, uBulbMap;
${PLACE}
${OCT}
${IGN}
${STUDIO}
${AIR}
uniform sampler2D uLit; uniform mat4 uNow, uPrev; uniform vec4 uGlobe;                  // the last picture; place -> clip now and then; the planet alone in the dark: middle, how far its light reaches
uniform mat4 uKeyM; uniform vec3 uKeyX, uKeyY, uKeyCol; uniform vec4 uKeyS;            // S: texel (uv), box width / depth range, spread, widest search (uv)
uniform vec2 uCone; uniform float uInside, uOutside; uniform vec4 uIsleAt; uniform vec3 uBulb, uBulbX, uBulbY, uBulbZ, uBulbCol; uniform vec4 uBulbS; uniform vec2 uBulbZR; uniform float uBulbR; // bulb relative to the eye; S: texel (uv), tan of half the cone, size of the lamp (m), on
uniform vec4 uCool; uniform vec3 uCoolCol, uCoolDir; uniform float uCoolFrom;                                      // the narrator's patch: middle (relative to the eye), size; colour; where it comes from
uniform vec3 uGoboAt; uniform vec4 uGobo;                                                // the window behind us, thrown on the wall: middle, half width and height, softness, on
uniform vec4 uSpot, uShaft; uniform vec2 uCap;                                          // 2060, the big light is one lamp straight over the planet: middle of its mouth (relative to the eye), how much it is that; its light in the air: how much, how wide at the mouth, how much wider per metre, how far down; the round place it lights on the planet: cosine where it ends and where it is whole
uniform vec2 uMotes;                                                                      // dust in the light of the window: how much, seconds
uniform vec4 uScr; uniform vec2 uAoSize; uniform float uSeed, uSharp, uAoOn, uUnit, uHand; uniform vec3 uBack, uBack1, uBack2, uFill; uniform float uRise, uBounce; uniform vec4 uSky, uMix;                                                               // sky or card, glow round the big lamp, haze per metre, how far down the horizon of a small planet lies; light through thin sheets, light on the edges, dust under the lamp, distance of what we look at
const float GA = 2.39996323;
vec2 dot2(int i, float n, float a) { float t = (float(i) + 0.5) / n, g = a + float(i) * GA; return vec2(cos(g), sin(g)) * sqrt(t); }

float keyLight(vec3 p, vec3 n, float a, float lift) {
  float nz = dot(n, uKeyDir), step1 = uKeyS.x / uKeyS.w; vec3 m = nz < 0.0 ? -n : n; nz = abs(nz);
  vec3 q = (uKeyM * vec4(p + uKeyDir * lift, 1.0)).xyz * 0.5 + 0.5; if (any(greaterThan(abs(q.xy - 0.5), vec2(0.499)))) return 1.0; q.z = min(q.z, 0.999); // a shadow goes on behind the end of its map
  vec2 g = vec2(dot(m, uKeyX), dot(m, uKeyY)) / max(nz, 0.12) * uKeyS.y; float texel = uKeyS.x, bias = texel * (abs(g.x) + abs(g.y)) * 1.15 + texel * uKeyS.y * 0.9, r = texel * 1.3;
#if FIND > 0
  if (uSharp < 0.5) {
    float z = 0.0, k = 0.0;
    for (int i = 0; i < FIND; i++) { vec2 d = dot2(i, float(FIND), a) * sqrt((float(i) + 0.3) / float(FIND)) * uKeyS.w; float s = textureLod(uKeyRaw, q.xy + d, 0.0).r; if (s < q.z + dot(d, g) - bias - uKeyS.w * uKeyS.y * 0.02) { z += s; k += 1.0; } }
    if (k < 0.5) return 1.0;
    r = clamp((q.z - z / k) * uKeyS.z, texel * 0.9, uKeyS.w);
  }
#else
  r = texel * 2.2;
#endif
  float s = 0.0; for (int i = 0; i < BLUR; i++) { vec2 d = dot2(i, float(BLUR), a + 1.7) * r; s += textureLod(uKeyMap, vec3(q.xy + d, q.z + dot(d, g) - bias), 0.0); }
  return s / float(BLUR);
}
float bulbLight(vec3 p, vec3 n, float a, float lift) { // the map looks straight down from the bulb; every tap is compared with the plane of the surface it falls on
  vec3 d = p - uBulb; d -= normalize(d) * lift; vec3 q = vec3(dot(d, uBulbX), dot(d, uBulbY), dot(d, uBulbZ)); if (q.z < uBulbZR.x) return 1.0;
  float t = uBulbS.y; vec2 uv = q.xy / (q.z * t) * 0.5 + 0.5; if (any(greaterThan(abs(uv - 0.5), vec2(0.498)))) return 1.0;
  vec3 m = vec3(dot(n, uBulbX), dot(n, uBulbY), dot(n, uBulbZ)); float c = dot(m, q); 
  float A = uBulbZR.y / (uBulbZR.y - uBulbZR.x), B = A * uBulbZR.x, r = uBulbS.x * 1.3, eps = min(0.0025 + uBulbS.x * 2.0 * t * (0.5 + 1.2 * (abs(m.x) + abs(m.y)) * q.z / abs(c)), 0.05);
  float slope = q.z / max(abs(c), 0.04 * q.z); eps += 0.006 * clamp(slope * 0.12 - 0.3, 0.0, 3.0);
#define PLANE(U) clamp(c / dot(m, vec3((U) * 2.0 - 1.0, 1.0) * vec3(t, t, 1.0)) * step(0.0, c * dot(m, vec3((U) * 2.0 - 1.0, 1.0) * vec3(t, t, 1.0))) , q.z * 0.95, q.z * 1.05)
#if FIND > 0
  if (uSharp < 0.5) {
    float zz = 0.0, k = 0.0, w = clamp(uBulbS.z / (q.z * t) * 1.3, uBulbS.x * 2.0, 0.08);
    for (int i = 0; i < FIND; i++) { vec2 u = uv + dot2(i, float(FIND), a) * sqrt((float(i) + 0.3) / float(FIND)) * w; float s = B / max(A - textureLod(uBulbRaw, u, 0.0).r, 1e-6), e = PLANE(u); if (s < e * (1.0 - eps * 1.5)) { zz += s; k += 1.0; } }
    if (k < 0.5) return 1.0;
    zz /= k; r = clamp((q.z - zz) / zz * uBulbS.z / (q.z * t * 2.0), uBulbS.x * 0.9, 0.09);
  }
#else
  r = uBulbS.x * 2.6;
#endif
  float s = 0.0; for (int i = 0; i < BLUR; i++) { vec2 u = uv + dot2(i, float(BLUR), a + 0.9) * r; float e = PLANE(u); s += textureLod(uBulbMap, vec3(u, A - B / (e * (1.0 - eps))), 0.0); }
  return s / float(BLUR);
}
vec4 around(float z) { // half size -> full size, along surfaces
  vec2 p = vUv * uAoSize - 0.5, f = fract(p); ivec2 b = ivec2(floor(p)), hi = ivec2(uAoSize) - 1; vec4 s = vec4(0.0); float w = 0.0;
  for (int i = 0; i < 4; i++) { ivec2 k = ivec2(i & 1, i >> 1), c = clamp(b + k, ivec2(0), hi); float y = lin(texelFetch(uD, min(c * 2, ivec2(uScr.xy) - 1), 0).r), e = ((k.x == 1 ? f.x : 1.0 - f.x) * (k.y == 1 ? f.y : 1.0 - f.y) + 1e-3) / (0.004 + abs(y - z) / z); s += texelFetch(uAo, c, 0) * e; w += e; }
  return s / w;
}
vec3 flatNormal(ivec2 px, float z, vec3 p) { // the true face, without grain and rounded edges: shadows are compared with that
  ivec2 hi = ivec2(uScr.xy) - 1, X = ivec2(1, 0), Y = ivec2(0, 1); vec2 h = uScr.zw;
#define AT(q, s) (uOrg + ray(vUv + s * h) * lin(texelFetch(uD, clamp(px + q, ivec2(0), hi), 0).r) - p)
  vec3 r = AT(X, vec2(1, 0)), l = -AT(-X, vec2(-1, 0)), u = AT(Y, vec2(0, 1)), d = -AT(-Y, vec2(0, -1)), f = normalize(uRay0); vec3 a = abs(dot(r, f)) < abs(dot(l, f)) ? r : l, b = abs(dot(u, f)) < abs(dot(d, f)) ? u : d; return normalize(cross(a, b));
}
#if TIER == 2
/** What the glaze mirrors of the picture itself: a short walk along the reflected ray. a = how sure. */
vec4 mirrored(vec3 p, vec3 r, float z, float a) {
  float t = z * 0.012 * (0.6 + a); 
  for (int i = 0; i < 14; i++) {
    vec4 c = uNow * vec4(p + r * t, 1.0); if (c.w <= 0.0) break; vec2 u = c.xy / c.w * 0.5 + 0.5; if (any(greaterThan(abs(u - 0.5), vec2(0.5)))) break;
    float s = lin(texelFetch(uD, ivec2(u * uScr.xy), 0).r), gap = c.w - s, thick = t * 0.5 + z * 0.012;
    if (gap > 0.0 && gap < thick) {
      float lo = t / 1.38, hi = t; for (int k = 0; k < 3; k++) { float m = 0.5 * (lo + hi); vec4 e = uNow * vec4(p + r * m, 1.0); if (e.w - lin(texelFetch(uD, ivec2((e.xy / e.w * 0.5 + 0.5) * uScr.xy), 0).r) > 0.0) hi = m; else lo = m; }
      vec4 w = uPrev * vec4(p + r * hi, 1.0); vec2 v = w.xy / w.w * 0.5 + 0.5, e = smoothstep(vec2(0.0), vec2(0.12), v) * smoothstep(vec2(0.0), vec2(0.12), 1.0 - v); return vec4(min(textureLod(uLit, v, 0.0).rgb, vec3(16.0)), e.x * e.y * (1.0 - float(i) / 16.0));
    }
    t *= 1.38;
  }
  return vec4(0.0);
}
#endif
/** What is behind everything: a painted card, or a sky with a glow over the horizon. */
vec3 behind(vec3 d) {
  vec2 q = vUv - vec2(0.5, 0.42); float e = asin(clamp(d.y, -1.0, 1.0)) + uSky.w;
  return mix(mix(uBack2, uBack, clamp(exp(-dot(q, q) * 5.5), 0.0, 1.0)), mix(mix(uBack, uBack1, smoothstep(0.30, 1.0, e / uRise)), uBack2, smoothstep(0.85, 2.0, e / uRise)) + uKeyCol * uSky.y * pow(max(dot(d, uKeyDir), 0.0), 6.0), uSky.x);
}
/** The lamp's light in the air between us and what we see: where its cone is, and nothing stands in the way. */
float dust(vec3 d, float z, float a) {
  float b = dot(uBulb, d), t0 = max(b - uBulbR * 1.5, 0.0), t1 = min(b + uBulbR * 1.5, z), s = 0.0; if (t1 <= t0) return 0.0;
  for (int i = 0; i < 4 + 4 * TIER; i++) {
    vec3 p = d * mix(t0, t1, (float(i) + a) / float(4 + 4 * TIER)) - uBulb, q = vec3(dot(p, uBulbX), dot(p, uBulbY), dot(p, uBulbZ)); float far = length(p), c = smoothstep(uCone.y, uCone.x, q.z / far); if (c <= 0.0) continue;
    float A = uBulbZR.y / (uBulbZR.y - uBulbZR.x), B = A * uBulbZR.x; s += c / (0.35 + 2.0 * (far / uBulbR) * (far / uBulbR)) * textureLod(uBulbMap, vec3((q.xy / q.z + dot2(i, float(4 + 4 * TIER), a * 6.2832) * 0.07) / uBulbS.y * 0.5 + 0.5, A - B / q.z), 0.0); // softly: a cord in front of the bulb must not cut the air in two
  }
  return s * (t1 - t0) / (float(4 + 4 * TIER) * uBulbR);
}
/** The light of that lamp lies on the top of the planet like a cloth on a round table; the rest of the world is night. */
float spot(vec3 p) { float y = normalize(p - uGlobe.xyz).y; return mix(1.0, smoothstep(uCap.x, uCap.y, y) * (0.55 + 0.6 * smoothstep(uCap.x, 1.0, y)), uSpot.w); }
/** ... and hangs in the air below its mouth. */
float shaft(vec3 d, float z, float a) {
  float w = (uShaft.y + uShaft.z * uShaft.w) / max(length(d.xz), 1e-3), t = dot(uSpot.xz, d.xz) / max(dot(d.xz, d.xz), 1e-6), t0 = max(t - w, 0.0), t1 = min(t + w, z), s = 0.0; if (t1 <= t0) return 0.0;
  for (int i = 0; i < 6 + 4 * TIER; i++) {
    vec3 q = d * mix(t0, t1, (float(i) + a) / float(6 + 4 * TIER)) - uSpot.xyz; float h = -q.y, x = h / uShaft.w, r = uShaft.y + uShaft.z * h; if (x <= -0.24 || x >= 1.0) continue; if (h < 0.0) r = min(r, uShaft.y + h * 0.9); // (up to the bulb, inside the shade)
    s += smoothstep(1.0, 0.80, length(q.xz) / max(r, 1.0)) * (h < 0.0 ? smoothstep(-0.24, -0.04, x) : (1.0 - x) * (1.0 - x));
  }
  return s * (t1 - t0) / (float(6 + 4 * TIER) * w);
}
/** The window behind us as it falls on something: four panes. */
float panes(vec3 p) {
  vec3 e = p - uGoboAt; e -= uKeyDir * (e.z / uKeyDir.z); vec2 b = abs(e.xy), h = uGobo.xy; float f = uGobo.z;
  return smoothstep(h.x + f, h.x - f, b.x) * smoothstep(h.y + f, h.y - f, b.y) * smoothstep(h.x * 0.02, h.x * 0.02 + f * 1.3, b.x) * smoothstep(h.x * 0.02, h.x * 0.02 + f * 1.3, abs(e.y - h.y * 0.12));
}
/** Specks of dust that hang in that light, nearer and further than the table. */
float specks(vec3 dir, float z) {
  float s = 0.0;
  for (int i = 0; i < 4; i++) {
    float at = uMix.w * (0.62 + 0.17 * float(i)), cell = at * 0.075; if (at > z) break; vec3 p = dir * at; vec2 q = (p.xy - uGoboAt.xy) / cell + vec2(0.11, 0.07) * uMotes.y * (1.0 + 0.3 * float(i)) + float(i) * 7.3, c = floor(q); // (the wall stands still: the dust has to hang in the room, not in front of the eye)
    vec4 r = fract(sin(vec4(dot(c, vec2(12.99, 78.23)), dot(c, vec2(39.35, 11.14)), dot(c, vec2(73.16, 52.24)), dot(c, vec2(26.65, 91.73))) + float(i) * 3.7) * 43758.5453);
    vec2 o = q - c - 0.5 - 0.32 * vec2(sin(uMotes.y * (0.2 + 0.4 * r.x) + r.y * 6.28), cos(uMotes.y * (0.2 + 0.3 * r.y) + r.x * 6.28)); float w = 0.015 + 0.013 * r.z; s += step(0.62, r.w) * smoothstep(w, w * 0.4, length(o)) * (0.4 + 0.6 * sin(uMotes.y * (0.5 + r.z) + r.x * 6.28)) * panes(p);
  }
  return max(s, 0.0);
}
float fres(float c, float f0) { float x = 1.0 - clamp(c, 0.0, 1.0), y = x * x; return f0 + (1.0 - f0) * y * y * x; }

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy); float d = texelFetch(uD, px, 0).r; vec3 dir = ray(vUv);
  float z = lin(d), a = (ign(gl_FragCoord.xy + uSeed) + uSharp); vec3 air1 = vec3(0.0);
  if (uBulbS.w > 0.004 && uMix.z > 0.0) air1 = uBulbCol * uBulbS.w * uMix.z * dust(normalize(dir), z * length(dir), fract(a));
  if (uSpot.w * uShaft.x > 0.0) { vec3 q = uOrg + dir * z; bool flies = d < 1.0 && q.y < uSpot.y - 60.0 && length(q - uGlobe.xyz) > ${(R * 1.06).toFixed(1)}; // (specks in it are no holes in the light)
    air1 += uKeyCol * uSpot.w * uShaft.x * shaft(normalize(dir), flies ? 1e6 : z * length(dir), fract(a)); }
  if (uMotes.x > 0.0) air1 += uKeyCol * uMotes.x * 0.22 * specks(dir, z);
  if (d >= 1.0) { o = vec4(behind(normalize(dir)) + air1, 1.0); return; }
  vec3 p = uOrg + dir * z, v = -normalize(dir); vec4 g0 = texelFetch(u0, px, 0), g1 = texelFetch(u1, px, 0); vec3 own = texelFetch(u2, px, 0).rgb, col = g0.rgb * g0.rgb, n = unoct(g1.xy), face = flatNormal(px, z, p); if (dot(face, dir) > 0.0) face = -face; if (any(isnan(n))) n = face;
  float bent = step(2.0, g1.z), hand = g1.z - bent * 4.0, clay = 1.0 - hand, metal = step(1.5, g1.w), gloss = g1.w - metal * 2.0, thin = g0.a; a *= 6.2832;
  float nv = max(dot(n, v), 1e-3), glaze = smoothstep(0.62, 0.02, hand); vec4 amb = vec4(0.0, 0.0, 0.0, 1.0); if (uAoOn > 0.5) amb = around(z);
  float wrap = 0.22 * glaze; vec3 light = vec3(0.0), shine = vec3(0.0), r = reflect(-v, n);
  float rough = mix(mix(0.62, 0.075, glaze), 0.10, gloss), f0 = 0.04, F1 = fres(nv, f0) * max(glaze, gloss * 0.8), coat = max(max(glaze, gloss * 0.8), 0.0) * (1.0 - 0.75 * uSpot.w);                       // (the model of the world is matt)

  float give = uUnit * 6.0 * max(bent, glaze * smoothstep(0.995, 0.96, dot(n, face)));                    // bent sheets are made of flat faces, rounded edges only look round: neither may shade itself
  // a round piece of porcelain is made of flat faces, too: where the light just grazes it, one face after the other would fall into its own shadow, like stairs
  float round1 = bent * glaze * smoothstep(0.95, 0.985, dot(n, face)); face = normalize(mix(face, n, round1));
#define GRAZE(s, cf) mix(1.0, s, 1.0 - round1 * smoothstep(0.16, 0.02, abs(cf)))
  float inside = uSpot.w > 0.0 ? spot(p) : 1.0;
  // the big soft lamp of the studio
  if (dot(uKeyCol, uKeyCol) > 1e-8) {
    float c = dot(n, uKeyDir), side = c < 0.0 ? thin : 1.0, k = c < 0.0 ? -c * thin : c; k = max(k, (c + wrap) / (1.0 + wrap) * 0.98); 
    if (uGobo.w > 0.001) {
      k *= mix(1.0, panes(p), uGobo.w);
    }
    k *= inside;
    if (k > 0.002) { float cf = dot(face, uKeyDir), s = keyLight(p + face * uUnit * 0.6 * sign(cf), face, a, c < 0.0 ? uUnit * 7.0 : give * smoothstep(0.34, -0.02, cf)); light += uKeyCol * k * GRAZE(s, cf) * mix(vec3(1.0), sqrt(col) * 1.15, step(c, 0.0) * step(0.01, thin)) * (c < 0.0 ? uMix.x : 1.0); }
  }
  // the lamp over the table
  if (uBulbS.w > 0.004) {
    vec3 l = uBulb - p; float far = length(l); l /= far; float c = dot(n, l), k = c < 0.0 ? -c * thin : c; k = max(k, (c + wrap) / (1.0 + wrap) * 0.98);
    if (k > 0.002) {
      float cone = mix(0.03, 1.0, max(smoothstep(uCone.y, uCone.x, -dot(l, uBulbZ)), smoothstep(uInside, uInside * 0.8, far))); vec3 b0 = (p - uIsleAt.xyz) / uIsleAt.w; cone = max(cone, 0.40 * (1.0 - smoothstep(0.55, 1.0, length(b0))) * smoothstep(-0.062, -0.045, b0.z)); k *= cone;
      float cf = dot(face, l), s = bulbLight(p + face * uUnit * 0.6 * sign(cf), face, a + 2.1, c < 0.0 ? uUnit * 7.0 : give * smoothstep(0.34, -0.02, cf)), fall = 1.0 / (1.0 + (far / uBulbR) * (far / uBulbR)); vec3 b = uBulbCol * uBulbS.w * fall * GRAZE(s, cf);
      light += b * k * mix(vec3(1.0), sqrt(col) * 1.15, step(c, 0.0) * step(0.01, thin));
      vec3 h = normalize(l + v); float al = max(rough * rough, 0.006), nh = max(dot(n, h), 0.0), q = nh * nh * (al * al - 1.0) + 1.0; shine += b * min(al * al / (q * q) * 0.25, 60.0) * fres(dot(h, v), f0) * max(c, 0.0) * max(coat, 0.12) * cone * cone;
      float wide = clamp(uBulbS.z * 2.6 / far, 0.05, 0.6), rl = dot(r, l); shine += b * cone * F1 * smoothstep(1.0 - 0.5 * (wide * 1.5 + rough * 0.8) * (wide * 1.5 + rough * 0.8), 1.0 - 0.18 * wide * wide, rl) / (wide * wide + rough * 0.6) * 0.55 * step(0.0, c);
    }
  }
  if (uCoolCol.r > 0.0) { vec3 q = uCool.xyz - p; float far = length(q) + 1e-4, e = far / uCool.w; if (e < 1.5) light += uCoolCol * smoothstep(1.35, 0.62, e) * max((dot(n, normalize(mix(uCoolDir, q / far, uCoolFrom))) + 0.25) / 1.25, thin * 0.5); }
  // what comes from everywhere: the room, and the neighbours
  vec3 all = mix(uDown, uUp, n.y * 0.5 + 0.5) + uFill * max(dot(n, -normalize(uRay0)) * 0.5 + 0.5, 0.0) + uRimCol * 0.10 * smoothstep(-0.2, 1.0, dot(n, uRimDir));
  all += air(p, n) * uBounce;
  float ao = amb.a; vec3 inner = ao / (1.0 - col * (1.0 - ao) * 0.75);                                 // light goes to and fro in a corner: white stays bright there, and takes on colour
  light += all * inner + amb.rgb;
  vec3 body = col * light;
  // the glaze, and the little shine there is on paper
  float F = fres(nv, f0) / (1.0 + rough * 1.5), open = clamp(pow(nv + ao, exp2(-14.0 * rough - 1.0)) - 1.0 + ao, 0.0, 1.0);
  float lamp = uGobo.w > 0.0 ? smoothstep(0.05, 0.40, (p.z - uGoboAt.z) / uGobo.y) : inside;              // the wall is not so well polished: no second window next to the patch of light
  vec3 mirror = studio(r, rough, lamp) + air(p, r) * 0.9 * uBounce + amb.rgb * 0.5;
#if TIER == 2
  if (coat > 0.25 && rough < 0.45 && uAoOn > 0.5) { vec4 m = mirrored(p + face * uUnit, r, z, fract(a)); mirror = mix(mirror, m.rgb, m.a * smoothstep(0.45, 0.15, rough)); open = mix(open, 1.0, m.a); }
#endif
  if (metal > 0.5) { vec3 tone = mix(col, vec3(1.0), 0.25 * pow(max(1.0 - nv, 0.0), 4.0)); body = col * light * 0.22 + tone * (studio(r, 0.30 - 0.22 * gloss, lamp) * (0.35 + 0.65 * open) + shine * 14.0); shine = vec3(0.0); F = 0.0; }
  else { body *= 1.0 - F * coat; body += mirror * F * open * mix(0.35, 1.0, coat); }
  body += shine;
  if (uMix.y > 0.0) { float e = 1.0 - nv; body += mix(col, vec3(0.9), 0.4 * coat) * uRimCol * uMix.y * smoothstep(-0.05, 0.9, dot(n, uRimDir)) * e * e * ao; } // the lamp behind the things: a thin line along their edges
  // porcelain lets a little light into itself
  body += col * glaze * 0.035 * (uUp + uKeyCol * inside * 0.25) * (1.0 - nv);
  if (uGlobe.w > 0.0) body *= mix(uOutside, 1.0, max(smoothstep(uGlobe.w * 1.25, uGlobe.w, length(p - uGlobe.xyz)), uSpot.w * step(60.0, uSpot.y - p.y) * smoothstep(1.0, 0.8, length(p.xz - uSpot.xz) / uShaft.y))); // (and what flies through the light of the lamp)
  body += own;
  if (uSky.z > 0.0) body = mix(body, behind(vec3(dir.x, 0.0, dir.z) / max(length(dir.xz), 1e-3)), uSky.x * (1.0 - exp(-max(z - uMix.w * 1.1, 0.0) * uSky.z)));
  o = vec4(body + air1, 1.0);
}`;
};
