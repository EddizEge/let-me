/**
 * What they hold up: a rough sheet of coloured card each, with a pencil scribble, no words, no signs. When the button has
 * pressed itself they stop in mid-air, slide up out of the hands, lose their colour and lie down on each other: one clean white sheet.
 * Twelve of the red pictures stay behind in the air; then one after the other they fly to the sheet, are pressed flat and are a grey line.
 * The last is the hand your child held up: a footnote.
 */
import { type Inst } from '../../contracts';
import { Paper } from '../../kit/paper';
import { rng, type Vec3 } from '../../math';
import { CLOCK } from './clock';
import { leaf } from '../house/puppet';
import { SOULS } from './crowd';
import type { Sheet } from './front';

/** The white sheet: size, the middle of the picture, and its place beside the mayor. */
export const WHITE = { w: 1.9, h: 2.6, at: [0, 3.2, 81.6] as Vec3, beside: [-0.55, 2.98, 83.95] as Vec3 };
/** Seconds after the gate: the first sheet leaves, the last has arrived. */
export const FLIGHT = { from: 1, spread: 1.42, each: 0.95 };
/** The lines of the summary: metres from the middle of the sheet, where each ends. The footnote. */
export const LINES = Array.from({ length: 11 }, (_, k) => ({ y: 0.78 - k * 0.087 - (k > 3 ? 0.06 : 0) - (k > 7 ? 0.06 : 0), from: -0.74, to: k === 3 ? 0.2 : k === 7 ? -0.18 : k === 10 ? 0.36 : 0.74 })), NOTE = { x: -0.66, y: -1.10, high: 0.21 };
/** Seconds after the gate: when picture k (0 to 10, last the hand of your child) sets off, and how long it takes. */
const LEAVES = (k: number): number => (k < LINES.length ? 3.32 + 0.115 * k : 4.82), TAKES = (k: number): number => (k < LINES.length ? 0.46 : 0.92);
export const LANDS = Array.from({ length: LINES.length + 1 }, (_, k) => LEAVES(k) + TAKES(k));
/** Where they wait: round the sheet, metres from its middle; they set off left and right in turn. */
const AIR: Vec3[] = [[-1.48, 1.18, 0.9], [1.46, 0.92, 0.9], [-2.2, 0.72, 0.8], [2.18, 0.34, 0.8], [-1.42, 0.30, 0.95], [1.42, 0.02, 0.95], [-2.12, -0.16, 0.85], [-0.86, 1.86, 0.8], [2.1, -0.52, 0.85], [-1.5, -0.56, 1.0], [1.38, -0.86, 1.0], [0.22, 1.98, 0.9]];
const CARD = ['#dcb67c', '#e8d3a2', '#efe3cb', '#cba574', '#dfa94e', '#a9b594', '#a3bacb', '#ddb0a0'], rgb = (c: string): Vec3 => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as Vec3;

export function signs(front: Sheet[]): Inst[] {
  const held = SOULS.filter((s) => s.sign), n = rng(41), far = (z: number): number => (95.6 - z) / 75;
  const crowd = held.map((s): Inst => { const w = (0.62 + n() * 0.26) * s.tall, h = w * (0.6 + n() * 0.24); return { pos: [s.x, 0.03 + 2.1 * s.tall + h * 0.28, s.z - 0.05], size: [w, h, 1], tint: rgb(CARD[Math.floor(n() * CARD.length)]), seed: s.seed, own: [FLIGHT.from + FLIGHT.spread * Math.min(0.97, 0.55 * n() + 0.45 * (1 - far(s.z))), n(), 0, s.yaw * 0.5] }; });
  // whose picture becomes which line: five from the crowd close by, six of the front row, yours, your child's
  const near = [...crowd].sort((a, b) => b.pos[2] - 0.6 * Math.abs(b.pos[0]) - (a.pos[2] - 0.6 * Math.abs(a.pos[0]))).slice(0, 5), row = [6, 8, 11, 12, 9, 10, 7];
  near.forEach((c, i) => { c.own![0] = Math.min(c.own![0], FLIGHT.from + 0.8 * FLIGHT.spread); c.own![1] += 2 * (i + 1); });
  return [...front.map((s, i): Inst => ({ pos: s.at, size: [s.w, s.h, 1], tint: rgb(CARD[[1, 0, 2, 4, 3, 1, 5][i % 7]]), seed: s.seed, own: [FLIGHT.from + FLIGHT.spread * (0.12 + 0.13 * i), 0.98 + 2 * row[i], 1, s.yaw] })), ...near, ...crowd.filter((c) => !near.includes(c))];
}

