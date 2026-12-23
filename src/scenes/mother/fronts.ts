/**
 * The houses of 2048 as sheets of white paper: boards, mouldings, lace along the gables, flowers under her window; and behind each window a room as a box of
 * painted lamplight. House metres: x to the right, y up from the floor of the room, z out of the window towards us; the wall is at z = 0. Hers has the window of 2031, turned round,
 * for now we stand outside. The other one is a narrow house with one window: you live in one like that, and your child in another.
 */
import { Stuff } from '../../contracts';
import type { Paper } from '../../kit/paper';
import { clamp, len, lerp, mix3, rng, smooth, sub, type Vec3 } from '../../math';
import { SASH } from './across';
import { BULB, HERS } from './indoors';
import { arch, frame, MID, wall, WIN } from './room';
import { steps, type P2 } from './sheet';

const WHITE = '#F3F3F1', DEEP = 0.15;

/** Lamplight, from the darkest corner to right under the lamp. */
const RAMP: Vec3[] = [[0.26, 0.15, 0.09], [0.62, 0.38, 0.19], [0.92, 0.65, 0.35], [1, 0.84, 0.55], [1, 0.95, 0.79]];
const shaded = (v: number, ramp: Vec3[]): Vec3 => { const x = clamp(v, 0, 0.999) * (ramp.length - 1), i = Math.floor(x); return mix3(ramp[i], ramp[i + 1], x - i); };
/** A flat piece in cells, each painted with the light that falls on it. */
function lit(p: Paper, a: Vec3, b: Vec3, c: Vec3, d: Vec3, n: [number, number], light: (q: Vec3) => number, tone: Vec3 = [1, 1, 1], ramp = RAMP): void {
  const on = (s: number, t: number): Vec3 => mix3(mix3(a, b, s), mix3(d, c, s), t), wide = len(sub(b, a)), high = len(sub(d, a));
  for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
    const s = i / n[0], t = j / n[1], e = 1 / n[0], f = 1 / n[1], w = shaded(light(on(s + e / 2, t + f / 2)), ramp); p.ink([w[0] * tone[0], w[1] * tone[1], w[2] * tone[2]], Stuff.Light);
    const v = ([[s, t], [s + e, t], [s + e, t + f], [s, t + f]] as P2[]).map(([g, h]) => p['vert'](on(g, h), [0, 0, 1], 0, g * wide, h * high, 0, 0)); p['idx'].push(v[0], v[1], v[2], v[0], v[2], v[3]);
  }
}
/** A room as a box of light, seen through its window. Gives back how bright a place in it is. */
function lamplit(p: Paper, x0: number, x1: number, high: number, deep: number, lamp: Vec3, far: number): (q: Vec3) => number {
  const l = (k: number) => (q: Vec3): number => { const d = sub(q, lamp); return k * Math.min(1, 1.2 / (1 + (d[0] ** 2 + d[1] ** 2 * 1.1 + d[2] ** 2 * 0.6) / (far * far))) * (q[1] > lamp[1] + 0.1 ? 0.74 : 1); }, z = -DEEP - 0.01;
  p.piece(); lit(p, [x0, 0, -deep], [x1, 0, -deep], [x1, high, -deep], [x0, high, -deep], [40, 40], l(1)); lit(p, [x0, 0, z], [x0, 0, -deep], [x0, high, -deep], [x0, high, z], [16, 26], l(0.86)); lit(p, [x1, 0, -deep], [x1, 0, z], [x1, high, z], [x1, high, -deep], [16, 26], l(0.8));
  lit(p, [x0, 0, z], [x1, 0, z], [x1, 0, -deep], [x0, 0, -deep], [20, 14], l(0.7), [0.8, 0.68, 0.58]); lit(p, [x0, high, -deep], [x1, high, -deep], [x1, high, z], [x0, high, z], [20, 14], l(0.55)); return l(1);
}

