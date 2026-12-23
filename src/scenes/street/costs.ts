/** The first things that stop when the card is held: the pizza drone, the heating, and later the planes that may not land. All of it hangs on Frame.held alone and runs backwards when the finger lifts. */
import { HOUSE, Stuff, type Frame, type Inst } from '../../contracts';
import { Paper } from '../../kit/paper';
import { clamp, euler, lerp, qmul, quat, rng, smooth, type Vec3 } from '../../math';
import { leaf } from '../house/puppet';
import { ROOMS } from '../house/plan';
import { awake, CLOCK } from './clock';
import { SOULS } from './crowd';
import { COST } from './times';

const both = (k: number): number => { const x = clamp(k, 0, 1); return x < 0.5 ? 4 * x ** 3 : 1 - 4 * (1 - x) ** 3; }, out = (k: number): number => 1 - (1 - clamp(k, 0, 1)) ** 3;
const ring = (x: number, y: number, r: number, n = 12, from = 0, to = 360): [number, number][] => Array.from({ length: n + (to - from < 360 ? 1 : 0) }, (_, i) => { const a = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });

// ---- pizza ----
/** Where it waits in the air, where it comes down: into the hands of the one with the cap; and where it stays: the box is warm. */
const HOVER: Vec3 = [0.22, 5.0, 84.4], CAUGHT: Vec3 = [1.22, 3.24, 85.5], HUGGED: Vec3 = [1.26, 1.78, 85.42], K = 1.22;
const ARM = 0.52, TIPS: [number, number][] = [[-ARM, 0.26], [ARM, 0.26], [-ARM * 0.86, -0.26], [ARM * 0.86, -0.26]];
/** Folded from card. parts: 1 body, 2 its red light, 3 the box, 4 the slice on it, 10 to 13 the propellers. The box hangs so that one can see what is in it. */
export function drone(): Paper {
  const p = new Paper(), of = (k: number): Paper => p.piece(k - 1);
  for (const [i, [x, z]] of TIPS.entries()) {
    p.ink('#e9e2d2'); const l = Math.hypot(x, z); p.put([x / 2, 0.05, z / 2], [0, Math.atan2(-z, x), 0], () => { of(1).box(l, 0.035, 0.07, 'xX'); }); of(1).ink('#4b5a68').turn([[0.045, 0.02], [0.035, 0.15]], 8, false);
    p.put([x, 0.02, z], [0, 0, 0], () => { of(1).ink('#4b5a68').turn([[0.05, 0], [0.04, 0.12], [0, 0.13]], 8, false); });
    p.put([x, 0.165, z], [0, 0, 0], () => { p.ink(i % 2 ? '#d9ad3f' : '#efe6d2'); for (const s of [0, 1]) p.put([0, 0, 0], [0, s * Math.PI, 0], () => { p.piece(10 + i).face([0.02, 0.012, 0.045], [0.30, -0.012, 0.055], [0.30, 0.022, -0.055], [0.02, 0.012, -0.03]); p.piece(10 + i).face([0.02, 0.008, -0.03], [0.30, 0.018, -0.055], [0.30, -0.016, 0.055], [0.02, 0.008, 0.045]); }); });
  }
  of(1).ink('#5f86a6').box(0.46, 0.15, 0.34, '', [0, 0.0, 0]); of(1).ink('#7fa3bf').box(0.30, 0.07, 0.24, 'y', [0, 0.15, 0]); of(1).ink('#efe6d2').box(0.36, 0.045, 0.01, 'z', [0, 0.055, 0.175]);
  p.ink('#ff4a30', Stuff.Light).put([0, 0.22, 0.02], [0, 0, 0], () => { p.piece(2).turn([[0.075, 0], [0.07, 0.07], [0, 0.12]], 10); });
  p.ink('#6b6156'); for (const x of [-0.27, 0.27]) of(1).box(0.014, 0.2, 0.014, 'yY', [x * 0.78, -0.19, 0.06]);
  // a box as every pizza has one, and the picture on its lid
  p.put([0, -0.50, 0.10], [0.16, 0, 0], () => {
    of(3).ink('#f3e6cb').box(0.78, 0.66, 0.10, '', [0, -0.33, 0]); of(3).ink('#c8402c').box(0.785, 0.055, 0.104, 'zyY', [0, 0.255, 0]).box(0.785, 0.03, 0.104, 'zyY', [0, -0.315, 0]);
    const z = 0.0525, tilt = ([x, y]: [number, number]): [number, number] => [x * 0.96 - y * 0.28, y * 0.96 + x * 0.28 - 0.02], cut = (c: string, d: number, o: [number, number][]): void => { p.ink(c).piece(4); leaf(p, z + d, o.map(tilt)); };
    cut('#b06a2c', 0.0, [[-0.235, 0.155], [-0.13, 0.215], [0, 0.235], [0.13, 0.215], [0.235, 0.155], [0.205, 0.085], [-0.205, 0.085]]); cut('#f2b632', 0.002, [[-0.2, 0.115], [-0.1, 0.15], [0, 0.16], [0.1, 0.15], [0.2, 0.115], [0.02, -0.26], [-0.02, -0.26]]);
    for (const [x, y, r] of [[-0.085, 0.075, 0.042], [0.075, 0.055, 0.045], [-0.01, -0.055, 0.042]]) cut('#c8402c', 0.004, ring(x, y, r, 10)); for (const [x, y] of [[0.0, 0.1], [-0.045, 0.0], [0.045, -0.03]]) cut('#5f8f4c', 0.005, [[x - 0.022, y - 0.008], [x + 0.02, y - 0.014], [x + 0.022, y + 0.008], [x - 0.018, y + 0.014]]);
  });
  return p;
}
/** own: how far the propellers have turned, its red light, how much it shines by itself, how far the box swings. */
export const DRONE = `void act(inout vec3 p, inout vec3 n, inout One i) {
  int part = int(a_part + 0.5); vec4 o = i.own; i.own = vec4(0.0); i.glow = o.z;
  if (part >= 10 && part < 20) { int k = part - 10; vec2 c = k == 0 ? vec2(${TIPS[0].map((x) => x.toFixed(3)).join(', ')}) : k == 1 ? vec2(${TIPS[1].map((x) => x.toFixed(3)).join(', ')}) : k == 2 ? vec2(${TIPS[2].map((x) => x.toFixed(3)).join(', ')}) : vec2(${TIPS[3].map((x) => x.toFixed(3)).join(', ')}); float a = (k == 0 || k == 3 ? 1.0 : -1.0) * o.x + float(k) * 1.3, co = cos(a), si = sin(a); vec2 q = p.xz - c; p.xz = c + vec2(co * q.x - si * q.y, si * q.x + co * q.y); }
  if (part == 2) { i.glow = max(o.y, 0.02); i.tint = mix(vec3(0.42, 0.30, 0.30), vec3(1.0), smoothstep(0.0, 0.3, o.y)); }
  if (part == 3 || part == 4) { float co = cos(o.w), si = sin(o.w); vec2 q = p.xy; p.xy = vec2(co * q.x - si * q.y, si * q.x + co * q.y); }
}`;
/** How far it has come down: it hangs there for a moment, sinks, swinging like a leaf, and lies in somebody's hands. */
export const lands = (h: number): number => both((h - COST.pizza - 0.35) / 1.75);
const RATE = 21, SLOW = 0.16, BLINK = 2.6;
/** Once the card turns over it is gone, with its pizza: 'Let me.' has the lamp and the cord to itself. */
export function droneNow(f: Frame): Inst {
  const over = f.done >= 0, s = over ? 0 : smooth(0, 1, f.stop), h = f.held, late = Math.max(h - COST.pizza, 0), u = awake(f) + clamp(f.turn - 0.9, 0, 3) - (over ? 0 : h) + Math.min(h, COST.pizza) + SLOW * (1 - Math.exp(-late / SLOW)) + Math.max(f.done, 0), k = lands(h) * s, hug = both((h - COST.heat - 0.7) / 0.9) * s, comes = out((f.since - 2.2) / 1.9), goes = Math.max(both((f.turn - 0.55) / 1.6), over ? both(f.done / 1.5) : 0), air = 1 - k;
  const swing = s * Math.sin((h - COST.pizza) * 4.6) * smooth(0, 0.35, late) * (1 - lands(h)), bob = 0.07 * Math.sin(u * 2.3) * air, x = lerp(HOVER[0], CAUGHT[0], k) + 0.24 * s * smooth(COST.child, COST.child + 0.6, h) + 0.34 * swing * smooth(0.2, 0.9, late) + 0.10 * Math.sin(u * 1.1) * air + (1 - comes) * 8.5 + goes * 7;
  const v = Math.max(0, h - COST.pizza - 1.95), sag = 0.10 * Math.sin(v * 11) * Math.exp(-5.5 * v) * s; // whoever catches it feels its weight
  const y = lerp(HOVER[1], CAUGHT[1], k) + (HUGGED[1] - CAUGHT[1]) * hug - sag + bob - 0.10 * s * smooth(0, 0.25, late) * air + (1 - comes) * 2.4 + goes * 3.4, z = lerp(HOVER[2], CAUGHT[2], k) + (HUGGED[2] - CAUGHT[2]) * hug - 2.5 * goes, blink = ((late * BLINK) % 1) < 0.42 ? 1 : 0.06, tired = 1 - smooth(COST.heat + 1.6, COST.heat + 2.4, h);
  return { pos: [x, y, z], rot: euler(0.10 * air, 0.12 * Math.sin(u * 0.7) * air - 0.1, 0.24 * swing - 0.48 * (1 - comes) * comes - 0.12 * k - 0.25 * Math.sin(goes * Math.PI)), size: [K, K, K], own: [(u * RATE) % (2 * Math.PI), lerp(0.35, blink * tired * 0.9, s * smooth(0, 0.1, late)), 0.075 + 0.05 * s * (1 - smooth(COST.heat - 0.2, COST.heat + 0.5, h)) - 0.072 * hug, -0.5 * swing * 0.24] };
}

