/** The night before: in every room somebody still sits behind towers of paper. Then the button is pressed, and the paper flies out of fifty windows like birds. */
import type { Inst } from '../../contracts';
import { Paper } from '../../kit/paper';
import { clamp, quat, rng, type Vec3 } from '../../math';
import { DYE, WOOD } from './props';
import { BACK, type Room, ROOMS } from './plan';

/** Somebody who works late: k = which of the room's people, where, facing right (1) or left; joy, goes: seconds after the gate at which the arms go up and at which the day begins for them. */
export interface Late { k: number; act: string; x: number; z: number; side: 1 | -1; joy: number; goes: number }
interface Desk { r: Room; x: number; z: number; brought: boolean; side: 1 | -1; late: Late[] }
const rgb = (c: string): Vec3 => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as Vec3, HALF = 1.17;

export const DESKS: Desk[] = ROOMS.map((r) => {
  const n = rng(r.i * 29 + 11), own = r.things.find((t) => t.name === 'table' && Math.abs(t.x) < 0.72), x = own ? own.x : clamp(r.lamp.x, -0.25, 0.25), z = own ? 1.5 : 1.74, side: 1 | -1 = x > 0.2 ? 1 : x < -0.2 ? -1 : n() > 0.5 ? 1 : -1;
  const grown = r.people.map((p, k) => ({ p, k })).filter((q) => q.p.size !== 'C'), kids = r.people.map((p, k) => ({ p, k })).filter((q) => q.p.size === 'C' && q.p.act !== 'lie'), joy = (): number => 0.16 + n() * 0.26, u = n(), late: Late[] = [];
  const add = (k: number, act: string, dx: number, dz: number, s: 1 | -1): void => { const j = joy(); late.push({ k, act, x: clamp(x + dx, -HALF, HALF), z: dz, side: s, joy: j, goes: j + 0.62 + n() * 0.25 }); };
  if (grown[0]) add(grown[0].k, u < 0.42 ? 'tired' : u < 0.70 ? 'late' : u < 0.84 ? 'gape' : 'doze', -side * 0.72, z - 0.03, side);
  if (grown[1] && n() < 0.55) add(grown[1].k, 'phone', side * 0.98, z - 0.35, side > 0 ? -1 : 1);
  if (kids[0] && n() < 0.5) add(kids[0].k, 'tug', -side * 1.16, z + 0.32, side);
  return { r, x, z, brought: !own, side, late };
});
const OF = new Map(DESKS.map((d) => [d.r.i, d]));
export const lateIn = (r: Room, k: number): Late | undefined => OF.get(r.i)?.late.find((l) => l.k === k);

/** A plain table (parts 1 to 9: only where the room has none) and the chair in front of it. x = 0 the middle of the table, the chair on its left. */
export function desk(): Paper {
  const p = new Paper(); p.piece(0).ink('#ffffff').box(1.08, 0.05, 0.62, '', [0, 0.69, 0]); for (const s of [-1, 1]) { p.piece(1); p.box(0.05, 0.69, 0.48, 'Yy', [s * 0.42, 0, 0]); }
  p.piece(10).ink('#d9c8ae').box(0.4, 0.04, 0.4, '', [-0.74, 0.43, 0]); p.piece(11).box(0.04, 0.52, 0.4, '', [-0.93, 0.45, 0]); for (const z of [-0.17, 0.17]) { p.piece(12); p.box(0.38, 0.43, 0.035, 'Yy', [-0.74, 0, z]); }
  return p;
}
export const desks = (): Inst[] => DESKS.map((d) => { const n = rng(d.r.i * 5 + 2); return { pos: [d.r.at[0] + d.x, d.r.at[1], BACK + d.z], size: [d.side, 1, 1], tint: rgb((n() > 0.4 ? WOOD : DYE)[Math.floor(n() * 5)]), seed: d.r.i / 50, own: [d.brought ? 1 : 0, 0.75 + n() * 0.35, 0, 0] }; });
/** own: brings its own table, when it is folded away. */
export const DESK = `
void act(inout vec3 p, inout vec3 n, inout One i) {
  int part = int(a_part + 0.5); float k = clamp((uDone - i.own.y) / 0.26, 0.0, 1.0); if (k >= 1.0 || part < 10 && i.own.x < 0.5) { p = vec3(0.0); return; }
  p.y *= 1.0 - k * k; p.z += p.y * 0.4 * k; int r = roomOf(i.pos.xy); i.pos.xy += settled(i.pos.xy); if (part >= 10) i.tint = vec3(1.0);
}`;

