/**
 * The city round the house: the old town in the middle, then quarters in perfect rings. The first thing nobody drew by hand. Everything is
 * placed in polar coordinates round the pole: r metres, azimuth w (0 = +x, 90 degrees = +z, the way the camera leaves).
 */
import { CENTRE, onPlanet, R, Stuff, type Batch, type Inst, type Stage } from '../../contracts';
import { rng, type Vec3 } from '../../math';
import { type Work } from './later';
import { CAPITAL } from './map';
import { Net } from './net';
import { ROLL } from './roll';
import { house, HOUSE, Stitch } from './lace';
import { tower, TOWER } from './towers';

const TAU = Math.PI * 2, AXIS = Math.PI / 2, RADIALS = 16;
/** The planet under it: rings of paving, water and garden. [outer radius, height, colour, glaze] */
const BANDS: [number, number, string, Stuff][] = [
  [121, 0, '#d8cdb9', Stuff.Ground], [134, 0.02, '#c9c2b4', Stuff.Ground], [237, 0.05, '#dfe5da', Stuff.Ground], [238, 1.3, '#fafaf8', Stuff.Ground], [243, 1.3, '#fafaf8', Stuff.Ground], [243.2, -3.4, '#fafaf8', Stuff.Ground],
  [271, -3.4, '#2f5f96', Stuff.Light], [271.2, 1.3, '#fafaf8', Stuff.Ground], [276, 1.3, '#fafaf8', Stuff.Ground], [277, 0.05, '#fafaf8', Stuff.Ground], [404, 0.05, '#e6e9e3', Stuff.Ground], [405, 0.9, '#fafaf8', Stuff.Ground], [409, 0.9, '#fafaf8', Stuff.Ground],
  [450, 1.2, '#a9cbb6', Stuff.Light], [454, 0.9, '#fafaf8', Stuff.Ground], [455, 0.05, '#fafaf8', Stuff.Ground], [CAPITAL - 8, 0.05, '#e9ebe7', Stuff.Ground], [CAPITAL, 1.5, '#fafaf8', Stuff.Ground], [CAPITAL + 10, 1.5, '#fafaf8', Stuff.Ground], [CAPITAL + 16, -16, '#fafaf8', Stuff.Ground],
];
function* nearGround(stage: Stage): Work<Batch> {
  const net = new Net(), seg = 288, P = (r: number, w: number, h: number): Vec3 => { const a = r / R, s = Math.sin(a) * (R + h); return [Math.cos(w) * s, CENTRE[1] + Math.cos(a) * (R + h), Math.sin(w) * s]; };
  let r0 = 0, h0 = 0;
  for (const [r1, h1, ink, stuff] of BANDS) {
    net.paint(ink, stuff); const steps = Math.max(1, Math.round((r1 - r0) / 26)), slope = Math.atan2(h1 - h0, r1 - r0), steep = Math.abs(slope) > 0.02; let last: number[] = [];
    for (let k = 0; k <= steps; k++) {
      const r = r0 + ((r1 - r0) * k) / steps, h = h0 + ((h1 - h0) * k) / steps, row = Array.from({ length: seg + 1 }, (_, i) => { const w = (i / seg) * TAU, a = r / R - (steep ? slope : 0); return net.at(P(r, w, h), [Math.cos(w) * Math.sin(a), Math.cos(a), Math.sin(w) * Math.sin(a)], [Math.cos(w) * r, Math.sin(w) * r, 0, 0]); });
      if (k) for (let i = 0; i < seg; i++) net.quad(last[i], last[i + 1], row[i + 1], row[i]); last = row;
    }
    r0 = r1; h0 = h1; yield;
  }
  // long pools between the trees, one behind the other, up to the square: raised basins with a white rim
  const Q = (x: number, z: number, h: number): Vec3 => P(Math.hypot(x, z), Math.atan2(z, x), h), strip = (z0: number, z1: number, cuts: [number, number, Vec3][]): void => { let last: number[] = []; const n = Math.ceil((z1 - z0) / 12); for (let k = 0; k <= n; k++) { const z = z0 + ((z1 - z0) * k) / n, row = cuts.map(([x, h, nor]) => net.at(Q(x, z, h), nor, [x, z, 0, 0])); if (k) for (let i = 0; i + 1 < row.length; i++) net.quad(last[i], last[i + 1], row[i + 1], row[i]); last = row; } };
  const Y: Vec3 = [0, 1, 0], L: Vec3 = [-1, 0.3, 0], M: Vec3 = [1, 0.3, 0]; for (const [z0, z1] of POOLS) {
    net.paint('#fafaf8', Stuff.Ground); for (const s of [-1, 1]) { const x = (v: number): number => s * (POOL + v); strip(z0 - 1.4, z1 + 1.4, [[x(1.5), 0, s > 0 ? M : L], [x(1.4), 1.1, Y], [x(0), 1.1, Y], [x(-0.1), 0.3, s > 0 ? L : M]]); }
    for (const [z, e] of [[z0 - 1.4, z0], [z1, z1 + 1.4]]) strip(z, e, [[-POOL, 1.1, Y], [0, 1.1, Y], [POOL, 1.1, Y]]); net.paint('#3f79ad', Stuff.Light); strip(z0, z1, [[-POOL, 0.72, Y], [0, 0.72, Y], [POOL, 0.72, Y]]);
  }
  return stage.batch('capital.ground', net.mesh(stage.gl, [-CAPITAL, -200, -CAPITAL], [CAPITAL, 2, CAPITAL]), [{ pos: [0, 0, 0], glow: 1e-4 }], { rise: 'none', crooked: 0, cast: false, act: `${ROLL} void act(inout vec3 p, inout vec3 n, inout One i) { roll(i); if ((a_ink >> 24) != 5u) i.glow = 0.0; if (length(a_pos.xz) < 136.0) i.tint = mix(vec3(1.0), vec3(1.15, 1.20, 1.32), smoothstep(2040.0, 2049.0, uYear)); if (uLamp > 0.0) p -= normalize(p + vec3(0.0, RR, 0.0)) * 60.0 * gone(i.pos + spin(i.rot, p)); }` });
}