const v3 = (a: Vec3): string => `vec3(${a.map((q) => q.toFixed(3)).join(', ')})`;
/** GLSL for the lamps of the square: what its red light throws on those below. */
export const ALARM = `vec4 alarm(float h, float s) { float u = clamp((h - ${(COST.pizza + 0.35).toFixed(2)}) / 1.75, 0.0, 1.0), k = (u < 0.5 ? 4.0 * u * u * u : 1.0 - 4.0 * pow(1.0 - u, 3.0)) * s; return vec4(mix(${v3(HOVER)}, ${v3(CAUGHT)}, k) + vec3(0.0, 0.42, 0.25), s * step(${COST.pizza.toFixed(2)}, h) * step(fract((h - ${COST.pizza.toFixed(2)}) * ${BLINK.toFixed(2)}), 0.42) * (1.0 - smoothstep(${(COST.heat - 0.1).toFixed(2)}, ${(COST.heat + 0.3).toFixed(2)}, h))); }`;

// ---- the heating ----
/** The windows of the house without a light behind them: panes in the blue of ice, one floor after the other from the roof down. Not hers. */
export function panes(): Inst[] { return ROOMS.map((r): Inst => ({ pos: [r.at[0], r.at[1] + 0.06, HOUSE.open + 0.06], size: [(r.i * 7) % 5 < 2 ? -1 : 1, 1, 1], seed: ((r.i * 0.618) % 1) * 0.98 + (HOUSE.high - 1 - Math.floor(r.i / HOUSE.wide)), glow: 0.05 })); }
export function pane(): Paper {
  const p = new Paper(), w = HOUSE.w / 2 - 0.12, h = HOUSE.h - 0.36, m = 0.05; p.ink('#86b4d6', Stuff.Light); for (const s of [-1, 1]) for (const [y0, y1] of [[0, h * 0.66 - m], [h * 0.66 + m, h]]) { const a = s < 0 ? -w : m, b = s < 0 ? -m : w; p.piece(1).face([a, y0, 0], [b, y0, 0], [b, y1, 0], [a, y1, 0]); }
  p.ink('#dcedf8', Stuff.Light); const needle = (x: number, y: number, a: number, l: number, t: number): void => { const u = Math.cos(a), v = Math.sin(a); p.piece(2).face([x + v * t, y - u * t, 0.012], [x + u * l, y + v * l, 0.012], [x - v * t, y + u * t, 0.012], [x - v * t, y + u * t, 0.012]); }; // frost: it grows out of the corners
  for (const [x, y, from, k] of [[-w, 0, 0, 1], [w, 0, Math.PI / 2, 0.8], [w, h, Math.PI, 0.55]]) for (const [a, l] of [[0.05, 1.5], [0.32, 0.8], [0.55, 1.2], [0.82, 1.35], [1.08, 0.75], [1.3, 1.15], [1.5, 0.9]]) needle(x, y, from + a, l * k, 0.075 * k);
  return p;
}
export const PANE = `${CLOCK}
void act(inout vec3 p, inout vec3 n, inout One i) { float h = held() - ${COST.heat.toFixed(2)} - floor(i.seed) * ${COST.chill.toFixed(2)} - 0.05, on = stop() * smoothstep(0.0, 0.2, h), ice = smoothstep(0.1, 1.8, h - fract(i.seed) * 0.5) * stop(); if (on <= 0.0) { p = vec3(0.0); return; }
  if (a_part > 1.5) { vec2 c = vec2(sign(p.x) * ${(HOUSE.w / 2 - 0.12).toFixed(3)}, p.y > ${(HOUSE.h / 2).toFixed(2)} ? ${(HOUSE.h - 0.36).toFixed(3)} : 0.0); p.xy = c + (p.xy - c) * ice; } i.glow *= on * (0.75 + 0.5 * fract(i.seed * 7.3)) * (1.0 + 1.6 * exp(-3.2 * max(h, 0.0))) * (1.0 - 0.5 * smoothstep(${COST.floors.toFixed(2)}, ${(COST.floors + 1).toFixed(2)}, held()) - 0.18 * smoothstep(${COST.her.toFixed(2)}, ${(COST.her + 0.8).toFixed(2)}, held()) - 0.14 * smoothstep(${COST.child.toFixed(2)}, ${(COST.child + 0.8).toFixed(2)}, held())); }`; // a floor flares up in blue the moment it goes cold