/** Boards, one lapping over the next, from y0 up; side = where a row begins and ends, hole = what the window leaves free in it. */
function boards(p: Paper, r: () => number, y0: number, y1: number, side: (y: number) => P2, hole: (y: number) => P2 | null): void {
  const d = 0.212;
  for (let y = y0; y < y1; y += d) {
    const [a, b] = side(y + d), h = hole(y), parts: P2[] = h ? [[a, h[0]], [h[1], b]] : [[a, b]];
    for (const [u, v] of parts) if (v - u > 0.03) { const t = 0.965 + 0.035 * r(); p.ink([0.953 * t, 0.953 * t, 0.945 * t]).put([(u + v) / 2, y, 0.021], [0.062, 0, 0], (q) => q.box(v - u, d + 0.022, 0.012)); }
  }
}
/** The lace along a gable, a board with a scalloped edge, and the roof above it. From left to right, or the lace hangs upwards. */
function verge(p: Paper, from: P2, to: P2, deep: number): void {
  const x = to[0] - from[0], y = to[1] - from[1], l = Math.hypot(x, y), n = Math.round(l / 0.19), s = l / n, scallop: P2[] = [[0, 0], ...steps(0, 1, 8).map((u): P2 => [u * s, -0.03 - 0.062 * Math.sin(Math.PI * u) ** 0.8]), [s, 0]];
  p.ink(WHITE).put([from[0], from[1], 0.08], [0, 0, Math.atan2(y, x)], (q) => {
    q.box(l, 0.265, 0.018, '', [l / 2, -0.235, -0.026]).box(l, 0.09, 0.018, '', [l / 2, -0.06, 0]); for (let i = 0; i < n; i++) q.put([i * s, -0.055, 0], [0, 0, 0], (k) => k.cut(scallop, 0.018)); // the plain board under the lace hides where the rows end
    q.box(l + 0.1, 0.055, deep, '', [l / 2, 0.03, 0.1 - deep / 2]).box(l + 0.12, 0.028, 0.05, '', [l / 2, 0.085, 0.085]);
  });
}
/** What grows under a window: a box, and leaves and blossoms cut from the same white paper. low = how high they may stand at x. */
function flowers(p: Paper, r: () => number, x0: number, x1: number, y: number, z: number, low: (x: number) => number): void {
  p.ink(WHITE).box(x1 - x0, 0.15, 0.17, '', [(x0 + x1) / 2, y, z]).box(x1 - x0 + 0.05, 0.028, 0.2, '', [(x0 + x1) / 2, y + 0.135, z]); for (const s of [0.16, 0.84]) p.box(0.05, 0.13, 0.12, '', [lerp(x0, x1, s), y - 0.13, z - 0.02]);
  const leaf: P2[] = [[0, 0], [0.022, 0.03], [0.026, 0.062], [0.012, 0.095], [0, 0.112], [-0.012, 0.095], [-0.026, 0.062], [-0.022, 0.03]], petal: P2[] = Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * 6.283, k = 0.03 * (0.68 + 0.32 * Math.abs(Math.cos(a * 2.5))); return [Math.cos(a) * k, Math.sin(a) * k]; });
  for (let i = 0; i < 46; i++) {
    const x = lerp(x0 + 0.05, x1 - 0.05, (i + r()) / 46), k = (0.75 + r() * 0.6) * low(x), t = 0.88 + 0.1 * r(); p.ink([0.93 * t, 0.94 * t, 0.92 * t]).put([x, y + 0.13, z + (r() - 0.35) * 0.13], [0.5 * (r() - 0.2), (r() - 0.5) * 1.6, (r() - 0.5) * 1.1], (q) => q.cut(leaf, 0.0035), k);
    if (i % 3 === 0) p.ink(WHITE).put([x + 0.02, y + 0.16 + 0.1 * k * r(), z + 0.09], [(r() - 0.5) * 0.7, (r() - 0.5) * 0.9, r() * 3], (q) => q.cut(petal, 0.004), 0.9 + r() * 0.4);
  }
}

const PLATES: P2[] = [[-0.7, -1.0], [-0.3, -1.24], [0.62, -1.24], [1.0, -1.0]], HALL = 1.5, WOOD = '#8A6A48';
const L = Stuff.Light;
/** Both houses in one mesh: pieces below 512 are hers. */
export function fronts(p: Paper): void { p.piece(1); hers(p, rng(9)); p.piece(512); yours(p, rng(10)); }

