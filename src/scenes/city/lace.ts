/** The cities of 2060 as one sees them from far away: rings of white houses round a middle, like crochet. Every ring is one kind of stitch. A hem of small houses runs along the coasts. */
import { R, Stuff, type Batch, type Inst, type Stage } from '../../contracts';
import { cross, mad, mul, norm, rng, sub, type Vec3 } from '../../math';
import { type Work } from './later';
import { type Street, gates } from './cords';
import { about, azimuth, CAPITAL, CITIES, far, fbm, FRONT, frameOf, ground, POLE, type City } from './map';
import { Net } from './net';
import { contour, relief } from './relief';
import { ROLL } from './roll';
import { tower, TOWER } from './towers';

/** Outlines of a house in its plot: how square it is on the inner side and on the outer side (2 = round), and how much wider it gets outwards. */
export const enum Stitch { Bead = 1, Block = 2, Petal = 3, Arch = 4, Fan = 5, Drop = 6 }
const OUTLINE = 'const vec3 OUTLINE[6] = vec3[6](vec3(2.0, 2.0, 0.0), vec3(6.0, 6.0, 0.0), vec3(2.6, 1.45, 0.0), vec3(9.0, 2.0, 0.0), vec3(3.0, 3.0, 0.22), vec3(1.35, 2.4, 0.25));';
const ROWS = 4;