/** Little clouds of paper in front of their mouths. */
export function breaths(): Inst[] {
  const r = rng(38), near = SOULS.filter((s) => s.z > 72 && Math.abs(s.x) < 0.5 * (95.6 - s.z)).slice(0, 46), front = [[-2.02, 85.1], [-1.37, 85.9], [-1.34, 86.35, 0, -1], [0.20, 86.7, 0.46], [0.6, 85.1], [1.28, 85.9], [1.98, 85.1]];
  return [...front.map(([x, z, up = 0, way = 1]) => ({ x: x + 0.13, y: 1.62 + up, z: z + 0.05, k: 1.25, way })), ...near.map((s) => ({ x: s.x + 0.12, y: 1.6 * s.tall, z: s.z + 0.04, k: 1.4, way: 0 }))].flatMap(({ x, y, z, k, way }) => [0, 1].map((q): Inst => ({ pos: [x, y, z], size: [k, k, k], seed: r(), own: [q * 0.5 + r() * 0.12, 1.9 + r() * 0.9, way || (r() < 0.5 ? -1 : 1), 0], glow: 0.045 })));
}
export const breath = (): Paper => { const p = new Paper().piece(0).ink('#e6eef4', Stuff.Light), o: [number, number][] = []; for (const [x, y, r, a, b] of [[0.06, 0, 0.055, -100, 60], [0.0, 0.05, 0.06, 20, 170], [-0.06, 0.0, 0.05, 110, 270]]) o.push(...ring(x, y, r, 4, a, b)); leaf(p, 0, o); return p; };
export const BREATH = `${CLOCK}
void act(inout vec3 p, inout vec3 n, inout One i) { float on = freeze(i.seed), u = fract(held() / i.own.y + i.own.x), grow = smoothstep(0.0, 0.25, u) * (1.0 - smoothstep(0.55, 0.95, u)); i.pos += vec3(i.own.z * (0.12 + 0.16 * u), -0.04 + 0.26 * u, 0.0); p *= (0.45 + 0.75 * u) * on * grow * (1.0 - smoothstep(${COST.floors.toFixed(2)}, ${(COST.floors + 1.5).toFixed(2)}, held())); i.own = vec4(0.0); }`;

