/**
 * "I built you a model.": the child's drawing swells in the light, gets up from its sheet and is a small paper globe. It is the globe that
 * stands on this table in 2076, where the lamp shines on the planet: the same pieces of drawing paper, the same crayon, the same line
 * that does not quite close, the same house; and on top of it the two of you. One mesh: seen from the viewer's eye the flat drawing is the round ball, pressed flat.
 */
import { GLOBE, HOME, Stuff, type Batch, type Inst, type Stage } from '../../contracts';
import { Paper } from '../../kit/paper';
import { add, clamp, cross, lerp, mix3, mul, norm, qmul, qrot, quat, rng, smooth, sub, type Quat, type Vec3 } from '../../math';
import { CROWN, edged } from './people';
import { ROUND } from './places';
import { halfway } from './turn';

type Pt = [number, number];
const X: Vec3 = [1, 0, 0], Y: Vec3 = [0, 1, 0], Z: Vec3 = [0, 0, 1], EYE: Vec3 = norm([0, 0.5, 3.3]), UP: Vec3 = cross(EYE, X), RIM = 0.845, SIZE = 0.2, FIRST = ROUND.r / RIM;
const LEAD = '#4a4640', GREEN = '#7e9470', BLUE = '#6f8ca3', CREAM = ['#f3e8d2', '#e6d5b4', '#f0e3c9', '#dcc8a2', '#eadcc0'];
/** Direction from the middle of the ball: a = angle on the drawing (0 = right, 90 degrees = up), k = how far out towards its rim, 0..1. */
const on = (a: number, k: number): Vec3 => { const s = Math.min(k, 0.999); return add(add(mul(X, Math.cos(a) * s), mul(UP, Math.sin(a) * s)), mul(EYE, Math.sqrt(1 - s * s))); };
/** Land and sea in wax crayon: angle, how far out, half its size, slant. */
const LAND: [number, number, number, number, number, string][] = [[1.95, 0.58, 0.36, 0.2, 0.25, GREEN], [2.95, 0.52, 0.3, 0.19, -0.2, BLUE], [3.75, 0.74, 0.32, 0.24, 0.35, GREEN], [0.75, 0.46, 0.27, 0.18, 0.1, BLUE], [0.1, 0.8, 0.24, 0.24, -0.35, GREEN], [4.6, 0.46, 0.32, 0.18, 0.15, BLUE], [5.4, 0.74, 0.28, 0.22, 0.4, GREEN], [2.45, 0.93, 0.2, 0.16, 0.1, BLUE], [1.35, 0.93, 0.2, 0.12, 0, GREEN]];
/** To and fro, as a child fills a shape. */
const filled = ([a, k, wide, high, slant]: (typeof LAND)[number]): Vec3[] => {
  const c = on(a, k), sx = norm(cross(Y, c)), sy = cross(c, sx), cs = Math.cos(slant), sn = Math.sin(slant), n = Math.round((wide * 2) / 0.05), out: Vec3[] = [];
  for (let i = 0; i <= n; i++) { const x = (((i + 0.5) / (n + 1)) * 2 - 1) * wide, s = i % 2 ? -1 : 1, h = high * Math.sqrt(1 - (x / wide) ** 2) * (1 + 0.16 * Math.sin(x * 12 + a * 7)); for (let j = 0; j <= 3; j++) { const t = j / 3, u = x + 0.045 * t, v = lerp(-s, s, t) * h; out.push(norm(add(add(c, mul(sx, u * cs - v * sn)), mul(sy, u * sn + v * cs)))); } }
  return out;
};
const round = (k: number, o = 0): Vec3 => { const a = 1.12 + k * Math.PI * 2 * 0.955; return on(a, RIM + 0.024 * Math.sin(a * 2 + 0.6) + 0.013 * Math.sin(a * 3 + 2) + 0.045 * Math.max(0, (k - 0.86) / 0.14) + o); };
/** The same crayon as it lies on the sheet, from the middle of the circle, metres. What is round the edge the child does not see yet. */
export const FLAT: { pts: Pt[]; ink: string }[] = LAND.filter((l) => l[1] < 0.9).map((l) => ({ ink: l[5], pts: filled(l).map((q): Pt => [(q[0] * X[0]) * FIRST, (q[1] * UP[1] + q[2] * UP[2]) * FIRST]) }));

