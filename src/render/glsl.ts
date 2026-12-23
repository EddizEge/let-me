import { CENTRE, R, S } from '../contracts';

const n1 = (x: number): string => x.toFixed(1);
/** The part of the shaders every batch shares: how a sheet is placed, folded up, made crooked and trembles. */
export const UNIFORMS = `
layout(std140) uniform Shared {                 // the same for everything drawn in one go: filled once, see SHARED in renderer.ts
  mat4 uVP; vec3 uEye; float uT;                // world -> clip; positions are already relative to uEye when multiplied
  float uTick, uYear, uHand, uStory;            // see Frame in src/contracts.ts
  vec3 uGlow3; float uGlowR;                    // where the lamp of 2076 hangs (world); how far its light turns porcelain back into paper (world metres)
  vec3 uGlowAxis; float uLamp;                  // where that lamp points; how much it burns
  vec4 uGrain;                                  // xy = two neighbouring sizes of grain, z = how far from the one to the other, w = mip bias
  vec4 uIsle;                                   // a second small place that turns back into paper: the hook with the badge (world, radius)
  vec4 uMore;                                   // x, y: light the red thread and the wooden bead at its end have of their own; z: the light that speaks, about 1; w: Frame.stop
  vec4 uBead, uLensAt;                          // the bead on the cord (world, radius): it throws no shadow; film pictures: where in the lens we are (clip units x metres), 1 / focus, the lens' radius
  float uUnit, uFirst, uSince, uDone;           // a "millimetre" of the model as it is being photographed: distance / 1000. Grain, folds and pencil lines are measured in it
};
uniform vec4 uBatch;                            // x boil, y crooked (metres), z rise: 0 none, 1 fold, 2 grow, w mesh height
float hash1(float n) { return fract(sin(n * 78.233) * 43758.5453); }
vec3 hash3(float n) { return fract(sin(vec3(n, n + 1.7, n + 3.1) * vec3(12.9898, 78.233, 37.719)) * 43758.5453); }
vec3 spin(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
/** How hand made is this place: the story's hand, and in the end the cone of the lamp. It takes the table, the badge and the near side of the globe (the city draws its own half with the same formula), never the walls. */
float handAt(vec3 world) {
  if (uLamp <= 0.0) return uHand;
  vec3 d = world - uGlow3, g = world - vec3(${CENTRE.map(n1).join(', ')}), b = (world - uIsle.xyz) / max(uIsle.w, 1e-3); float l = length(d) + 1e-6, r = length(g) / ${n1(R)};
  float k = smoothstep(0.50, 0.66, dot(d, uGlowAxis) / l) * (1.0 - smoothstep(0.82, 1.0, l / max(uGlowR, 1e-3))) * (1.0 - smoothstep(1.15, 1.35, length(world.xz) / ${n1(S)}));
  if (r < 1.16) { vec3 a = normalize(uGlow3 - vec3(${CENTRE.map(n1).join(', ')})), s = normalize(vec3(-0.66, 0.46, 0.10) + vec3(a.x, 0.0, a.z) * 5.0); k *= max(smoothstep(-0.05, 0.05, dot(normalize(g), s) + 0.05), smoothstep(1.10, 1.16, r)); }
  return max(uHand, uLamp * max(k, (1.0 - smoothstep(0.55, 1.0, length(b))) * smoothstep(-0.062, -0.045, b.z)));
}
`;

