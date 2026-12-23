/**
 * "Nothing is late. Nothing breaks." What moves in 2060: pods on the quays, where people walked before, and on every ring street; trains from city to city; barges on the canal; ships that turn
 * together on the sea. All of them by one clock (dawn.ts TACTS): they start in the same instant, everywhere, each comes to stand exactly where the next one stood, and they stop in the same
 * instant. They carry nobody. "Nobody is needed.": they stand, and go dark with their cities.
 */
import { R, Stuff, type Batch, type Inst, type Stage } from '../../contracts';
import { rng, type Vec3 } from '../../math';
import { at } from '../../story';
import { bornAt } from './lace';
import { RIM, SPURS } from './cords';
import { DUSK, HOLD } from './dawn';
import { type Work } from './later';
import { azimuth, CAPITAL, far, frameOf, FRONT, ground, POLE, toDir } from './map';
import { Net } from './net';
import { ROLL } from './roll';

const PLANET = at('planet'), TAU = Math.PI * 2;
/**
 * size: kind, height over the ground, a number; tint: metres along (lane of a street: metres aside), half its length, half its width.
 * 1 ring: own = radius, azimuth, which way round, how far one move goes (radians). 2 street: from (radius), which place (0..1), azimuth, length; number: one move (share of the length, with its sign).
 * 3 train: from, which end it waits at, azimuth, length; number: how much the bridge arches. 4 ship: side of the square it sails, which corner, way of the first side.
 */
