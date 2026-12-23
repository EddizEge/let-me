/**
 * Small lamps a scene brings along: fifty rooms, a lantern in the crowd. They really light what stands near them.
 *
 *   const l = lamps(stage, 'roomlamps', rooms.map((r) => ({ pos: r.lamp, size: [1.35, 1.4, 2], tint: [1, 0.72, 0.42], glow: 0.6 })), { act: `void act(inout vec3 p, inout vec3 n, inout One i) { i.glow *= step(uSince, i.own.x); }` });
 *   return { batches: [shell, l] };
 *
 * pos = the lamp; size = half the box it lights, along rot (light stops at the walls of the box, so a room keeps its light to itself);
 * tint = colour, glow = strength (0.3 dim .. 1 bright); born, gone and act work as for things. No shadows of their own. A hundred cost next to nothing.
 * own = what hangs round the lamp: x 0 nothing, 1 a shade that throws its light down, 2 a standard lamp, up and down (+ a tenth of how many metres above it the
 * ceiling ends its light); y how far below the lamp the table is
 * (metres, 0 = none), zw half the table's width and depth: it keeps the light from the floor.
 */
import type { Batch, Frame, Inst, Stage } from '../contracts';
import { Paper } from '../kit/paper';
import { HEAD, OCT, PLACE, UNIFORMS } from './glsl';

export const LAMP_VS = (act: string): string => `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 a_pos;
layout(location=5) in vec4 i_pos; layout(location=6) in vec4 i_rot; layout(location=7) in vec4 i_size; layout(location=8) in vec4 i_tint; layout(location=9) in vec4 i_life; layout(location=10) in vec4 i_own;
${UNIFORMS}
struct One { vec3 pos; vec4 rot; vec3 size; vec3 tint; float glow, seed, born, gone; vec4 own; };
${act || 'void act(inout vec3 p, inout vec3 n, inout One i) {}'}
flat out vec3 vAt, vHalf, vCol; flat out vec4 vRot, vOwn;
void main() {
  One i = One(i_pos.xyz, i_rot, i_size.xyz, i_tint.rgb, i_tint.a, i_life.x, i_life.y, i_life.z, i_own); vec3 p = vec3(0.0), n = vec3(0.0, 1.0, 0.0); act(p, n, i);
  float life = clamp((uYear - i.born) / 0.8, 0.0, 1.0) * clamp((i.gone - uYear) / 0.8, 0.0, 1.0);
  vAt = i.pos + p - uEye; vHalf = i.size; vRot = i.rot; vOwn = i.own; vCol = pow(i.tint, vec3(2.2)) * i.glow * life; gl_Position = i.glow * life > 0.001 ? uVP * vec4(vAt + spin(i.rot, a_pos * i.size), 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
export const LAMP_FS = `${HEAD.replace('in vec2 vUv;', '')} out vec4 o; flat in vec3 vAt, vHalf, vCol; flat in vec4 vRot, vOwn; uniform sampler2D u0, u1, uD, uAo; uniform vec4 uScr; uniform float uAoOn; ${PLACE} ${OCT}
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy); float d = texelFetch(uD, px, 0).r; if (d >= 1.0) discard; vec3 p = uOrg + ray(gl_FragCoord.xy * uScr.zw) * lin(d) - vAt, q = p + 2.0 * cross(-vRot.xyz, cross(-vRot.xyz, p) + vRot.w * p), k = abs(q) / vHalf;
  if (max(k.x, max(k.y, k.z)) > 1.0) discard; vec4 g = texelFetch(u0, px, 0); vec3 n = unoct(texelFetch(u1, px, 0).xy); float r = length(p) + 1e-6, big = max(vHalf.x, max(vHalf.y, vHalf.z)), c = dot(n, -p / r);
  float kind = floor(vOwn.x + 1e-3), top = (vOwn.x - kind) * 10.0, up = -q.y / r, shade = kind == 1.0 ? mix(0.10, 1.0, smoothstep(0.10, 0.42, up)) : kind == 2.0 ? mix(0.34, 1.0, smoothstep(0.20, 0.55, abs(up))) : 1.0;
  if (top > 0.02) shade *= smoothstep(top + 0.02, top - 0.04, q.y);
  if (vOwn.y > 0.0 && -q.y > vOwn.y + 0.03) { vec2 t = abs(q.xz) * vOwn.y / -q.y, w = smoothstep(vOwn.zw * 1.12, vOwn.zw * 0.86, t); shade *= 1.0 - 0.88 * w.x * w.y; }
  vec3 e = smoothstep(vec3(1.0), vec3(0.93), k); float near = r / big, ao = uAoOn > 0.5 ? texelFetch(uAo, px / 2, 0).a : 1.0;
  o = vec4(g.rgb * g.rgb * vCol * (5.5 / (0.35 + 5.0 * near * near)) * (max((c + 0.12) / 1.12, 0.0) + g.a * max(-c, 0.0)) * e.x * e.y * e.z * shade * mix(0.45, 1.0, ao), 0.0);
}`;

/** What the renderer looks for: this batch is light, not paper. */
export type LampOptions = NonNullable<Parameters<Stage['batch']>[3]> & { lamp?: boolean };
export function lamps(stage: Stage, name: string, list: Inst[], options: { act?: string; when?: (f: Frame) => boolean; room?: number } = {}): Batch {
  return stage.batch(name, new Paper().box(2, 2, 2, '', [0, -1, 0]).mesh(stage.gl), list, { ...options, cast: false, rise: 'none', lamp: true } as LampOptions);
}
