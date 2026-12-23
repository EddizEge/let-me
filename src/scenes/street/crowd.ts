/** Everybody: some hundred small dark figures, one in five with the lamp of a room in the hand, nearly everyone with a sheet of card. */
import { Stuff, type Inst } from '../../contracts';
import { Paper } from '../../kit/paper';
import { quat, rng, type Vec3 } from '../../math';
import { leaf } from '../house/puppet';
import { CLOCK } from './clock';

export interface Soul { x: number; z: number; tall: number; seed: number; lamp: boolean; sign: boolean; downs: number; yaw: number }
/** Nobody stands where the mayor's boxes are, nor where the camera comes through. Shuffled, so that a slower machine may simply draw fewer. */
export const SOULS: Soul[] = ((): Soul[] => {
  const r = rng(2038), list: Soul[] = [], put = (n: number, z0: number, z1: number): void => {
    for (let i = 0, guard = 0; i < n && guard < 9000; guard++) {
      const z = z0 + (z1 - z0) * r(), far = 95.6 - z, x = -0.70 * far - 1.5 + r() * (1.19 * far + 3); if (Math.abs(x) > 32.4 || (Math.abs(x - 0.4) < 2.4 && z > 78.6) || (Math.abs(x) < 3.0 && z > 81)) continue;
      if (list.some((s) => Math.hypot(s.x - x, (s.z - z) * 0.8) < 0.46)) continue; i++;
      const text = x < -0.33 * far; // the words stand here: fewer lamps
      list.push({ x, z, tall: 0.86 + r() * 0.24 - (r() > 0.9 ? 0.26 : 0), seed: r(), lamp: r() < (text ? 0.1 : 0.24), sign: r() < 0.86, downs: 4.7 + r() * 2.4, yaw: (r() - 0.5) * 1.1 });
    }
  };
  put(210, 66, 86.4); put(170, 45, 66); put(110, 23, 45);
  for (let i = list.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [list[i], list[k]] = [list[k], list[i]]; }
  for (const s of list) if (s.lamp) s.sign = false;
  return list;
})();