/** Basins on the avenue from the canal to the square and out to the edge: from, to (metres along +z). */
const POOLS: [number, number][] = [[146, 190], [196, 232], [288, 340], [346, 398], [464, 540], [548, 632]], POOL = 7.5;
/** Free for the camera on its way out, and for the long pool that leads to the square. */
const axis = (r: number, w: number, half: number): boolean => Math.abs(Math.cos(w) * r) < half && Math.sin(w) > 0;
interface Row { r: number; deep: number; wide: number; high: [number, number]; wall: number; stitch: Stitch; street: number }
/** Four textures: crescents under hipped roofs, courts, beads round gardens, tall blocks. */
const row = (r: number, deep: number, wide: number, high: [number, number], wall: number, stitch: Stitch, street = 8): Row => ({ r, deep, wide, high, wall, stitch, street });
const ROWS: Row[] = [
  row(140, 12, 26, [8, 12], 9, Stitch.Block), row(161, 12, 30, [8, 13], 9, Stitch.Block), row(182, 12, 24, [9, 13], 9, Stitch.Block), row(203, 26, 28, [11, 17], 7, Stitch.Block),
  row(283, 26, 27, [15, 24], 7, Stitch.Block), row(317, 26, 30, [14, 22], 7, Stitch.Arch), row(351, 22, 22, [13, 20], 6.5, Stitch.Bead), row(380, 20, 24, [12, 18], 6, Stitch.Fan),
  row(461, 30, 30, [18, 30], 8, Stitch.Block), row(499, 24, 24, [16, 34], 7, Stitch.Bead), row(531, 34, 30, [16, 26], 8, Stitch.Petal), row(573, 24, 25, [14, 24], 7, Stitch.Block), row(605, 40, 34, [13, 20], 7.5, Stitch.Arch),
];

/** Trees as balls and cones of green glaze. */
export function tree(gl: WebGL2RenderingContext, s = 8, rows = 5): ReturnType<Net['mesh']> {
  const net = new Net(); net.paint('#ffffff', Stuff.Light);
  const g = Array.from({ length: rows + 1 }, (_, k) => Array.from({ length: s }, (_, i) => { const a = (k / rows) * Math.PI, w = (i / s) * TAU, r = Math.sin(a), y = -Math.cos(a); return net.at([Math.cos(w) * r, y, Math.sin(w) * r], [Math.cos(w) * r, y, Math.sin(w) * r], [i, k, 0, 0]); }));
  for (let k = 0; k < rows; k++) for (let i = 0; i < s; i++) net.quad(g[k][i], g[k][(i + 1) % s], g[k + 1][(i + 1) % s], g[k + 1][i]);
  return net.mesh(gl, [-1, -1, -1], [1, 1, 1]);
}
const TREE = `${ROLL} void act(inout vec3 p, inout vec3 n, inout One i) { float g = grown(i, 1.0); roll(i); p = a_pos * i.size * g; n = normalize(a_nor.xyz / i.size); p.y += i.size.y * 0.9 * g - 0.6; if (g <= 0.0) p = vec3(0.0); }`;