/** A little snow: few flakes, cut with scissors, near the lens larger. */
export function flakes(): Inst[] { const r = rng(12); return Array.from({ length: 230 }, (): Inst => { const far = 5 + r() ** 1.4 * 34, k = 0.018 + 0.0022 * far * (0.6 + r() * 0.7); return { pos: [(r() * 1.5 - 0.72) * far, r() * 9, 95.6 - far], size: [k, k, k], seed: r(), own: [0.45 + r() * 0.4, r() * 6.28, 0, 0], glow: 0.10 }; }); }
export const flake = (): Paper => new Paper().piece(0).ink('#e8f0f6', Stuff.Light).face([-1, -0.6, 0], [0.5, -1, 0], [1, 0.5, 0], [-0.5, 1, 0]);
export const FLAKE = `${CLOCK}
void act(inout vec3 p, inout vec3 n, inout One i) { float h = held() - ${COST.heat.toFixed(2)}, on = stop() * smoothstep(0.3 + 2.0 * i.seed, 0.8 + 2.0 * i.seed, h), a = h * 1.3 + i.own.y; if (on <= 0.0) { p = vec3(0.0); return; }
  float c = cos(a), s = sin(a); p.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y); p.x *= 0.45 + 0.55 * abs(cos(a * 1.7)); p *= on; i.glow *= 1.0 - 0.55 * smoothstep(${(COST.floors - 0.2).toFixed(2)}, ${(COST.floors + 0.6).toFixed(2)}, held()); i.pos.y = mod(i.pos.y - h * i.own.x, 9.0); i.pos.x += 0.22 * sin(h * 0.9 + i.own.y * 3.0); i.own = vec4(0.0); }`;