/** shadow: only what throws one. The cord hangs right under its lamp: it would cut the light, and the globe below, in two. */
export const VERTEX = (act: string, shadow = false): string => `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 a_pos; layout(location=1) in vec4 a_nor; layout(location=2) in vec4 a_uv; layout(location=3) in uint a_ink; layout(location=4) in float a_part;
layout(location=5) in vec4 i_pos; layout(location=6) in vec4 i_rot; layout(location=7) in vec4 i_size; layout(location=8) in vec4 i_tint; layout(location=9) in vec4 i_life; layout(location=10) in vec4 i_own;
${UNIFORMS}
uniform vec3 uMid, uHalf;                       // the mesh's box, for the light inside things that glow
struct One { vec3 pos; vec4 rot; vec3 size; vec3 tint; float glow, seed, born, gone; vec4 own; };
${act || 'void act(inout vec3 p, inout vec3 n, inout One i) {}'}
out vec3 vRel, vNor; out vec4 vUv; flat out vec4 vInk; flat out vec2 vSeed; flat out float vGlow; out float vEdge; out vec3 vIn, vLocal;
void main() {
  One i = One(i_pos.xyz, i_rot, i_size.xyz, i_tint.rgb, i_tint.a, i_life.x, i_life.y, i_life.z, i_own);
  vec3 p = a_pos * i.size, n = normalize(a_nor.xyz / max(abs(i.size), vec3(1e-6)));
  vec3 a = abs(a_nor.xyz); vec2 k = a.x > max(a.y, a.z) ? i.size.zy : a.y > a.z ? i.size.xz : i.size.xy; // the face grows with its thing
  vUv = a_uv * k.xyxy; vIn = (a_pos - uMid) / max(uHalf, vec3(1e-4)); vLocal = a_nor.xyz;
  act(p, n, i);
  float hand = handAt(i.pos + spin(i.rot, p)), age = uYear - i.born, life = clamp(age / 0.8, 0.0, 1.0) * clamp((i.gone - uYear) / 0.8, 0.0, 1.0);
  if (uBatch.z > 0.5 && life < 1.0) { // out of the ground: folded up like a pop-up book, or grown
    float e = 1.0 - pow(1.0 - life, 3.0);
    if (uBatch.z < 1.5) { float w = (1.0 - e) * 1.5708; float h = p.y; p.y = h * cos(w); p.z -= h * sin(w) * 0.6; p *= step(1e-4, life); } else p *= vec3(mix(0.7, 1.0, e), e, mix(0.7, 1.0, e)) * step(1e-4, life);
  }
  float s = i.seed * 91.7 + a_part * 7.3, beat = floor(uTick * 12.0 + 0.5);
  vec3 off = (hash3(s) - 0.5) * 2.0 + (hash3(s + beat * 0.61) - 0.5) * 0.35 * uBatch.x;        // where hands put it, and how it trembles
  vec3 turn = (hash3(s + 5.3) - 0.5) * 2.0;
  p += (off * 0.6 + cross(turn, p) / max(uBatch.w * abs(i.size.y), 1e-3) * 0.7) * uBatch.y * hand;
  vec3 w = i.pos + spin(i.rot, p); vRel = w - uEye; vNor = spin(i.rot, n); vInk = vec4(uvec4(a_ink, a_ink >> 8, a_ink >> 16, a_ink >> 24) & 255u) / vec4(255.0, 255.0, 255.0, 1.0); vInk.rgb *= i.tint; vSeed = vec2(i.seed, a_part); vGlow = i.glow; vEdge = a_nor.w;
  gl_Position = uVP * vec4(vRel, 1.0);
${shadow ? "  vec3 tone = pow(vInk.rgb, vec3(2.2)); if (tone.r > 4.5 * max(tone.g, tone.b) + 0.01 || distance(w, uBead.xyz) < uBead.w) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);"
    : "  float far = gl_Position.w, before = 1.0 - far * uLensAt.z; if (uLensAt.w > 0.0 && before > 0.0) gl_Position.xy += uLensAt.xy * before * (1.0 - min(1.0, 0.024 * max(far, 0.0) / (uLensAt.w * before))); // what comes very close to the lens melts only so far (written so that it also holds behind the camera, where floors begin)"}
}`;

export const DEPTH_FS = '#version 300 es\nprecision mediump float; void main() {}';

/** Unit vector <-> two numbers. */
export const OCT = `
vec2 oct(vec3 n) { n /= abs(n.x) + abs(n.y) + abs(n.z); return n.z >= 0.0 ? n.xy : (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0); }
vec3 unoct(vec2 e) { vec2 a = abs(e); float z = 1.0 - a.x - a.y; return normalize(vec3(z < 0.0 ? (1.0 - a.yx) * vec2(e.x >= 0.0 ? 1.0 : -1.0, e.y >= 0.0 ? 1.0 : -1.0) : e, z)); }`;

/** Interleaved gradient noise, turned a little every picture. uSeed = 5.588238 x picture. */
export const IGN = 'float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }';

/** Depth buffer -> metres in front of the eye; pixel -> place relative to Frame.cam.eye. */
export const PLACE = `
uniform vec2 uZ; uniform vec3 uOrg, uRay0, uRayX, uRayY;
float lin(float d) { return 2.0 * uZ.x * uZ.y / (uZ.y + uZ.x - (2.0 * d - 1.0) * (uZ.y - uZ.x)); }
vec3 ray(vec2 uv) { vec2 q = uv * 2.0 - 1.0; return uRay0 + uRayX * q.x + uRayY * q.y; }`;

export const HEAD = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\nin vec2 vUv;\n';