/** Middle (r, azimuth), height, half its length along the street, its depth. */
export interface Home { r: number; w: number; high: number; half: number; deep: number }
export interface Capital { ground: Batch; near: Batch; towers: Batch; trees: Batch; homes: Home[]; /** the same, as copies */ cells: Inst[] }
export function* createCapital(stage: Stage): Work<Capital> {
  const r = rng(48), cells: Inst[] = [], homes: Home[] = [], towers: Inst[] = [], trees: Inst[] = [], pole = { pos: [0, 0, 0] as Vec3 }, seen = (R0: number, w: number): boolean => Math.sin(w) * R0 > -470;
  const plant = (R0: number, w: number, size: number, tall: number, born: number): void => { const p = onPlanet(Math.cos(w) * R0, Math.sin(w) * R0, 0); trees.push({ pos: p.pos, rot: p.rot, size: [size, size * tall, size], tint: r() < 0.5 ? [0.56, 0.72, 0.62] : [0.68, 0.81, 0.72], glow: 1e-4, born }); };
  for (const g of ROWS) {
    const born = 2038.6 + ((g.r - 140) / 465) * 8, mid = g.r + g.deep / 2, sector = TAU / RADIALS;
    for (let s = 0; s < RADIALS; s++) {
      const w0 = AXIS + s * sector, free = (s === 0 || s === RADIALS - 1) ? 27 : 7, a = w0 + (s === 0 ? free : 7) / mid, b = w0 + sector - (s === RADIALS - 1 ? free : 7) / mid, n = Math.max(1, Math.round(((b - a) * mid) / (g.wide + 5)));
      for (let i = 0; i < n; i++) {
        const dw = (b - a) / n, w = a + (i + 0.5) * dw; if (!seen(g.r, w)) continue; const tall = g.high[0] + (g.high[1] - g.high[0]) * r() ** 1.4, half = (dw * mid - 5) / 2;
        if (r() < 0.045 && g.r > 200) { plant(mid, w, 5 + r() * 2, 1.1, born); plant(mid + 7, w + 8 / mid, 3.6, 1.3, born); continue; } // a small green instead
        cells.push({ ...pole, size: [g.stitch, tall, g.wall], own: [g.r, g.deep, w, (half * 2) / mid], glow: 0.10 + 0.06 * r(), born: born + r() * 0.8, seed: r() }); homes.push({ r: mid, w, high: tall, half, deep: g.deep });
      }
    }
  }
  const put = (R0: number, w: number, rad: number, high: number, kind: number, born: number): void => { if (seen(R0, w) && !axis(R0, w, 34)) towers.push({ ...pole, size: [rad, high, 1], own: [R0, w, kind, 0], glow: 0.12, born, seed: r() }); };
  for (let s = 0; s < RADIALS; s++) { const w = AXIS + (s * TAU) / RADIALS, e = AXIS + ((s + 0.5) * TAU) / RADIALS; put(430, w, 9 + r() * 3, 34 + r() * 10, 2, 2045); put(261 + (s % 2 ? 17 : -21), w + 0.045, 4.2, 38 + r() * 12, s % 3 === 0 ? 3 : 0, 2042); put(490 + (s % 3) * 32, w + 0.02, 7 + r() * 3, 64 + r() * 34, [1, 4, 3, 1][s % 4], 2046 + r()); put(560 + (s % 2) * 42, e, 6.5 + r() * 3, 58 + r() * 40, [4, 0, 1, 3][s % 4], 2046.4 + r()); }
  for (let i = 0; i < 150; i++) { const w = (i / 150) * TAU; if (seen(240, w) && !axis(240, w, 14)) { plant(239.8, w, 2.3, 1.5, 2042); if (i % 2) plant(274.6, w + 0.01, 2.1, 1.7, 2042.5); } }
  for (let i = 0; i < 260; i++) { const w = r() * TAU, R0 = 412 + r() * 36; if (seen(R0, w) && !axis(R0, w, 16)) plant(R0, w, 2.6 + r() * 3.4, r() < 0.3 ? 2.2 : 1.1, 2044 + r()); }
  for (let i = 0; i < 92; i++) { const w = (i / 92) * TAU; if (seen(128, w) && !axis(128, w, 30)) plant(128, w, 2.4, 1.2, 2038); }
  for (let z = 142; z < 640; z += 11) for (const x of [-20, 20]) if (Math.abs(z - 257) > 20) plant(Math.hypot(x, z), Math.atan2(z, x), 2.3, 1.9, 2040 + z / 100);
  for (const l of [cells, towers, trees]) l.sort((a, b) => a.born! - b.born!);
  yield; const ground = yield* nearGround(stage), none = { rise: 'none', crooked: 0 } as const, near = stage.batch('capital', house(stage.gl, 16, { rows: 4 }), cells, { ...none, act: HOUSE(true) });
  const high = stage.batch('towers', tower(stage.gl), towers, { ...none, act: TOWER }), green = stage.batch('trees', tree(stage.gl), trees, { ...none, act: TREE });
  return { ground, near, towers: high, trees: green, homes, cells };
}