// ---- forty planes ----
export const PLANES = 40, EARLY = 0.35;
/** A dart folded from one sheet, nose towards +x; its lamps: 2 red, 3 white, 4 the white one in front. */
export function plane(): Paper {
  const p = new Paper(), two = (a: Vec3, b: Vec3, c: Vec3): void => { p.piece(0).face(a, b, c, c); p.piece(0).face(a, c, b, b); }; p.ink('#dfe6ec', Stuff.Light); two([1, 0, 0], [-0.8, 0.10, -0.62], [-0.72, 0, 0]); p.ink('#c3cdd8', Stuff.Light); two([1, 0, 0], [-0.72, 0, 0], [-0.8, 0.10, 0.62]); p.ink('#8f9dad', Stuff.Light); two([0.9, -0.01, 0], [-0.72, -0.26, 0], [-0.72, 0, 0]);
  for (const [part, c, x, y, z] of [[2, '#ff4a30', -0.74, 0.13, 0.62], [3, '#ffffff', -0.74, 0.13, -0.62], [3, '#ffffff', 0.98, 0.0, 0]] as const) { p.ink(c, Stuff.Light).piece(part); for (const [u, v] of [[0.15, 0], [0, 0.15]]) p.face([x - u, y - 0.15, z - v], [x + u, y - 0.15, z + v], [x + u, y + 0.15, z + v], [x - u, y + 0.15, z - v]); }
  return p;
}
export const PLANE = `void act(inout vec3 p, inout vec3 n, inout One i) { int part = int(a_part + 0.5); vec4 o = i.own; i.own = vec4(0.0); if (part >= 2) { float on = part == 2 ? o.x : o.y; i.glow = max(on, 1e-4); if (on < 0.05) p = vec3(0.0); } else i.glow = o.z; }`;
const FLOCK = ((): { a: number; r: number; y: number; k: number; w: number; from: number; beat: number }[] => { const r = rng(40); return Array.from({ length: PLANES }, (_, i) => ({ a: (i / PLANES) * Math.PI * 2 + (r() - 0.5) * 0.22, r: 0.80 + 0.36 * r(), y: (r() - 0.5) * 2.6, k: 0.8 + r() * 0.45, w: 0.95 + r() * 0.1, from: r() * 0.55, beat: r() })); })();
/** They come in from beyond the houses and go round over the square: they may not land. */
export function planesNow(f: Frame): Inst[] {
  const h = f.held - COST.planes + EARLY, s = f.done >= 0 ? 0 : f.stop; if (h <= 0 || s <= 0) return [];
  const wide = clamp((f.width / f.height - 0.5) / 1.1, 0, 1), [X, Y, Z]: Vec3 = [lerp(0.3, 3.5, wide), lerp(10.4, 9.2, wide) - 1.9 * smooth(0.06, 0.24, wide) * (1 - smooth(0.5, 0.9, wide)), lerp(62, 60, wide)], rx = lerp(5.2, 11.5, wide), rz = lerp(9, 14, wide), fade = 1 - 0.72 * smooth(COST.floors - COST.planes, COST.floors - COST.planes + 0.8, h) - 0.10 * smooth(COST.her - COST.planes, COST.her - COST.planes + 0.8, h), size = lerp(0.42, 0.52, wide);
  return FLOCK.map((q): Inst => {
    const k = out((h - q.from) / 1.25) * smooth(0, 0.9, s), away = 1 + (1 - k) * 1.5, a = q.a + 0.30 * q.w * h - (1 - k) * 0.9, x = X + Math.cos(a) * rx * q.r * away, z = Z + Math.sin(a) * rz * q.r * away, y = Y + q.y + (1 - k) * 2.2 + 0.25 * Math.sin(h * 1.1 + q.beat * 9), yaw = Math.atan2(-Math.cos(a) * rz, -Math.sin(a) * rx), t = (h * 0.85 + q.beat) % 1;
    const c = size * q.k; return { pos: [x, y, z], rot: qmul(quat([0, 1, 0], yaw), quat([1, 0, 0], 0.42)), size: [c, c, c], own: [t < 0.32 ? 0.9 * fade : 0, t > 0.5 && t < 0.62 ? 1.0 * fade : 0.0, 0.11 * fade * smooth(0, 0.25, h - q.from), 0], seed: q.beat };
  });
}