/** Where they stand on top of it: the house, you, your kid (turn to the right, leaning back). */
const TOP = (a: number, back: number): Quat => qmul(quat(Z, -a), quat(X, back)), HOUSE = TOP(-0.31, -0.2), YOU = TOP(0.3, -0.3), KID = TOP(0.53, -0.28);
/** 1..91 the pieces of paper, 100.. the crayon and the line, 130 you, 131 your kid. */
function ball(p: Paper): void {
  const r = rng(26), G = 13, H = 7, D = 3, nudge = Array.from({ length: (G + 1) * (H + 1) }, () => 1 + (r() - 0.5) * 0.044), slip = (g: number, h: number): number => { const x = Math.sin((g % G) * 12.9 + h * 78.2) * 43758.5; return x - Math.floor(x); };
  const corner = (g: number, h: number): Vec3 => { const w = ((g + (slip(g, h) - 0.5) * 0.12) / G) * Math.PI * 2, a = (h / H) * Math.PI, s = Math.sin(a); return mul([Math.sin(w) * s, Math.cos(a), Math.cos(w) * s], nudge[(g % G) + h * (G + 1)]); };
  for (let h = 0; h < H; h++) for (let g = 0; g < G; g++) { // one piece of paper: a little flatter than the ball
    const c = [corner(g, h), corner(g, h + 1), corner(g + 1, h + 1), corner(g + 1, h)], lift = 1 + (r() - 0.5) * 0.012, at = (i: number, j: number): Vec3 => { const q = mix3(mix3(c[0], c[1], j / D), mix3(c[3], c[2], j / D), i / D); return mul(q, lerp(1, 1 / Math.hypot(...q), 0.72) * lift); };
    p.ink(CREAM[Math.floor(r() * 5)]).piece(h * G + g + 1); for (let j = 0; j < D; j++) for (let i = 0; i < D; i++) p.face(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j));
  }
  let part = 100; const line = (pts: Vec3[], w: number, ink: string, high: number): void => {
    p.ink(ink, Stuff.Card).piece(part++); let last: [Vec3, Vec3] | null = null;
    pts.forEach((q, i) => { const s = norm(cross(q, sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]))), k = w * 0.5 * (0.82 + 0.22 * Math.sin(i * 0.9 + part) + 0.12 * Math.sin(i * 2.3)), e = (x: number): Vec3 => mul(norm(add(q, mul(s, x * k))), 1 + high), now: [Vec3, Vec3] = [e(-1), e(1)]; if (last) p.face(last[0], now[0], now[1], last[1]); last = now; });
  };
  for (const l of LAND) line(filled(l), 0.05, l[5], 0.026);
  line(Array.from({ length: 97 }, (_, i) => round(i / 96)), 0.05, LEAD, 0.034);
  const person = (rot: Quat, no: number, ink: string, skin: string, h: number, head: number, broad: number, crown: boolean): void => {
    p.put([0, 0, 0], rot, (o) => o.put([0, 0.985, 0], [0, 0, 0], (q) => {
      const y = h - head * 2; q.piece(no).ink(ink).cut([[-broad * 0.85, 0], [-broad * 0.15, 0], [-broad * 0.1, h * 0.2], [broad * 0.1, h * 0.2], [broad * 0.15, 0], [broad * 0.85, 0], [broad, h * 0.3], [broad * 0.92, y * 0.92], [broad * 0.4, y], [-broad * 0.4, y], [-broad * 0.92, y * 0.92], [-broad, h * 0.3]], 0.03);
      q.ink(skin).put([0, y + head * 0.82, 0.02], [0, 0, 0], (k) => { k.cut(Array.from({ length: 14 }, (_, i): Pt => [Math.cos((i / 14) * 6.2832) * head, Math.sin((i / 14) * 6.2832) * head]), 0.03); if (crown) k.ink(CROWN.colour).put([0, 0, 0.025], [0, 0, 0], (c) => c.cut(CROWN.shape(head * 1.1), 0.02)); });
    }, 0.5));
  };
  person(YOU, 130, '#d69a3a', '#e2ad55', 0.8, 0.13, 0.165, false); person(KID, 131, '#828d7c', '#98a290', 0.54, 0.13, 0.12, true);
}
const V = (v: Vec3): string => `vec3(${v.map((x) => x.toFixed(4)).join(', ')})`;
/** i_own.x = seconds since it began to swell. Every piece of paper springs out on its own, those in front first. */
const ACT = `void act(inout vec3 p, inout vec3 n, inout One i) {
  const vec3 E = ${V(EYE)}; float e = i.own.x; vec3 q = normalize(a_pos);
  if (a_part > 129.5) { float w = clamp((e - 0.62 - (a_part - 130.0) * 0.14) / 0.26, 0.0, 1.0); vec3 f = a_part > 130.5 ? ${V(qrot(KID, Y))} : ${V(qrot(YOU, Y))}; p = w <= 0.0 ? vec3(0.0) : (f + (a_pos - f) * (1.0 - pow(1.0 - w, 3.0) * cos(w * 4.4))) * i.size.x; return; }
  bool paper = a_part < 99.5; float side = dot(q, E), x = clamp((e - (0.5 - 0.5 * side) * 0.26 - (paper ? fract(a_part * 0.37) * 0.12 : 0.06)) / 0.38, 0.0, 1.0), k = 1.0 - pow(1.0 - x, 3.0) * cos(x * 4.4);
  p = a_pos + E * dot(a_pos, E) * (mix(0.02, 1.0, k) - 1.0); if (!paper) p += E * 0.03 * (1.0 - k) * sign(side); p *= i.size.x; n = normalize(mix(E * (side < 0.0 ? -1.0 : 1.0), n, clamp(k, 0.0, 1.0)));
}`;