/** From here on they are made of card, further away they are only cut out. */
const NEAR = 66;
const COAT = ['#3a4560', '#574736', '#3f5148', '#64454a', '#4a505a', '#6b5636', '#33394a', '#5d6350'], SCARF = ['#b98434', '#6f8468', '#60788c', '#a86c60', '#cdb98f'], rgb = (c: string): Vec3 => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as Vec3;
export const figures = (near: boolean): Inst[] => SOULS.filter((s) => s.z > NEAR === near).map((s) => ({ pos: [s.x, 0.03, s.z], rot: quat([0, 1, 0], s.yaw * 0.6), size: [s.tall, s.tall, s.tall], tint: rgb(COAT[Math.floor(s.seed * 977) % COAT.length]), seed: s.seed, own: [s.lamp ? 2.75 : s.sign ? 2.62 : 2.2 + ((s.seed * 31) % 1) * 0.8, s.lamp ? -0.35 : s.sign ? -2.62 : -2.2 - ((s.seed * 57) % 1) * 0.8, s.downs, s.lamp ? 1 : 0] }));
/** The same figure twice: near = cut from thick card, with its pale rim; far = the bare outline. 1 coat, 2 head, 3 to 5 hair, cap, hood, 6 to 9 arms, 10 and 11 legs, 12 skirt, 13 scarf. */
export function person(near: boolean): Paper {
  const p = new Paper(), one = (part: number, z: number, o: [number, number][]): void => {
    p.ink('#ffffff'); if (near) { p.piece(part - 1).put([0, 0, z], [0, 0, 0], (q) => q.cut(o, 0.02)); return; }
    leaf(p.piece(part), z, o);
  };
  const n = near ? 10 : 8, arc = (x: number, y: number, rx: number, ry: number, from: number, to: number, k = n): [number, number][] => Array.from({ length: k + 1 }, (_, i) => { const a = ((from + ((to - from) * i) / k) * Math.PI) / 180; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; }), ring = (x: number, y: number, rx: number, ry: number, k = n): [number, number][] => arc(x, y, rx, ry, 0, 360, k).slice(0, -1);
  one(1, 0, [[-0.215, 0.58], [0.215, 0.58], [0.18, 0.96], [0.205, 1.25], [0.195, 1.37], [0.13, 1.44], [0.05, 1.48], [-0.05, 1.48], [-0.13, 1.44], [-0.195, 1.37], [-0.205, 1.25], [-0.18, 0.96]]);
  one(2, 0.012, ring(0, 1.6, 0.128, 0.142)); one(3, 0.028, [...arc(0, 1.61, 0.142, 0.155, -8, 188), [-0.11, 1.655], [0.02, 1.70], [0.11, 1.655]]); one(4, 0.028, [[0.2, 1.648], ...arc(0, 1.66, 0.142, 0.13, 0, 180), [-0.142, 1.64]]);
  one(5, 0.028, [...arc(0, 1.6, 0.175, 0.19, -35, 215), [-0.09, 1.52], [-0.1, 1.64], [0, 1.705], [0.1, 1.64], [0.09, 1.52]]); one(13, 0.03, [[-0.12, 1.43], [0, 1.40], [0.12, 1.43], [0.1, 1.5], [-0.1, 1.5]]);
  const sleeve = (y0: number, w0: number, y1: number, w1: number): [number, number][] => [...arc(0, y1, w1, w1, 180, 360, 3), ...arc(0, y0, w0, w0, 0, 180, 3)];
  for (const [u, f, z] of [[6, 7, 0.042], [8, 9, 0.046]] as const) { one(u, z, sleeve(1.36, 0.058, 1.1, 0.05)); one(f, z + 0.006, sleeve(1.1, 0.05, 0.92, 0.043)); one(f, z + 0.012, ring(0, 0.845, 0.056, 0.066, near ? 8 : 6)); }
  one(10, -0.012, [[0.025, 0], [0.155, 0], [0.14, 0.05], [0.13, 0.66], [0.02, 0.66]]); one(11, -0.012, [[-0.155, 0], [-0.025, 0], [-0.02, 0.66], [-0.13, 0.66], [-0.14, 0.05]]); one(12, 0.014, [[-0.27, 0.36], [0, 0.34], [0.27, 0.36], [0.172, 0.97], [-0.172, 0.97]]);
  return p;
}
const v3 = (c: string): string => `vec3(${rgb(c).map((x) => x.toFixed(3)).join(', ')})`;
/** own: right arm, left arm (radians; up), when they come down, has a lamp. */
export const CROWD = `${CLOCK}
vec2 rot(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
void act(inout vec3 p, inout vec3 n, inout One i) {
  int part = int(a_part + 0.5); float s = since(), d = done(), seed = i.seed; vec3 c = comes(i.pos.xz, seed, s);
  if (c.z <= 0.0 || part >= 3 && part <= 5 && part - 3 != int(h1(seed * 9.1) * 3.0) || part == 12 && h1(seed * 4.3) < 0.55 || part == 13 && h1(seed * 9.1) > 0.667) { p = vec3(0.0); return; }
  float walk = 1.0 - smoothstep(0.75, 1.0, c.z), sunk = low(seed), joy = glad(seed), awed = awe(seed), seek = lost(seed) * (1.0 - awed), kid = child(seed) * (1.0 - awed), chill = freeze(seed) * (1.0 - 0.6 * kid); vec3 k = shake(seed, s) * (1.0 - walk), q = a_pos; float down = max(d < i.own.z ? 0.0 : ease((d - i.own.z) / 0.75), sunk);
  if (part >= 6 && part <= 9) {
    float side = part < 8 ? 1.0 : -1.0, up = part < 8 ? i.own.x : i.own.y; bool fore = part == 7 || part == 9; up += 0.16 * sin(s * 8.0 + seed * 50.0 + side) * (1.0 - walk) * step(1.0, abs(up)) * (1.0 - pose(seed)); float a = mix(mix(up, side * 0.10, down), side * (2.6 + 0.3 * h1(seed * 8.7)), joy), e = mix(mix(side * 0.45 * step(1.0, abs(up)), -side * (sunk > 0.0 ? 0.55 : 0.10), down), side * 0.1, joy) + side * 1.5 * fold(down) * (1.0 - joy);
    if (i.own.w < 0.5) { a = mix(a, side * 0.34, chill); e = mix(e, -side * 1.95, chill); } if (side > 0.0 && i.own.w < 0.5 && h1(seed * 5.9) < 0.5) { a = mix(a, 2.3, awed); e = mix(e, 2.0, awed); } if (fore) q.xy = vec2(0.0, 1.1) + rot(q.xy - vec2(0.0, 1.1), e); q.xy = vec2(side * 0.17, 1.36) + rot(q.xy - vec2(0.0, 1.37), a);
  }
  if (part == 10 || part == 11) q.xy = vec2(0.0, 0.66) + rot(q.xy - vec2(0.0, 0.66), (part == 10 ? 1.0 : -1.0) * (0.45 * walk * sin(s * 16.0 + seed * 9.0) + 0.05));
  if (part >= 2 && part <= 5 || part == 13) { q.xy = vec2(0.0, 1.46) + rot(q.xy - vec2(0.0, 1.46), k.z * 0.9 + 0.16 * down * (h1(seed) - 0.5)); q.y -= 0.02 * down * (1.0 - awed) + 0.055 * chill - 0.02 * awed; q.x += 0.05 * awed * clamp((2.1 - c.x) * 0.4, -1.0, 1.0); q.x += 0.045 * seek * (1.0 - kid) * sin(held() * (0.9 + h1(seed * 2.7)) + seed * 40.0); }
  if (part == 1 || part == 13) q.y += 0.035 * chill * smoothstep(1.15, 1.35, q.y); q.x += 0.007 * chill * sin(held() * 37.0 + seed * 50.0);
  q.z += 0.16 * awed * max(q.y - 0.7, 0.0); q.xy = rot(q.xy, -k.z * 0.55); q.xy += k.xy; if (kid > 0.0) { vec2 w = vec2(-0.05, 85.35) - c.xy; float y = -clamp(atan(w.x, abs(w.y) + 0.5) * 1.3, -1.05, 1.05) * kid; q.xz = rot(q.xz, y); n.xz = rot(n.xz, y); }
  p = q * i.size; i.pos.xz = c.xy;
  vec3 skin = mix(vec3(0.66, 0.50, 0.37), vec3(0.36, 0.26, 0.20), step(0.5, h1(seed * 6.1))), wool = part == 13 && h1(seed * 2.9) < 0.45 ? i.tint * 0.8 : h1(seed * 3.3) < 0.3 ? ${v3(SCARF[0])} : h1(seed * 3.3) < 0.55 ? ${v3(SCARF[1])} : h1(seed * 3.3) < 0.8 ? ${v3(SCARF[2])} : ${v3(SCARF[3])};
  i.tint = part == 2 || (part == 7 || part == 9) && a_pos.y < 0.914 ? skin : part == 3 ? mix(vec3(0.20, 0.15, 0.13), vec3(0.42, 0.33, 0.24), step(0.7, h1(seed * 5.3))) : part == 4 || part == 13 ? wool : part >= 10 && part < 12 ? vec3(0.17, 0.17, 0.20) : i.tint;
}`;