/** The airfield behind the houses (an upright picture has no room for it): its tower, and two rows of lights that run towards it. They go out a moment before the planes come. own: which x, how far it has risen; tint.x: how many of its lights still burn. */
const FIELD = { z: 1.2, rows: 10 };
export function airfield(): Paper {
  const p = new Paper(), dark = '#4b5768', pale = '#66758a', of = (c: string, z: number, o: [number, number][]): void => { p.ink(c).piece(1); leaf(p, z, o); }, X = 5.4, Y = 16; of('#2c354a', 0, [[-17, 0], [19, 0], [19, 13.6], [14, 15.6], [7, 17.0], [-1, 17.4], [-9, 15.8], [-17, 12.4]]);
  of(dark, 0.1, [[X - 0.6, Y], [X + 0.6, Y], [X + 0.48, Y + 4.5], [X - 0.48, Y + 4.5]]); of(pale, 0.16, [[X - 1.5, Y + 4.4], [X + 1.5, Y + 4.4], [X + 1.7, Y + 4.9], [X - 1.7, Y + 4.9]]); of(dark, 0.12, [[X - 1.45, Y + 4.8], [X + 1.45, Y + 4.8], [X + 1.9, Y + 7], [X - 1.9, Y + 7]]); of(pale, 0.16, [[X - 2.1, Y + 6.9], [X + 2.1, Y + 6.9], [X + 1.6, Y + 7.5], [X - 1.6, Y + 7.5]]); of(dark, 0.1, [[X - 0.07, Y + 7.5], [X + 0.07, Y + 7.5], [X + 0.07, Y + 9], [X - 0.07, Y + 9]]);
  p.ink('#ffe0a0', Stuff.Light); for (let i = 0; i < 4; i++) { const a = -1.44 + i * 0.75, b = a + 0.63, up = (x: number): number => X + x * 1.24; p.piece(2); leaf(p, 0.18, [[X + a, Y + 5.1], [X + b, Y + 5.1], [up(b), Y + 6.7], [up(a), Y + 6.7]]); }
  p.ink('#ff4a30', Stuff.Light).piece(3); leaf(p, 0.2, ring(X, Y + 9.1, 0.26, 8));
  for (let k = 0; k < FIELD.rows; k++) { const t = 1 - (1 - k / (FIELD.rows - 1)) ** 1.5, y = lerp(13.7, 17.0, t), w = lerp(5.6, 0.55, t), r = lerp(0.26, 0.11, t); for (const s of [-1, 1]) { p.ink(k > FIELD.rows - 3 ? '#ff8a6a' : '#fff2cf', Stuff.Light).piece(10 + k); leaf(p, 0.14, ring(s * w - 1.6 + 1.2 * t, y, r, 7)); } }
  return p;
}
export const AIRFIELD = `void act(inout vec3 p, inout vec3 n, inout One i) { int part = int(a_part + 0.5); float left = i.tint.x, beat = i.tint.y; i.tint = vec3(1.0); p.y *= i.own.y; i.own = vec4(0.0); i.glow = 0.0; if (part < 2) return;
  float on = part == 2 ? clamp(left - ${FIELD.rows}.0, 0.0, 1.0) : part == 3 ? beat * clamp(left - ${FIELD.rows}.0, 0.0, 1.0) : clamp(left - float(part - 10), 0.0, 1.0); i.glow = max((part == 2 ? 0.5 : 0.75) * on, 1e-4); i.tint = mix(vec3(0.20, 0.23, 0.30), vec3(1.0), smoothstep(0.0, 0.15, on)); }`;
export function airfieldNow(f: Frame): Inst {
  const s = f.done >= 0 ? 0 : smooth(0.05, 0.8, f.stop), wide = clamp((f.width / f.height - 0.5) / 1.1, 0, 1), left = lerp(FIELD.rows + 1, (FIELD.rows + 1) * (1 - clamp((f.held - COST.planes + 0.55) / 0.6, 0, 1)), s);
  return { pos: [lerp(20, 28.6, wide), 0, FIELD.z], own: [0, wide > 0.2 ? out((f.since - 0.2) / 1.25) : 0, 0, 0], tint: [left, (awake(f) * 0.7) % 1 < 0.3 ? 1 : 0.1, 0] };
}