/** Seconds after the lamp was pulled on: the drawing begins to move, and the globe is all there. */
export const SWELLS = 14.25, STANDS = SWELLS + 1.25;
/** 0..1: how much of a globe it is. */
export const grown = (t: number): number => smooth(SWELLS + 0.2, STANDS, t);
export interface Standing { at: Vec3; rot: Quat; k: number }

export class Globe {
  readonly batch: Batch;
  constructor(stage: Stage, options: Partial<Batch>) { const p = new Paper(); ball(p); this.batch = stage.batch('kitchen2026.globe', p.mesh(stage.gl), [], { room: 2, act: ACT, rise: 'none', crooked: 0.0012, boil: 1.2, ...options }); this.batch.count = 0; }
  /** e = seconds since it began to swell, sheet = where the drawing lies (its lower middle). Gives back where the house stands, k = its width in metres. */
  show(e: number, sheet: { at: Vec3; rot: Quat }, dim = 1, aside = 0, behind = 0): Standing {
    const x = clamp(e / 0.6, 0, 1), k = x * x * (3 - 2 * x), turns = quat(Y, -0.2 * Math.max(0, e - 1.4)), size = lerp(FIRST, SIZE, k), land = clamp((e - 0.6) / 0.4, 0, 1);
    const from = add(sheet.at, qrot(sheet.rot, [ROUND.at[0], ROUND.at[1], 0.008])), rot = halfway(qmul(sheet.rot, quat(X, Math.asin(EYE[1]))), turns, k), at = add(mix3(from, add(GLOBE, [aside, 0, 0]), k), [0, 0.07 * Math.sin(Math.PI * k) + 0.012 * Math.sin(land * 9) * (1 - land), 0]);
    const it: Inst = { pos: add(HOME, at), rot, size: [size, size, size], seed: 0.4, tint: [dim, dim, dim], own: [e - 0.3, 0, 0, 0] }, all = behind > 0 ? [it, { ...it, pos: add(it.pos, [-0.002, 0.003, -0.03]), size: mul(it.size!, 1.032), ...edged(behind) }] : [it]; this.batch.set(all); this.batch.count = all.length;
    return { at: add(at, qrot(rot, mul(norm(mix3(UP, qrot(HOUSE, Y), smooth(0.4, 1, k))), size * lerp(RIM, 0.985, k)))), rot: halfway(quat(X, 0.12), qmul(turns, qmul(HOUSE, quat(Y, 0.16))), k), k: lerp(0.062, 0.5 * SIZE, k) };
  }
}