/** The hand on their signs: a palm and five fingers, 0.66 high. */
export function redHand(blot: (o: [number, number][], z: number) => void, z: number): void {
  const round = (x: number, y: number, r: number, n: number): [number, number][] => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2; return [x + Math.cos(t) * r, y + Math.sin(t) * r * 1.03]; });
  blot(round(0.01, -0.17, 0.19, 12), z); for (const [x, y, u, v, w] of [[-0.13, -0.05, -0.2, 0.2, 0.043], [-0.045, 0, -0.07, 0.32, 0.047], [0.05, 0, 0.07, 0.33, 0.047], [0.135, -0.04, 0.2, 0.22, 0.041], [0.15, -0.2, 0.33, -0.02, 0.047]]) { const l = Math.hypot(u - x, v - y), a = (-(v - y) / l) * w, b = ((u - x) / l) * w; blot([[x - a, y - b], [u - a, v - b], [u + a, v + b], [x + a, y + b]], z); blot(round(u, v, w, 8), z); }
}
/** 1 the card, 2 to 4 one of three pictures: a red hand, a lamp that is out, a bulb crossed out. Drawn into a square of one metre round the middle. */
export function sign(): Paper {
  const p = new Paper(), RED = '#b23a26', INK = '#3b3733', Z = 0.012; p.piece(0).ink('#ffffff').cut([[-0.5, -0.5], [-0.12, -0.49], [0.2, -0.505], [0.5, -0.5], [0.5, 0.02], [0.5, 0.5], [0.16, 0.5], [0.04, 0.43], [-0.08, 0.5], [-0.5, 0.5]], 0.014);
  const stroke = (part: number, pts: [number, number][], w: number, c = INK, z = Z): void => { p.ink(c); for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = (-(b[1] - a[1]) / l) * w, v = ((b[0] - a[0]) / l) * w; p.piece(part).face([a[0] - u, a[1] - v, z], [b[0] - u, b[1] - v, z], [b[0] + u, b[1] + v, z], [a[0] + u, a[1] + v, z]); } };
  const ring = (x: number, y: number, r: number, k = 1, n = 12): [number, number][] => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2; return [x + Math.cos(t) * r, y + Math.sin(t) * r * k]; }), blot = (part: number, o: [number, number][], c = INK, z = Z): void => { p.ink(c).piece(part); leaf(p, z, o); };
  redHand((o, z) => blot(2, o, RED, z), Z);
  stroke(3, [[0, 0.46], [0, 0.24]], 0.02); blot(3, [[-0.33, -0.08], [0.33, -0.08], [0.08, 0.26], [-0.08, 0.26]]); blot(3, ring(0, -0.14, 0.1)); blot(3, ring(0, -0.14, 0.066), '#cfc3ab', Z + 0.003); for (const x of [-0.2, 0, 0.2]) stroke(3, [[x, -0.3], [x * 1.25, -0.4]], 0.014);
  blot(4, ring(0, 0.07, 0.25)); blot(4, ring(0, 0.07, 0.2), '#efe3c4', Z + 0.003); stroke(4, [[-0.08, -0.2], [0.08, -0.2]], 0.05); stroke(4, [[-0.06, -0.31], [0.06, -0.31]], 0.03); stroke(4, [[-0.36, 0.4], [0.36, -0.36]], 0.043, RED, Z + 0.006); stroke(4, [[0.36, 0.4], [-0.36, -0.36]], 0.043, RED, Z + 0.006);
  return p;
}
/** own: when it leaves, place in the pile (+ 2 x the line its picture becomes, from 1), 1 = pos is where it is held (front row), turned by. */
const LAST = LINES.length + 1, list = (kind: string, a: string[]): string => `${kind}[${a.length}](${a.join(', ')})`;
export const SIGN = `${CLOCK}
const vec3 AIR[${LAST}] = ${list('vec3', AIR.map(v3))};
const vec4 LINE[${LAST}] = ${list('vec4', [...LINES.map((l) => [(l.from + l.to) / 2, l.y, (l.to - l.from) / 0.7, 0.036]), [NOTE.x, NOTE.y, NOTE.high / 0.66, NOTE.high / 0.66]].map((a) => `vec4(${a.map((x) => x.toFixed(3)).join(', ')})`))}; // its middle, how wide and high the picture is pressed
const vec2 GO[${LAST}] = ${list('vec2', AIR.map((_, k) => `vec2(${LEAVES(k).toFixed(3)}, ${TAKES(k).toFixed(3)})`))};
vec2 rot(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
void act(inout vec3 p, inout vec3 n, inout One i) {
  int part = int(a_part + 0.5); float s = since(), d = done(), seed = i.seed, t = d < 0.0 ? 0.0 : (d - i.own.x) / ${FLIGHT.each.toFixed(2)}, k = ease(t);
  vec3 c = i.own.z > 0.5 ? vec3(i.pos.xz, 1.0) : comes(i.pos.xz, seed, s), w = shake(seed, s) * smoothstep(0.75, 1.0, c.z);
  int line = int(i.own.y * 0.5) - 1, kind = line < 0 ? int(h1(seed * 23.7) * 3.0) : ((${[0, 3, 4, 5, 7, 9, 11].reduce((a, k) => a + 2 ** k, 0)} >> line) & 1) == 1 ? 0 : 2; bool mine = part > 1 && line >= 0; i.own.y = mod(i.own.y, 2.0); // a hand or a cross
  if (c.z <= 0.0 || part > 1 && part - 2 != kind || !mine && (t > 1.7 || d > 3.6) || mine && d > GO[max(line, 0)].x + GO[max(line, 0)].y) { p = vec3(0.0); return; }
  vec2 q = a_pos.xy, edge = smoothstep(vec2(0.2), vec2(0.5), abs(q)), o = vec2(dot(sign(q), vec2(1.3, 2.7)), dot(sign(q), vec2(3.1, 1.9))); q += (vec2(h1(seed + o.x), h1(seed * 1.7 + o.y)) - 0.5) * 0.17 * max(edge.x, edge.y) * (1.0 - k);
  float torn = step(0.7, h1(seed * 3.9)) * (1.0 - k); q.x -= torn * 0.16 * max(0.0, 0.5 - abs(q.y - 0.22)) * step(0.3, q.x);                                  // some are torn already
  vec2 size = mix(i.size.xy, mine ? vec2(line == ${LAST - 1} ? 1.22 : 0.98) : vec2(${WHITE.w.toFixed(2)}, ${WHITE.h.toFixed(2)}), k); vec3 v = vec3(q * size, a_pos.z - (part > 1 ? 0.03 * smoothstep(0.3, 0.75, k) : 0.0)); float live = d < 0.0 ? 1.0 - pose(seed) : 1.0 - k;
  float wave = sin(q.x * 5.0 + s * 13.0 + seed * 30.0) * 0.05 + sin(q.y * 6.0 - s * 9.0 + seed * 11.0) * 0.03; v.z += wave * i.size.x * live; n = normalize(n - vec3(cos(q.x * 5.0 + s * 13.0 + seed * 30.0) * 0.25, cos(q.y * 6.0 - s * 9.0 + seed * 11.0) * 0.18, 0.0) * live * sign(n.z));
  float rag = 1.0 - smoothstep(0.92, 1.18, t), up = 1.0 - k, tilt = (w.z * 1.5 + (h1(seed * 2.3) - 0.5) * 0.42) * up + (h1(seed * 8.1) - 0.5) * 0.09 * rag * k + 0.5 * (h1(seed * 5.9) - 0.5) * sin(3.1416 * k), yaw = i.own.w * up + (h1(seed * 4.7) - 0.5) * 2.2 * sin(3.1416 * k), lean = 0.12 * up - 0.75 * sin(3.1416 * k) * up - (i.own.z > 0.5 ? 1.35 * lost(seed) : 0.0);
  v.xy = rot(v.xy, tilt); n.xy = rot(n.xy, tilt); v.yz = rot(v.yz, lean); n.yz = rot(n.yz, lean); v.xz = rot(v.xz, yaw); n.xz = rot(n.xz, yaw);
  vec3 a = vec3(c.x + w.x * 1.7, i.pos.y + w.y * 1.4 - (1.0 - smoothstep(0.75, 1.0, c.z)) * 0.5 - (i.own.z > 0.5 ? mix(1.25, i.pos.y - 0.16, lost(seed)) : 1.0) * low(seed) + 0.32 * glad(seed), i.own.z > 0.5 ? c.y - (0.16 + 0.35 * lost(seed)) * low(seed) : c.y - 0.05), z = ${v3([WHITE.at[0], WHITE.at[1], WHITE.at[2]])} + vec3((h1(seed * 6.7) - 0.5) * 0.16 * rag, (h1(seed * 7.9) - 0.5) * 0.12 * rag, i.own.y * 0.05);
  if (mine) z = ${v3([WHITE.at[0], WHITE.at[1], WHITE.at[2]])} + AIR[line] + vec3(0.0, 0.035 * sin(d * 2.6 + seed * 40.0), 0.0);
  vec3 b = a + vec3(0.0, 1.5 + 1.3 * h1(seed * 1.9), 0.0), e = z + vec3((h1(seed * 9.7) - 0.5) * 2.0, 1.1, -3.5 * smoothstep(0.0, 12.0, z.z - a.z)); float m = 1.0 - k;
  i.pos = a * m * m * m + b * 3.0 * m * m * k + e * 3.0 * m * k * k + z * k * k * k; p = v; float white = smoothstep(0.12, 0.62, k);
  i.tint = part == 1 ? mix(i.tint, vec3(0.957, 0.945, 0.918), white) : mix(vec3(1.0), vec3(4.0, 4.3, 4.6), white); i.glow = 0.08 * white;
  if (mine) { // red to the last moment; then it is only a line
    float u = clamp((d - GO[line].x) / GO[line].y, 0.0, 1.0), way = u * u * (3.0 - 2.0 * u), flat_ = smoothstep(line == ${LAST - 1} ? 0.25 : 0.5, 1.0, u), grey = smoothstep(line == ${LAST - 1} ? 0.74 : 0.62, 0.98, u); vec4 l = LINE[line]; vec3 ink = max(vec3(uvec3(a_ink, a_ink >> 8, a_ink >> 16) & 255u) / 255.0, 0.02);
    p.xy = rot(p.xy, (h1(seed * 3.7) - 0.5) * 0.5 * k * (1.0 - way)); p.xy *= mix(vec2(1.0), l.zw / size, flat_); p.z *= 1.0 - flat_; i.pos = mix(i.pos, ${v3([WHITE.at[0], WHITE.at[1], WHITE.at[2] + 0.08])} + vec3(l.xy, 0.0), way) + vec3(0.0, 0.25, 0.5) * sin(3.1416 * way);
    i.tint = mix(vec3(1.0), vec3(0.608, 0.612, 0.631) / ink, grey); i.glow = 0.11 * white + 0.12 * grey; n = normalize(mix(n, vec3(0.0, 0.0, 1.0), k)); }
}`;
function v3(a: Vec3): string { return `vec3(${a.map((x) => x.toFixed(3)).join(', ')})`; }