const REAM = 0.072;
/** Every tower is made of the sheets that will fly: a ream each, the topmost first. The towers nobody would miss come last in the list. */
export function piles(): Inst[] {
  const first: Inst[] = [], rest: Inst[] = [];
  for (const d of DESKS) {
    const n = rng(d.r.i * 41 + 7), late = n() * 0.16, phone = d.late.some((l) => l.act === 'phone'), tug = d.late.some((l) => l.act === 'tug');
    const tower = (list: Inst[], x: number, y: number, z: number, count: number): void => {
      let sx = 0, sz = 0; const lean = (n() - 0.5) * 0.02;
      for (let j = 0; j < count; j++) {
        sx += lean + (n() - 0.5) * 0.035; sz += (n() - 0.5) * 0.02; const top = (count - 1 - j) / Math.max(count, 8), c = n();
        list.push({ pos: [d.r.at[0] + clamp(x + sx, -HALF, HALF), d.r.at[1] + y + j * REAM, BACK + z + sz], rot: quat([0, 1, 0], (n() - 0.5) * 0.5), size: [0.34 + n() * 0.05, REAM, 0.27], tint: rgb(c < 0.72 ? '#fbf6ea' : c < 0.86 ? '#efe4cc' : c < 0.94 ? '#dfe6ea' : '#f0d9cc'), seed: n(), own: [0.08 + late + 0.42 * top + n() * 0.1, 1.02 + n() * 0.2, (d.r.i * 0.618) % 1, n()] });
      }
    };
    tower(first, d.x + d.side * 0.06, 0.74, d.z - 0.12, 3 + Math.floor(n() * 5)); tower(first, d.x + d.side * 0.40, 0.74, d.z + 0.04, 7 + Math.floor(n() * 8));
    if (!phone) tower(first, d.x + d.side * (0.78 + n() * 0.12), 0, d.z + 0.18, 10 + Math.floor(n() * 10));
    if (!tug) tower(rest, d.x - d.side * 1.16, 0, d.z - 0.3, 6 + Math.floor(n() * 9));
  }
  return [...first, ...rest];
}
/** One ream, or one bird: two halves that fold along the middle. One metre each way, on y = 0. */
export function ream(): Paper {
  const p = new Paper().piece(0).ink('#ffffff'), x = 0.5, z = 0.5;
  for (const s of [-1, 1]) {
    const a = s < 0 ? -x : 0, b = s < 0 ? 0 : x; p.face([a, 1, z], [b, 1, z], [b, 1, -z], [a, 1, -z]); p.face([a, 0, -z], [b, 0, -z], [b, 0, z], [a, 0, z]); p.face([a, 0, z], [b, 0, z], [b, 1, z], [a, 1, z], 1);
    if (s < 0) p.face([-x, 0, -z], [-x, 0, z], [-x, 1, z], [-x, 1, -z], 1); else p.face([x, 0, z], [x, 0, -z], [x, 1, -z], [x, 1, z], 1);
  }
  return p;
}
/** own: when it leaves, seconds it flies, its flock, its place in the flock. Out of the window first, then up and to the left, where the light comes from. */
export const BIRD = `
float h1(float n) { return fract(sin(n * 127.1 + 3.7) * 43758.5453); }
void act(inout vec3 p, inout vec3 n, inout One i) {
  float t = uDone - i.own.x, u = t / i.own.y; vec2 s0 = settled(i.pos.xy); if (u >= 1.0) { p = vec3(0.0); return; } i.pos.xy += s0; i.glow = 0.05; if (t <= 0.0) return;
  float a = i.seed, g = i.own.z, air = smoothstep(0.0, 0.16, t), big = mix(1.0, 2.1, smoothstep(0.02, 0.35, t)), flap = air * (0.35 + 0.75 * sin(6.2832 * (3.4 + a) * t + a * 40.0)), c = cos(flap), s = sin(flap);
  vec3 q = vec3(a_pos.x * i.size.x, (a_pos.y - 0.5) * i.size.y * (1.0 - 0.93 * air), a_pos.z * i.size.z) * big, m = normalize(a_nor.xyz); float w = sign(a_pos.x + 1e-4 * a_nor.x);
  float side = abs(q.x); q = vec3(w * (side * c - q.y * s), side * s + q.y * c, q.z); m = vec3(m.x * c - w * m.y * s, m.y * c + w * m.x * s, m.z);
  vec3 way = vec3(-3.0 - 19.0 * h1(g * 7.0) - 7.0 * h1(a), 19.0 + 17.0 * h1(g * 3.0 + 0.4) + 9.0 * h1(a + 0.7), 4.0 + 11.0 * h1(g * 5.0) + 6.0 * h1(a + 0.3)); float far = pow(u, 1.75), out1 = 1.0 - pow(1.0 - min(t / 0.42, 1.0), 2.0);
  vec3 go = way * far + vec3(0.0, 0.22 * air, 2.1 * out1) + vec3(sin(t * 7.0 + a * 30.0) * 0.5, sin(t * 9.0 + a * 50.0) * 0.4, 0.0) * smoothstep(0.2, 0.6, t);
  float yaw = air * (-0.75 + (h1(a * 3.0) - 0.5) * 1.3), up = air * (0.95 + (h1(a * 5.0) - 0.5) * 0.7), roll = air * 0.6 * sin(t * 5.0 + a * 21.0); // the long side is the wing: it flies along its own z, tilted towards us
  vec2 e = vec2(cos(up), sin(up)); q.yz = vec2(e.x * q.y + e.y * q.z, e.x * q.z - e.y * q.y); m.yz = vec2(e.x * m.y + e.y * m.z, e.x * m.z - e.y * m.y);
  e = vec2(cos(roll), sin(roll)); q.xy = vec2(e.x * q.x - e.y * q.y, e.y * q.x + e.x * q.y); m.xy = vec2(e.x * m.x - e.y * m.y, e.y * m.x + e.x * m.y);
  e = vec2(cos(yaw), sin(yaw)); q.xz = vec2(e.x * q.x + e.y * q.z, e.x * q.z - e.y * q.x); m.xz = vec2(e.x * m.x + e.y * m.z, e.x * m.z - e.y * m.x);
  p = q * (1.0 - smoothstep(0.93, 1.0, u)); n = m; i.pos += go; i.glow = 0.05 + 0.13 * air;
}`;