const ACT = `${ROLL}
vec3 spot(int kind, One i, float s, vec3 T, float arch, out vec3 fw, out vec3 up) { // s metres before its middle
  vec3 er, ew, q;
  if (kind == 1) { q = plan(i.own.x, i.own.y + i.own.z * (i.own.w * T.x + s / i.own.x), i.size.y, er, ew, up); fw = ew * i.own.z; return q; }
  if (kind == 2) { q = plan(i.own.x + i.own.w * fract(i.own.y + T.x * i.size.z) + s * sign(i.size.z), i.own.z, i.size.y, er, ew, up); fw = er * sign(i.size.z); return q + ew * i.tint.x; }
  if (kind == 3) { float w = mod(T.x + i.own.y, 2.0), d = w < 1.0 ? 1.0 : -1.0, r = 46.0 + (i.own.w - 92.0) * (1.0 - abs(w - 1.0)) + i.tint.x + s * d; q = plan(i.own.x + r, i.own.z, i.size.y + arch * sin(3.14159 * clamp(r / i.own.w, 0.0, 1.0)), er, ew, up); fw = er * d; return q + ew * (i.own.y > 0.5 ? 2.7 : -2.7); }
  float m = T.x, c = floor(m + 1e-3), f = max(m - c, 0.0), a = i.own.z + 1.5708 * (c + i.own.y), b = a - 1.5708 * (1.0 - smoothstep(0.0, 0.16, f)); vec2 d = vec2(cos(a), sin(a)), e = vec2(-d.y, d.x), g = (d * (f - 0.5) - e * 0.5) * i.own.x + vec2(cos(b), sin(b)) * s;
  float r = length(g) + 1e-3, w = atan(g.y, g.x); q = plan(r, w, i.size.y, er, ew, up); vec2 h = vec2(cos(b), sin(b)) , o = g / r; fw = normalize(er * dot(h, o) + ew * dot(h, vec2(-o.y, o.x))); return q;
}
void act(inout vec3 p, inout vec3 n, inout One i) { // a_pos: along, up, aside; part 0 the body, 1 its lights, 2 the light it draws behind it
  float show = smoothstep(0.8, 1.7, uSince) * (1.0 - smoothstep(${(HOLD - 0.5).toFixed(2)}, ${(HOLD - 0.1).toFixed(2)}, uSince)); if (uStory <= ${PLANET - 1}.0 || past() || show <= 0.0 || grown(i, 0.8) < 1.0) { p = vec3(0.0); return; }
  int kind = int(i.size.x + 0.5); bool rail = kind == 3 || (kind == 1 && i.own.x == ${RIM.toFixed(1)}); // trains: the words speak of them, so they are the first thing one sees
  vec3 T = kind == 4 ? tact(0) + tact(1) : tact(kind == 1 && !rail ? 0 : 1), fw, up; float green = clamp(T.y, 0.0, 1.0), run = clamp(T.z, 0.0, 1.0), k = kind == 2 ? fract(i.own.y + T.x * i.size.z) : 0.5; show *= smoothstep(0.0, 0.02, k) * smoothstep(1.0, 0.98, k);
  roll(i); vec3 mid = spot(kind, i, 0.0, T, i.size.z, fw, up), e = i.pos + spin(i.rot, mid) - uEye; float z = length(e), px = z * 2.0 * inversesqrt(dot(vec3(uVP[0][1], uVP[1][1], uVP[2][1]), vec3(uVP[0][1], uVP[1][1], uVP[2][1]))) / (uBatch.y * 1e8);
  show *= mix(1.0, smoothstep(0.16, 0.42, dot(-normalize(e), spin(i.rot, up))), smoothstep(1500.0, 4500.0, length(uEye))); if (show < 0.01) { p = vec3(0.0); return; } // at the rim of the world nothing sticks out
  float afar = rail ? smoothstep(4000.0, 9000.0, length(uEye)) : 0.0, half1 = i.tint.y, wide = i.tint.z, big = clamp((rail ? mix(2.3, 3.0, afar) : kind == 4 ? 1.7 : 1.0) * (a_part > 1.5 ? 0.6 : 1.0) * px / wide, 1.0, rail ? mix(9.0, 15.0, afar) : kind == 4 ? 3.6 : 4.5), w = wide * big * show, l = max(half1, (rail ? mix(4.2, 6.5, afar) : kind == 4 ? 2.2 : 1.1) * px); // never finer than a pixel or two
  float tail = max(kind > 2 ? 60.0 : 26.0, (rail ? mix(15.0, 24.0, afar) : kind == 4 ? 9.0 : 3.0) * px), s = a_part > 1.5 ? -l * 0.9 - a_pos.x * tail * run : a_pos.x * l, bow = kind == 4 ? 1.0 - 0.82 * max(a_pos.x, 0.0) * max(a_pos.x, 0.0) : 1.0; vec3 f2, u2, c = spot(kind, i, s, T, i.size.z, f2, u2), side = cross(f2, u2);
  if (a_part > 1.5) { p = c + side * a_pos.z * w * (kind == 4 ? 0.5 + 1.5 * a_pos.x : 0.8) + u2 * 0.3; n = u2; i.glow = max(1e-4, (rail ? mix(1.5, 4.0, afar) : kind == 4 ? 0.8 : 0.55) * run * (1.0 - a_pos.x) * show * clamp(2.6 / big, 0.3, 1.0)); i.tint = kind == 4 ? vec3(0.75, 0.88, 1.0) : vec3(1.0, 0.84, 0.55); return; }
  p = c + side * a_pos.z * w * bow + u2 * a_pos.y * wide * (kind == 4 ? 1.1 : 1.7) * show; /* seen from far away it is wider than it is, but no higher */ n = normalize(f2 * a_nor.x + u2 * a_nor.y + side * a_nor.z);
  i.tint = vec3(1.0); if (a_part < 0.5) { i.glow = 0.0; return; } i.glow = max((0.30 + 0.75 * green) * (uSince > ${DUSK[0].toFixed(2)} ? 1.0 - smoothstep(0.0, 0.12, uSince - ends(e + uEye)) : 1.0) * show * (rail ? mix(1.9, 3.6, afar * (0.25 + 0.75 * run)) : clamp(3.2 / big, 0.4, 1.0)), 1e-4); i.tint = mix(vec3(1.0, 0.74, 0.40), vec3(1.0, 0.94, 0.82), green);
}`;