function hers(p: Paper, r: () => number): void {
  // the gable climbs out of the picture; in the wall's own metres everything is turned round
  const mid = -MID, w0 = -WIN.x1, w1 = -WIN.x0, eave: P2 = [-1.42, 2.66], ridge: P2 = [2.4, 4.72], slope = (ridge[0] - eave[0]) / (ridge[1] - eave[1]), top = eave[1] + (mid - eave[0]) / slope;
  p.ink(WHITE).put([0, 0, 0], [0, Math.PI, 0], (q) => { wall(q, (s): P2[] => (s ? [[MID, -30], [-eave[0], -30], [-eave[0], eave[1]], [MID, top]] : [[MID, -30], [-9, -30], [-9, 0], [-ridge[0], ridge[1]], [MID, top]]), 4); q.piece(8); frame(q); });
  p.ink(WHITE).box(0.05, 32, 3, '', [eave[0] + 0.02, eave[1] - 32, -1.5 - DEEP]).box(0.11, 33, 0.05, '', [eave[0] + 0.05, eave[1] - 33.05, 0.035]);
  boards(p, r, -7.2, 4.6, (y) => [y < eave[1] ? eave[0] : eave[0] + (y - eave[1]) * slope, Math.min(9, ridge[0] + (ridge[1] - y - 0.1) / 0.715)], (y) => (y + 0.2 > WIN.y0 - 0.1 && y < WIN.top + 0.12 ? [w0 - 0.09, w1 + 0.09] : null));
  boards(p, rng(21), -7.2 - 80 * 0.212, -7.3, () => [eave[0], 5.2], () => null); // seen while the camera leaves, on an upright phone most of all
  verge(p, [eave[0] - 0.24, eave[1] - 0.13], ridge, 3.2); verge(p, ridge, [5.62, ridge[1] - 0.715 * 3.22], 3.2); // the other half of the gable: only seen from afar
  p.piece(300); door(p, 1.05, -3.6); p.piece(301); for (const x of [-0.42, 2.5, 4.0]) pane(p, x, -2.6, 0.84, 1.05); p.piece(20); pane(p, 3.15, 0.92, 0.95, 1.15);
  // a moulding round the window, a second one that stands out over the arch, a deeper sill
  const hood = (o: number): P2[] => steps(WIN.x0 - 0.1, WIN.x1 + 0.1, 30).map((x): P2 => [-x, arch(clamp(x, WIN.x0, WIN.x1)) + o - (x < WIN.x0 || x > WIN.x1 ? 0.012 : 0)]);
  p.ink(WHITE).put([0, 0, 0.045], [0, 0, 0], (q) => { q.cut([...hood(0.005), ...hood(0.115).reverse()], 0.05).put([0, 0.1, 0.02], [0, 0, 0], (k) => k.cut([...hood(0.01), ...hood(0.05).reverse()], 0.11)); });
  for (const x of [w0 - 0.05, w1 + 0.05]) p.box(0.1, WIN.y1 - WIN.y0 + 0.03, 0.05, '', [x, WIN.y0, 0.045]); p.box(w1 - w0 + 0.3, 0.038, 0.2, '', [mid, WIN.y0 - 0.04, 0.09]);
  flowers(p, r, w0 - 0.02, w1 + 0.02, WIN.y0 - 0.25, 0.27, (x) => 0.72 + 0.5 * smooth(0.34, 0.8, Math.abs(x - mid)));
  // her room: the table with four plates, a dresser, a drawing in a frame
  const l = lamplit(p, -1.34, 1.36, 2.6, 2.75, [HERS[0] + 0.1, HERS[1] - 0.12, -1.7], 1.25), t = 0.92;
  p.piece(); lit(p, [-1.05, t, -0.72], [1.3, t, -0.72], [1.3, t, -1.6], [-1.05, t, -1.6], [28, 12], (q) => l(q) * 1.05, [0.93, 0.8, 0.66]); lit(p, [-1.05, t - 0.42, -0.72], [1.3, t - 0.42, -0.72], [1.3, t, -0.72], [-1.05, t, -0.72], [10, 3], () => 0.26, [0.9, 0.8, 0.7]);
  for (const [x, z] of PLATES) p.piece().put([x, t + 0.004, z], [0, 0, 0], (q) => { q.ink([0.6, 0.4, 0.24], L).turn([[0.135, 0], [0.138, 0.001], [0, 0.0015]], 30).ink([1, 0.97, 0.88], L).turn([[0.09, 0.004], [0.126, 0.019], [0.129, 0.0195], [0.129, 0.017]], 30).ink([0.95, 0.83, 0.63], L).turn([[0, 0.0045], [0.09, 0.0045]], 30); });
  // the drawing of 2026, a round blue world and a house on top of it: she has kept it
  p.piece(400).put([0.64, 1.28, -2.72], [0, 0, -0.05], (q) => {
    const on = (z: number, f: (k: Paper) => void): void => { q.put([0, 0.2, z], [0, 0, 0], f); }, ball = (x: number, y: number, r: number, ry = r): P2[] => Array.from({ length: 36 }, (_, i): P2 => { const a = (i / 36) * 6.2832; return [x + Math.cos(a) * r, y + Math.sin(a) * ry]; }), LEAD: Vec3 = [0.32, 0.22, 0.17];
    q.ink([1, 0.95, 0.83], L).box(0.6, 0.53, 0.004); q.ink([0.99, 0.74, 0.22], L); on(0.006, (k) => k.cut(ball(-0.2, 0.225, 0.05), 0.002)); q.ink(LEAD, L); on(0.008, (k) => k.cut(ball(0, 0, 0.158, 0.152), 0.002)); q.ink([0.47, 0.67, 0.8], L); on(0.012, (k) => k.cut(ball(0, 0, 0.146, 0.14), 0.002));
    q.ink([0.5, 0.63, 0.36], L); on(0.016, (k) => k.cut([[-0.115, 0.03], [-0.07, 0.085], [0.0, 0.095], [0.01, 0.05], [-0.04, 0.02], [-0.05, -0.04], [-0.1, -0.03]], 0.002).cut([[0.03, -0.02], [0.09, 0.02], [0.115, -0.03], [0.07, -0.095], [0.02, -0.08]], 0.002));
    q.ink(LEAD, L); on(0.02, (k) => k.cut([[-0.066, 0.136], [0.066, 0.136], [0.066, 0.226], [0.1, 0.222], [0, 0.318], [-0.1, 0.222], [-0.066, 0.226]], 0.002)); q.ink([1, 0.9, 0.7], L); on(0.024, (k) => k.cut([[-0.055, 0.146], [0.055, 0.146], [0.055, 0.225], [-0.055, 0.225]], 0.002)); q.ink([0.86, 0.32, 0.18], L); on(0.026, (k) => k.cut([[-0.078, 0.23], [0.078, 0.23], [0, 0.302]], 0.002)); q.ink(LEAD, L); on(0.028, (k) => k.cut([[-0.014, 0.146], [0.018, 0.146], [0.018, 0.194], [-0.014, 0.194]], 0.002));
  });
}