/** These few are no lamps: a candle in a paper cone. They burn on when everything else goes dark. */
const CANDLES = ((): Set<Soul> => { const all = SOULS.filter((s) => s.lamp), chosen = new Set<Soul>(); for (const [x, z] of [[-2.9, 83], [3.1, 82], [-4.6, 77], [4.9, 75], [1.6, 71], [-2.4, 68], [8.6, 79], [-9.5, 72]]) { const s = all.filter((q) => !chosen.has(q)).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]; if (s) chosen.add(s); } return chosen; })();
/** The lamps of the rooms, carried by hand: a cone of card with the light under it. */
export const bearers = (): Inst[] => SOULS.filter((s) => s.lamp).map((s) => ({ pos: [s.x, 0.03, s.z], size: [s.tall, s.tall, s.tall], seed: s.seed, glow: 1, tint: rgb(['#efe3cb', '#d6a552', '#7e9470', '#6f8ca3', '#e6cd92'][Math.floor(s.seed * 311) % 5]), own: [CANDLES.has(s) ? 1 : 0, 0, 0, 0] }));
export function lantern(): Paper { const p = new Paper(); p.piece(0).ink('#ffffff').turn([[0.27, -0.04], [0.09, 0.17], [0, 0.17]], 9, false); p.piece(1).ink('#ffc27a', Stuff.Light).turn([[0.24, -0.05], [0.0, -0.11]], 9, false); p.piece(2).ink('#4a4640').wire([[0, 0.17, 0], [0.02, 0.36, 0]], 0.012, 3); return p; }
const HELD = `float burn = i.own.x > 0.5 ? 0.8 : burns(aside(i.pos.xz)); vec3 c = comes(i.pos.xz, i.seed, since()), k = shake(i.seed, since()) * smoothstep(0.75, 1.0, c.z); float s0 = i.size.y, on = step(1e-4, c.z), dim = (over() ? 1.3 + 0.7 * exp(-3.5 * done()) : 1.0) * (1.0 - 0.5 * smoothstep(1.0, 3.4, done())); i.pos = vec3(c.x + (0.34 + k.x * 1.5) * s0, i.pos.y + (1.86 + k.y - (i.own.x > 0.5 ? 0.35 : 0.75) * low(i.seed)) * s0, c.y + 0.1);`;
export const LANTERN = `${CLOCK}
void act(inout vec3 p, inout vec3 n, inout One i) { ${HELD} int part = int(a_part + 0.5); float a = k.z * 1.2, co = cos(a), si = sin(a); p.xy = vec2(co * p.x - si * p.y, si * p.x + co * p.y); p *= on; i.glow = part == 2 ? max(0.55 * dim * burn, 1e-4) : 0.0; if (part != 1) i.tint = part == 2 ? mix(vec3(0.22, 0.20, 0.19), vec3(1.0), smoothstep(0.0, 0.2, burn)) : vec3(1.0); }`;
/** The light it throws (render/lamps.ts). */
export const LANTERN_LIGHT = `${CLOCK}
void act(inout vec3 p, inout vec3 n, inout One i) { ${HELD} i.size = vec3(2.7, 2.6, 2.7); i.glow *= on * dim * burn * smoothstep(0.3, 0.9, c.z); i.own = vec4(0.0); }`;