/** A smooth white thing with a line of light along its roof and its sides, nothing that has a front window. plain: for weak machines. */
function pod(gl: WebGL2RenderingContext, plain: boolean): ReturnType<Net['mesh']> {
  const net = new Net(), xs = plain ? [-1, 1] : [-1, 0.35, 1], cut: [number, number, Vec3][] = [[-1, 0, [0, 0.1, -1]], [-0.86, 0.72, [0, 0.45, -0.9]], [-0.4, 1, [0, 1, -0.3]], [0.4, 1, [0, 1, 0.3]], [0.86, 0.72, [0, 0.45, 0.9]], [1, 0, [0, 0.1, 1]]], some = plain ? [0, 2, 3, 5] : [0, 1, 2, 3, 4, 5];
  net.paint('#fafaf8'); let last: number[] = []; for (const x of xs) { const row = some.map((j) => { const [z, y, m] = cut[j]; return net.at([x, y * (Math.abs(x) === 1 && !plain ? 0.86 : 1), z], m, [x * 4, z * 3 + y, 0, 0]); }); if (last.length) for (let j = 0; j + 1 < row.length; j++) net.quad(last[j], row[j], row[j + 1], last[j + 1]); last = row; }
  if (!plain) for (const x of [-1, 1]) { const c = some.map((j) => net.at([x, cut[j][1] * 0.86, cut[j][0]], [x, 0.2, 0], [cut[j][0] * 3, cut[j][1], 0, 0])); for (let j = 1; j + 1 < c.length; j++) net.tri(c[0], c[j], c[j + 1]); }
  net.paint('#ffe3ae', Stuff.Light); const strip = (y0: number, z0: number, y1: number, z1: number, m: Vec3): void => { const v = (x: number, y: number, z: number): number => net.at([x, y, z], m, [x * 4, z, 0, 0], 1); net.quad(v(-0.86, y0, z0), v(0.86, y0, z0), v(0.86, y1, z1), v(-0.86, y1, z1)); };
  strip(1.03, -0.30, 1.03, 0.30, [0, 1, 0]); if (!plain) for (const s of [-1, 1]) strip(0.34, s * 0.99, 0.60, s * 0.93, [0, 0.2, s]);
  const a = net.at([0, 0, -1], [0, 1, 0], [0, 0, 0, 0], 2), b = net.at([0, 0, 1], [0, 1, 0], [0, 1, 0, 0], 2), c = net.at([1, 0, 1], [0, 1, 0], [1, 1, 0, 0], 2), d = net.at([1, 0, -1], [0, 1, 0], [1, 0, 0, 0], 2); net.quad(a, b, c, d);
  return net.mesh(gl);
}