/** Only seen while the camera leaves, but then it makes a house of it: what stands at the foot of the wall. y = metres above the ground; low = where the ground is in the end. */
function door(p: Paper, x: number, low: number): void {
  p.ink('#8E97AB', Stuff.Card).box(0.74, 1.7, 0.04, '', [x, low + 0.12, 0.06]); p.ink('#C9CFDB', Stuff.Card); for (const y of [0.3, 1.06]) p.box(0.44, 0.56, 0.03, '', [x, low + y, 0.075]);
  p.ink(WHITE); for (const s of [-1, 1]) p.box(0.11, 1.84, 0.07, '', [x + s * 0.42, low + 0.05, 0.07]); p.box(1.14, 0.13, 0.12, '', [x, low + 1.87, 0.09]).box(1.2, 0.13, 0.42, '', [x, low, 0.2]);
}
/** A window where nobody sits: one small lamp is on somewhere behind it. */
function pane(p: Paper, x: number, y: number, w: number, h: number): void {
  p.ink([0.58, 0.41, 0.24], L).box(w, h, 0.02, '', [x, y, 0.045]); p.ink(WHITE); for (const s of [-1, 1]) p.box(0.1, h + 0.16, 0.07, '', [x + (s * (w + 0.09)) / 2, y - 0.08, 0.07]); for (const s of [0, 1]) p.box(w + 0.3, 0.1, s ? 0.1 : 0.18, '', [x, y + s * (h + 0.02) - (s ? 0 : 0.09), 0.08]);
  p.box(0.045, h, 0.03, '', [x, y, 0.065]).box(w, 0.045, 0.03, '', [x, y + h * 0.58, 0.065]);
}