/** What a house is cut from. rows: of windows, for those one passes; plain: for weak machines, without the band of light; hut: no court, a hipped roof. */
interface Cut { rows?: number; plain?: boolean; hut?: boolean }
/** One house round a court (or under a hipped roof): a wall with a band of light, a rounded roof, the court. n corners: [cos, sin, level] of the outline. Four are a square block with flat walls: its corners are doubled, and the normal leans towards the wall (a_nor.z). */
export function house(gl: WebGL2RenderingContext, n: number, { rows = 0, plain = false, hut = false }: Cut = {}): ReturnType<Net['mesh']> {
  type Sides = [number, number][]; const net = new Net(), near = rows > 0, square = n === 4, wide = square ? 1.094 : 1; // as large as the round-cornered one it stands for
  const at = (i: number, level: number, out: number, up: number, part: number, lean = 0): number => { const a = ((i + (n % 8 ? 0.5 : 0)) / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return net.at([c * wide, s * wide, level], [out, up, lean], [c * (6 - level), s * (6 - level), 0, 0], part); };
  const ring = (level: number, out: number, up: number, part: number): Sides => { if (square) return [0, 1, 2, 3].map((i) => { const lean = i % 2 ? 1 : -1; return [at(i, level, out, up, part, lean), at(i + 1, level, out, up, part, lean)]; }); const l = Array.from({ length: n }, (_, i) => at(i, level, out, up, part)); return l.map((v, i) => [v, l[(i + 1) % n]]); };
  const band = (a: Sides, b: Sides): void => { for (let i = 0; i < n; i++) net.quad(a[i][0], a[i][1], b[i][1], b[i][0]); };
  net.paint('#fafaf8'); band(ring(plain ? 0 : 1, 1, 0, 0), ring(2, 1, 0, 0)); { const eaves = ring(2, 0.55, 0.84, 1), top = ring(3, -0.55, 0.84, 1); if (hut) for (let i = 0; i < n; i++) net.tri(eaves[i][0], eaves[i][1], top[i][1]); else band(eaves, top); }
  net.paint('#ffd58a', Stuff.Light); if (!plain) band(ring(0, 1, 0, 3), ring(1, 1, 0, 3)); if (hut) { /* there is nothing in the middle */ } else if (near) { const g = plain ? [3, 3.45, 4] : [3, 3.14, 3.4, 4]; for (let k = 0; k + 1 < g.length; k++) { if (k === (plain ? 0 : 1)) net.paint('#ffd58a', Stuff.Light); else net.paint('#fafaf8'); band(ring(g[k], -1, 0, 2), ring(g[k + 1], -1, 0, 2)); } } // a lit gallery runs round the court, under the roof
  else { net.paint('#ffdfa6', Stuff.Light); band(ring(3, -1, 0, 2), ring(4, -1, 0, 2)); } net.paint('#ffdfa6', Stuff.Light); if (!hut) { const floor = ring(4, 0, 1, 4), mid = net.at([1, 0, 5], [0, 1, 0], [0, 0, 0, 0], 4); for (const [a, b] of floor) net.tri(a, b, mid); }
  if (near) for (let i = 0; i < n; i++) for (let k = 0; k < rows; k++) { // windows lie on the straight wall between two corners: part 5 + row, uv.z = -(place along it), uv.w = place up it
    const a = (i / n) * Math.PI * 2, c: [number, number, number] = [Math.cos(a), Math.sin(a), 6 + (2 * Math.PI) / n], v = (u: number, h: number): number => net.at(c, [1, 0, 0], [i * 2 + u, k * 3 + h, -u, h], 5 + k); net.quad(v(0.33, 0), v(0.67, 0), v(0.67, 1), v(0.33, 1));
  }
  return net.mesh(gl);
}

export const HOUSE = (near: boolean): string => `${ROLL} ${OUTLINE}
vec2 outline(vec2 c, vec3 o) { vec2 m = abs(c) + 1e-4; float e = c.y > 0.0 ? o.y : o.x; return c * length(c) * pow(pow(m.x, e) + pow(m.y, e), -1.0 / e); }
void act(inout vec3 p, inout vec3 n, inout One i) { // own: inner radius, depth, azimuth of the middle, angle; size: outline, height, thickness of the house
  float g = grown(i, 1.0); roll(i); vec3 o = OUTLINE[int(i.size.x) - 1], er, ew, up; if (uLamp > 0.0) g *= 1.0 - gone(i.pos + spin(i.rot, plan(i.own.x + i.own.y * 0.5, i.own.z, 0.0, er, ew, up))); if (g <= 0.0) { p = vec3(0.0); return; } press(i.pos + spin(i.rot, plan(i.own.x + i.own.y * 0.5, i.own.z, 0.0, er, ew, up)));
  float away = smoothstep(900.0, 5000.0, length(uEye)), gilt = smoothstep(2400.0, 4300.0, length(uEye)), far = smoothstep(1450.0, 2350.0, length(uEye)), low = 1.0; if (away > 0.0) { vec3 at = i.pos + spin(i.rot, plan(i.own.x + i.own.y * 0.5, i.own.z, 0.0, er, ew, up)); low = mix(1.0, mix(0.3, 1.0, smoothstep(0.03, 0.34, dot(normalize(uEye - at), spin(i.rot, up)))), away); } // at the rim of the world the roofs lie down: a clean circle, nothing that sparkles
  vec2 c = a_pos.xy, q = outline(c, o), out2 = sign(c) * pow(abs(q) + 1e-4, vec2((c.y > 0.0 ? o.y : o.x) - 1.0)) * (1.0 - 0.7 * max(vec2(-a_nor.z, a_nor.z), 0.0)); q.x *= 1.0 + o.z * q.y;
  float lv = a_pos.z, H = i.size.y * g * low, hd = i.own.y * 0.5 * mix(0.75, 1.0, g), r = i.own.x + i.own.y * 0.5, hw = r * i.own.w * 0.5 * mix(0.75, 1.0, g);
  ${near ? `if (lv > 5.5) { // a window
    float s = lv - 6.0; vec2 c2 = vec2(c.x * cos(s) - c.y * sin(s), c.x * sin(s) + c.y * cos(s)), q2 = outline(c2, o); q2.x *= 1.0 + o.z * q2.y;
    vec3 A = plan(r + q.y * hd, i.own.z + q.x * hw / r, 0.0, er, ew, up), B = plan(r + q2.y * hd, i.own.z + q2.x * hw / r, 0.0, er, ew, up), d = B - A; float l = length(d), row = a_part - 5.0, on = fract(sin(dot(vec3(i.seed * 91.0, row, floor(a_uv.x * 0.5)), vec3(12.99, 78.23, 37.72))) * 43758.5);
    float w = min(l * 0.34, 2.3) * (1.0 - far), rows = clamp(floor((i.size.y - 4.0) / 3.4), 1.0, ${ROWS}.0), tall = (i.size.y - 4.6) / rows; n = normalize(cross(d, up)); if (dot(n, A - plan(r, i.own.z, 0.0, er, ew, up)) < 0.0) n = -n;
    p = row < rows && l > 2.2 ? mix(A, B, 0.5) + d / l * (-a_uv.z - 0.5) * 2.94 * w + up * (4.9 + tall * row + a_uv.w * min(tall * 0.62, 2.5) * (1.0 - far)) * g + n * 0.12 : vec3(0.0);
    i.glow *= on < 0.12 ? 0.02 : 0.45 + on * 1.1; dark(i); return;
  }` : ''}
  float melt = smoothstep(7200.0, 10800.0, length(uEye)); hw *= 1.0 + 0.14 * melt; hd *= 1.0 + 0.16 * melt; // from so far away walls and streets are finer than a pixel and would only sparkle: the lights of a city run together
  vec2 court = max(vec2(0.0), 1.0 - i.size.z * mix(1.0, 0.42, melt) / vec2(hw, hd)); q *= lv < 2.5 ? vec2(1.0) : lv < 4.5 ? court : vec2(0.0); float roof = H + min(H * 0.45, 9.0) * step(min(court.x, court.y), 0.0);
  float solid = step(min(court.x, court.y), 0.0), h = lv < 0.5 ? -9.0 : lv < 1.5 ? mix(1.7 * g, H * 0.38, smoothstep(1600.0, 5200.0, length(uEye))) : lv < 2.5 ? H : lv < 4.0 ? mix(roof, mix(1.2, roof, solid), lv - 3.0) : mix(1.2, roof, solid);
  p = plan(r + q.y * hd, i.own.z + q.x * hw / r, h, er, ew, up); vec3 side = normalize(ew * out2.x / hw + er * out2.y / hd);
  n = normalize(side * a_nor.x + up * (a_nor.y + 0.55 * away * step(a_part, 1.5))); // from close by a court has white walls and a lamp at its bottom; from far away it is only its light
  if (a_part < 1.5) { i.glow = 0.0; shine(i, 0.45); } else if (solid > 0.5 && a_part != 3.0) i.glow = 1e-4; else if (a_part < 2.5) { ${near ? 'i.glow = (a_ink >> 24) == 5u ? max(i.glow * 1.5 * (1.0 - far), 1e-4) : 0.0; if (i.glow > 0.0) { chilled(i); i.glow = max(i.glow * power, 1e-4); i.tint *= mix(vec3(1.0), vec3(0.98, 1.17, 1.80), far); }' : 'i.glow *= 0.85 * gilt; dark(i); i.tint *= mix(vec3(1.0, 1.14, 1.53), vec3(1.0), gilt);'} } else { i.glow *= a_part < 3.5 ? mix(0.55, 1.0, away) : mix(1.5, 1.25, gilt); dark(i); }
}`;

/** One row of houses round the middle: what they look like from above, how deep, how wide, how high, how thick the house round its court is, how wide the street behind them. */
interface Ring { stitch: Stitch; deep: number; wide: number; high: number; wall: number; street: number }
const ring = (stitch: Stitch, deep: number, wide: number, high: number, wall: number, street = 10): Ring => ({ stitch, deep, wide, high, wall, street }), SOLID = 99;
/** Five kinds of cities, rows from the square outwards, over and over: blocks round courts, as in the capital, long ones, narrow ones; one row of round roofs or arches is what each is known by. */
const PATTERNS: Ring[][] = [
  [ring(Stitch.Block, 34, 38, 24, 7), ring(Stitch.Block, 30, 34, 20, 6.5), ring(Stitch.Arch, 40, 34, 21, 7, 15), ring(Stitch.Block, 30, 40, 17, 6.5)],
  [ring(Stitch.Block, 40, 34, 25, 7.5), ring(Stitch.Block, 28, 30, 18, 6, 15), ring(Stitch.Block, 36, 44, 19, 7), ring(Stitch.Bead, 26, 27, 15, 6)],
  [ring(Stitch.Block, 28, 32, 22, 6), ring(Stitch.Block, 28, 32, 19, 6), ring(Stitch.Block, 28, 32, 17, 6, 16), ring(Stitch.Fan, 42, 34, 19, 7)],
  [ring(Stitch.Block, 44, 40, 25, 8, 15), ring(Stitch.Block, 26, 46, 17, 6.5), ring(Stitch.Block, 38, 30, 20, 7)],
  [ring(Stitch.Block, 30, 28, 23, 6.5), ring(Stitch.Arch, 34, 38, 20, 7, 14), ring(Stitch.Block, 34, 34, 18, 7)],
];
/** The same for small towns. */
const SMALL: Ring[][] = [
  [ring(Stitch.Block, 21, 24, 15, 5, 8), ring(Stitch.Block, 19, 22, 12, 5, 8)], [ring(Stitch.Block, 25, 22, 15, 5.5, 8), ring(Stitch.Block, 17, 26, 11, SOLID, 8)],
  [ring(Stitch.Block, 19, 19, 15, SOLID, 7), ring(Stitch.Block, 24, 27, 13, 5.5, 8)], [ring(Stitch.Arch, 24, 23, 14, 5.5, 8), ring(Stitch.Block, 18, 20, 11, SOLID, 7)], [ring(Stitch.Block, 22, 30, 14, 5.5, 8)],
];

/** The world grows from the house outwards; the camera is always a little behind. */
export const bornAt = (d: Vec3): number => 2049.2 + Math.max(0, far(d, POLE) - 700) / 420;

/** The straight streets of a city: every road that comes in goes on to the square, and where the gap between two is wide there are more. */
function avenues(c: City, first: number): number[] {
  const out: number[] = [], turn = Math.PI * 2, off = (a: number, b: number): number => Math.abs(((a - b) % turn + turn * 1.5) % turn - turn / 2);
  for (const g of gates(c)) if (out.every((o) => off(o, g) > 0.5)) out.push(((g % turn) + turn) % turn); if (!out.length) out.push(first % turn);
  for (const least = small(c) ? 4 : c.r > 200 ? 8 : 6; out.length < least; ) { out.sort((a, b) => a - b); let at = 0, wide = 0; out.forEach((a, i) => { const w = (i + 1 < out.length ? out[i + 1] : out[0] + turn) - a; if (w > wide) { wide = w; at = i; } }); out.push((out[at] + wide / 2) % turn); }
  return out.sort((a, b) => a - b);
}
/**
 * A city as one knows them from the air: a dome on a square, straight streets that end there, rows of blocks between them, and an edge that frays out: gaps, single houses, houses along the roads.
 * Nothing here is a perfect circle, or it looks like a gear.
 */
function weave(c: City, out: Inst[], streets: Street[], domes: Inst[]): void {
  const { pos, rot } = frameOf(c.d), r = rng(Math.floor(c.seed * 1e6)), born = bornAt(c.d), tiny = small(c), all = (tiny ? SMALL : PATTERNS)[c.kind], square = tiny ? 21 : Math.min(40, 20 + c.r * 0.07), half = tiny ? 5 : c.r > 200 ? 9 : 7, tau = Math.PI * 2;
  const put = (stitch: Stitch, r0: number, deep: number, w: number, dw: number, high: number, wall: number): void => { out.push({ pos, rot, size: [stitch, high * (0.8 + r() * 0.4), wall], own: [r0, deep, w, dw], glow: 0.10 + 0.10 * r(), born: born + (r0 / c.r) * 1.3, tint: [1, 1, 1], seed: r() }); };
  const phase = [r() * tau, r() * tau, r() * tau], edge = (w: number): number => c.r * (0.90 + 0.10 * Math.sin(2 * w + phase[0]) + 0.075 * Math.sin(3 * w + phase[1]) + 0.05 * Math.sin(5 * w + phase[2])), ways = avenues(c, phase[0]);
  domes.push({ pos, rot, size: tiny ? [6.5 + r() * 2, 27 + r() * 9, 1] : [9 + c.r * 0.02, 46 + c.r * 0.09, 1], own: [0, 0, tiny && r() < 0.4 ? 0 : 2, 0], glow: 0.12, born: born + 0.2, seed: r() });
  let at = square; for (let k = 0; at < c.r * 1.1; k++) {
    const g = all[k % all.length], mid = at + g.deep / 2, share = at / c.r, high = g.high * (1.18 - 0.42 * share);
    for (const [i, a] of ways.entries()) {
      const from = a + half / mid, to = (i + 1 < ways.length ? ways[i + 1] : ways[0] + tau) - half / mid, n = Math.round(((to - from) * mid) / (g.wide + 5)); if (to - from < 13 / mid) continue; const m = Math.max(1, n), dw = (to - from) / m;
      for (let j = 0; j < m; j++) {
        const w = from + (j + 0.5) * dw, in1 = edge(w) - (at + g.deep); if (in1 < -g.deep * 0.75) continue;
        if (in1 < 0) { if (r() < 0.62) put(Stitch.Block, at + r() * 6, 12 + r() * 5, w + (r() - 0.5) * dw * 0.4, (13 + r() * 5) / mid, 9, SOLID); continue; } // single houses where the city ends
        if (r() < 0.035 && share > 0.2) continue; // a garden
        put(g.stitch, at, g.deep, w, dw - 5 / mid, high, g.wall);
      }
    }
    at += g.deep; if (at < c.r * 0.70) streets.push({ c, r: at + g.street / 2, born: born + share * 1.3, main: g.street > 13 }); at += g.street;
  }
  const doors = gates(c); for (const w of ways) streets.push({ c, r: square - 5, to: doors.some((g) => Math.cos(g - w) > 0.9999) ? c.r + 2 : edge(w) - 4, w, born: born + 0.5, main: true });
  if (!c.water) for (const w of doors) for (let s = edge(w) + 8; s < c.r + (tiny ? 70 : 110); s += 19) for (const side of [-1, 1]) if (r() < 0.72 - (s - c.r) / 190) put(Stitch.Block, s, 12, w + (side * (half + 9)) / s, 13 / s, 9, SOLID); // along the roads
  if (!tiny) for (const [i, w] of ways.entries()) if (r() < 0.8) domes.push({ pos, rot, size: [4.6 + r() * 1.6, 44 + r() * 34 * (c.r / 220), 1], own: [c.r * (0.34 + 0.3 * r()), w + (i % 2 ? 1 : -1) * 0.02 + 14 / (c.r * 0.45), [0, 1, 3, 4][Math.floor(r() * 4)], 0], glow: 0.12, born: born + 0.9, seed: r() });
}

const small = (c: City): boolean => c.r < 140;
/** Villages along the coasts: small houses in one or two rows, their backs to the hills; between them there is nothing. */
function* hem(out: Inst[]): Work {
  const r = rng(808), BACK = 300;
  for (const [level, stitch, deep, wide, high, wall] of [[33, Stitch.Petal, 25, 20, 13, 4.4], [62, Stitch.Block, 15, 16, 12.5, SOLID]] as const) for (const chain of yield* contour(relief().coast, level)) {
    let run = r() * 20, gap = 0; for (let i = 0; i + 1 < chain.length; i++) {
      if (i % 60 === 0) yield;
      const a = chain[i], b = chain[i + 1], l = far(a, b); for (; run < l; run += wide + 6) {
        const d = norm(mad(a, sub(b, a), run / l)); if (gap > 0) { gap--; continue; } if (r() < 0.03) gap = 2; if (far(d, FRONT) > 2300 || far(d, POLE) < CAPITAL + 45 || fbm(d, 5.5, 2) < 0.03 || about(d).some((c) => far(d, c.d) < c.r + 24)) continue;
        let seaward = norm(cross(sub(b, a), d)); if (ground(norm(mad(d, seaward, 24 / R))).coast > level) seaward = mul(seaward, -1);
        const c = norm(mad(d, seaward, -BACK / R)), { pos, rot } = frameOf(c); out.push({ pos, rot, size: [stitch, high * (0.85 + r() * 0.3), wall], own: [BACK - deep / 2, deep, azimuth(c, d), wide / BACK], glow: 0.10 + 0.10 * r(), born: bornAt(d) + 1 + r() * 0.6, tint: [1, 1, 1], seed: r() });
      }
      run -= l;
    }
  }
}

/** So near to the way the camera takes that one sees its windows go by. */
const passed = (c: City): boolean => far(c.d, POLE) < 1500 && Math.abs(c.d[0]) * R < 620 + c.r;
/** No court fits into it. */
const solid = (t: Inst): boolean => { const [r0, deep, , dw] = t.own!; return (t.size as Vec3)[2] >= Math.min(deep, (r0 + deep / 2) * dw) / 2; };
/** What a house far away is cut from: nothing that cannot be seen. A hut has four walls and a roof, a block four walls round a court; whatever is round has eight. */
export const CUTS = (gl: WebGL2RenderingContext, plain = false): ReturnType<Net['mesh']>[] => [house(gl, 4, { plain, hut: true }), house(gl, 4, { plain }), house(gl, plain ? 6 : 8, { plain })];
const NAMES = ['huts', 'blocks', 'round'], byCut = (l: Inst[]): Inst[][] => { const out: Inst[][] = [[], [], []]; for (const t of l) out[(t.size as Vec3)[0] !== Stitch.Block ? 2 : solid(t) ? 0 : 1].push(t); return out; };
/** near: with windows, huts and the others; mid: the same houses and those of the capital (homes) as one sees them from far away; rest: all others. Each by its cut. domes, spires: the same, near and far away. */
export function* createLace(stage: Stage, homes: Inst[]): Work<{ near: Batch[]; mid: Batch[]; rest: Batch[]; domes: Batch; spires: Batch; streets: Street[] }> {
  const rest: Inst[] = [], near: Inst[] = [], domes: Inst[] = [], streets: Street[] = [], early = (a: Inst, b: Inst): number => a.born! - b.born!; for (const c of CITIES) if (yield, far(c.d, FRONT) < 2300 + c.r) weave(c, passed(c) ? near : rest, streets, domes);
  yield* hem(rest); const none = { rise: 'none', crooked: 0 } as const, cuts = CUTS(stage.gl), mid = [...near, ...homes]; for (const l of [rest, near, mid, domes]) { l.sort(early); yield; }
  const some = (name: string, l: Inst[]): Batch[] => byCut(l).map((t, k) => stage.batch(`${name}.${NAMES[k]}`, cuts[k], t, { ...none, act: HOUSE(false) })), hut = near.filter(solid);
  return { mid: some('mid', mid), rest: some('lace', rest), near: [stage.batch('near.huts', house(stage.gl, 16, { rows: 1, hut: true }), hut, { ...none, act: HOUSE(true) }), stage.batch('near', house(stage.gl, 16, { rows: ROWS }), near.filter((t) => !solid(t)), { ...none, act: HOUSE(true) })], domes: stage.batch('lace.domes', tower(stage.gl), domes, { ...none, act: TOWER }), spires: stage.batch('lace.spires', tower(stage.gl, 8, 5), domes, { ...none, act: TOWER }), streets };
}