export function* createTraffic(stage: Stage, ways: Inst[]): Work<Batch[]> {
  const r = rng(2061), list: Inst[] = [], pole = { pos: [0, 0, 0] as Vec3, born: 2048 }, front = (R0: number, w: number): boolean => Math.sin(w) * R0 > -560;
  const put = (where: Partial<Inst> & { pos: Vec3 }, kind: number, high: number, a: number, own: [number, number, number, number], along: number, half: number, wide: number): void => { list.push({ glow: 1, seed: r(), ...where, size: [kind, high, a], own, tint: [along, half, wide] }); };
  // the capital
  const round = (R0: number, high: number, n: number, dir: number, half: number, wide: number, cars = 1, gap = 0): void => { for (let k = 0; k < n; k++) for (let c = 0; c < cars; c++) { const w = (k / n) * TAU + (dir * c * gap) / R0; if (front(R0, w)) put(pole, 1, high, 0, [R0, w, dir, TAU / n], 0, half, wide); } };
  round(RIM, 3.0, 22, 1, 8.6, 3.6, 5, 19); round(251, -3.2, 26, 1, 9, 3.2); round(263, -3.2, 26, -1, 9, 3.2); round(240.6, 1.5, 56, -1, 2.9, 1.4); round(273.6, 1.5, 64, 1, 2.9, 1.4); round(407, 1.2, 80, -1, 3.2, 1.5); yield;
  for (const [x, dir] of [[-16, 1], [-11.6, 1], [11.6, -1], [16, -1]]) for (let k = 0; k < 24; k++) put(pole, 2, 3.0, dir / 24, [142, (k + 0.5) / 24, Math.PI / 2, 496], x, 3.1, 1.5); // the avenue, four lanes
  for (const c of SPURS) { const l = far(c.d, POLE) - c.r - RIM, born = Math.max(2048.8, bornAt(c.d) + 0.4), arch = Math.min(16, Math.max(4, l * 0.05)); for (const e of [0, 1]) for (let k = 0; k < 4; k++) put({ ...pole, born }, 3, 4.4, arch, [RIM + 3, e, azimuth(POLE, c.d), l], (k - 1.5) * 18, 8.2, 2.5); }
  // all the others: one ring street, one row of pods; one bridge, two trains that meet in its middle
  for (const [i, w] of ways.entries()) {
    if (i % 60 === 0) yield; const o = w.own!, s = w.size as Vec3, where = { pos: w.pos, rot: w.rot, born: w.born }; if (o[0] >= 236 && w.pos[1] === 0 && w.pos[0] === 0) continue; // (the capital has been served)
    if (s[0] < 1.5) { const n = Math.round(Math.min(10, Math.max(3, (TAU * o[0]) / 150))), dir = i % 2 ? 1 : -1, w0 = r() * TAU; for (let k = 0; k < n; k++) put(where, 1, s[1] + 0.6, 0, [o[0], w0 + (k / n) * TAU, dir, TAU / n], 0, 6.5, 2.0); }
    else if (s[2] > 1) { const cars = Math.min(4, Math.max(1, Math.floor((o[3] - 50) / 34))); for (const e of [0, 1]) for (let k = 0; k < cars; k++) put(where, 3, s[1] + 0.6, s[2], [o[0], e, o[2], o[3]], (k - (cars - 1) / 2) * 18, 8.2, 2.5); }
    else if (r() < 0.35) put(where, 2, s[1] + 0.6, r() < 0.5 ? 0.5 : -0.5, [o[0], 0.25, o[2], o[3]], 0, 6.5, 2.0);
  }
  yield; // fleets, in the deep: a grid of ships, each sails round its own square, and all of them turn at once
  const GRID = 118, SIDE = 72, deep = (u: number, v: number): boolean => ground(toDir([u / R, v / R])).coast < -64; for (let j = -15; j <= 15; j++) { yield; for (let i = -15; i <= 15; i++) {
    const u = i * GRID, v = j * GRID, d = toDir([u / R, v / R]); if (far(d, FRONT) > 1900 || far(d, POLE) < CAPITAL + 160 || ![[0, 0], [56, 56], [-56, 56], [56, -56], [-56, -56]].every(([a, b]) => deep(u + a, v + b))) continue; const { pos, rot } = frameOf(d);
    put({ pos, rot, born: bornAt(d) }, 4, -11, 0, [SIDE, 0, 0.35, 0], 0, 19, 5.6);
  } }
  yield; list.sort((a, b) => a.born! - b.born!); const options = { rise: 'none', crooked: 0, cast: false, act: ACT } as const, now = (f: { beat: number; since: number }): boolean => f.beat === PLANET && f.since > 0.8 && f.since < HOLD;
  return [stage.batch('traffic', pod(stage.gl, false), list, { ...options, when: (f) => f.quality !== 'low' && now(f) }), stage.batch('traffic.low', pod(stage.gl, true), list, { ...options, when: (f) => f.quality === 'low' && now(f) })];
}