function yours(p: Paper, r: () => number): void {
  // a plain square window high up in a narrow house
  const ridge = 3.62, eave = 2.72, X = SASH.x, y0 = SASH.y0, y1 = SASH.y1, half: P2[] = [[0, -30], [HALL, -30], [HALL, eave], [0, ridge], [0, y1], [X, y1], [X, y0], [0, y0]];
  p.ink(WHITE).put([0, 0, -DEEP / 2], [0, 0, 0], (q) => { q.piece(520).cut(half, DEEP); q.piece(520).cut(half.map(([x, y]): P2 => [-x, y]).reverse(), DEEP); });
  for (const s of [-1, 1]) p.ink(WHITE).box(0.05, 32.6, 3.7, '', [s * (HALL - 0.03), -30, -1.85 - DEEP]).box(0.11, 33, 0.05, '', [s * (HALL - 0.045), eave - 33.02, 0.035]);
  boards(p, r, -11.4, 3.5, (y) => { const x = y < eave ? HALL : Math.max(0, HALL * (1 - (y - eave) / (ridge - eave))); return [-x, x]; }, (y) => (y + 0.2 > y0 - 0.1 && y < y1 + 0.1 ? [-X - 0.09, X + 0.09] : null));
  boards(p, rng(22), -11.4 - 60 * 0.212, -11.5, () => [-HALL, HALL], () => null);
  p.ink(WHITE).box(X * 2 + 0.34, 0.12, 0.09, '', [0, y1, 0.05]).box(X * 2 + 0.44, 0.03, 0.15, '', [0, y1 + 0.12, 0.08]).box(X * 2 + 0.36, 0.04, 0.2, '', [0, y0 - 0.04, 0.09]); for (const s of [-1, 1]) p.box(0.1, y1 - y0 + 0.1, 0.05, '', [s * (X + 0.05), y0, 0.045]);
  p.ink(WOOD, Stuff.Card).box(X * 2, 0.05, 0.06, '', [0, y1 - 0.05, -0.08]); for (const s of [-1, 1]) p.box(0.05, y1 - y0, 0.06, '', [s * (X - 0.025), y0, -0.08]);
  p.ink(WHITE).box(0.34, 1.0, 0.34, '', [0.82, 3.05, -1.0]).box(0.44, 0.08, 0.44, '', [0.82, 4.05, -1.0]); verge(p, [-HALL - 0.22, eave - 0.135], [0, ridge], 4); verge(p, [0, ridge], [HALL + 0.22, eave - 0.135], 4);
  p.piece(900); door(p, 0.62, -2.9); p.piece(901); pane(p, -0.62, -2.05, 0.72, 0.95);
  p.piece(600); lamplit(p, -1.42, 1.42, 2.66, 0.8, [BULB[0] - 0.1, BULB[1] - 0.05, -0.45], 0.95); // shallow: the next house stands right behind it
}
/**
 * i_own: x = whose (0 hers, 1 the narrow one) + how far below the floor of the room the ground is, sixty-fourths of a metre; y = how white the wall still is from the sheet that covered the picture; z = how bright the
 * room is; w = hers: 1 = an upright screen, there the drawing hangs lower; the narrow one: how cold its light has become, 0 lamplight, 1 blue.
 */
export const FRONTS = `void act(inout vec3 p, inout vec3 n, inout One i) {
  float whose = floor(i.own.x + 1e-4); if ((a_part < 511.5 ? 0.0 : 1.0) != whose) { p = vec3(0.0); return; } float ground = 64.0 * (i.own.x - whose); if (a_part > 899.5) p.y += (2.9 - ground) * i.size.y; else if (a_part > 299.5 && a_part < 399.5) p.y += (3.6 - ground) * i.size.y; p.y = p.y < -29.5 * i.size.y ? -ground * i.size.y : max(p.y, -ground * i.size.y); if (whose < 0.5) p.x = min(p.x, 5.2 * i.size.x);
  bool light = (a_ink >> 24) == 5u; i.glow = light ? 0.17 * max(1.0, i.own.z) : i.own.y * (0.86 + 0.14 * a_nor.z + 0.5 * min(a_nor.y, 0.0)); if (!light) return;
  if (whose < 0.5) { if (a_part > 399.5) p.xy += vec2(-0.16, -0.36) * i.own.w * i.size.xy; i.tint *= mix(vec3(0.30, 0.24, 0.26), vec3(1.10, 1.05, 1.0), min(i.own.z * 1.35, 1.1)); }
  else { float far = distance(a_pos, vec3(${BULB.map((x) => x.toFixed(2)).join(', ')})); i.tint *= mix(mix(vec3(0.30, 0.24, 0.26), vec3(1.10, 1.05, 1.0), clamp(i.own.z * 1.35 - 0.10 * far, 0.0, 1.1)), vec3(0.22, 0.49, 0.98) * min(i.own.z, 1.0), i.own.w); }
}`;
