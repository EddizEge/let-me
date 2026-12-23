/**
 * The body of the planet: glazes lying on each other in thin steps, deep cobalt first, then celadon, then white land that rises inwards like a
 * relief map, its hills terraced into gardens. Every coast has a gilded rim, like a cup.
 */
import { CENTRE, R, Stuff, type Batch, type Stage } from '../../contracts';
import { mad, mix3, norm, type Vec3 } from '../../math';
import { type Work } from './later';
import { Net } from './net';
import { BLOCK, coarse, relief, survey, type Relief } from './relief';
import { ROLL } from './roll';

/** from = metres to the coast (pool: to the edge of a pool) where this glaze begins, top = its height, foot = how deep its edge goes; lip = the colour where the glaze runs thin. Stuff.Light without light keeps its own colour under the glaze. */
interface Glaze { from: number; top: number; foot: number; ink: string; lip: string; stuff: Stuff; pool?: boolean }
const sea = (from: number, top: number, ink: string, lip: string): Glaze => ({ from, top, foot: 5, ink, lip, stuff: Stuff.Light }), land = (from: number, top: number): Glaze => ({ from, top, foot: 13, ink: '#fafaf8', lip: '#fafaf8', stuff: Stuff.Ground }), garden = (from: number, top: number, ink: string): Glaze => ({ from, top, foot: 13, ink, lip: '#f2f5ee', stuff: Stuff.Light });
const GLAZES: Glaze[] = [
  sea(-1e9, -19, '#1b3676', '#1b3676'), sea(-215, -16, '#27478a', '#4f74b4'), sea(-128, -13, '#4f83ac', '#8db6cd'), sea(-62, -9.5, '#a9cdbf', '#d9ebe0'),
  land(0, 0), land(100, 8), garden(190, 17, '#e3ece0'), garden(290, 27, '#cfe0d1'), garden(400, 38, '#b7d2bf'), garden(520, 50, '#9fc2ac'), { from: 0, top: 2.2, foot: 14, ink: '#b3d0c1', lip: '#e6f1e8', stuff: Stuff.Light, pool: true },
];
/** The gilded rim: how far from the edge of the land, how wide. */
const GILT = 11, GILT_WIDE = 5.5;

/** One glaze: the grid cut exactly along its edge, and the rounded edge itself (rough: only its slope). over = from where on the next one hides it. */
function* pour(net: Net, { n: N, dirs, coast, pool, hole }: Relief, g: Glaze, over: number, rough: boolean): Work {
  const side = N + 1, f = g.pool ? pool : coast, at = (i: number, h: number): Vec3 => { const k = 1 + h / R; return [dirs[i * 3] * R * k, dirs[i * 3 + 1] * R * k + CENTRE[1], dirs[i * 3 + 2] * R * k]; }, dir = (i: number): Vec3 => [dirs[i * 3], dirs[i * 3 + 1], dirs[i * 3 + 2]], put = (p: Vec3, n: Vec3): number => net.at(p, n, [p[0] + p[1] * 0.3, p[2] + p[1] * 0.5, 0, 0]);
  const id = new Int32Array(side * side).fill(-1), corner = (i: number): number => { if (id[i] < 0) id[i] = put(at(i, g.top), dir(i)); return id[i]; }, cuts: number[] = []; net.paint(g.ink, g.stuff);
  type Rim = [flat: number, d: Vec3, out: Vec3]; const rims = new Map<number, Rim>(), uphill = (i: number): Vec3 => { // along the ground, towards more
    const x = i % side, y = (i - x) / side, l = y * side + Math.max(0, x - 1), r = y * side + Math.min(N, x + 1), b = Math.max(0, y - 1) * side + x, t = Math.min(N, y + 1) * side + x, u = mad(dir(r), dir(l), -1), v = mad(dir(t), dir(b), -1), uu = u[0] * u[0] + u[1] * u[1] + u[2] * u[2], vv = v[0] * v[0] + v[1] * v[1] + v[2] * v[2], uv = u[0] * v[0] + u[1] * v[1] + u[2] * v[2], fu = f[r] - f[l], fv = f[t] - f[b], q = uu * vv - uv * uv || 1, A = (fu * vv - fv * uv) / q, B = (fv * uu - fu * uv) / q;
    return norm([u[0] * A + v[0] * B, u[1] * A + v[1] * B, u[2] * A + v[2] * B]);
  };
  const rim = (a: number, b: number): Rim => { // where the edge crosses from corner a to corner b
    if (a > b) [a, b] = [b, a]; const key = a * side * side + b; let e = rims.get(key);
    if (!e) { const t = (g.from - f[a]) / (f[b] - f[a]), d = norm(mix3(dir(a), dir(b), t)), up = norm(mix3(uphill(a), uphill(b), t)), k = R + g.top; rims.set(key, (e = [put([d[0] * k, d[1] * k + CENTRE[1], d[2] * k], d), d, [-up[0], -up[1], -up[2]]])); }
    return e;
  };
  const three = (a: number, b: number, c: number): void => { // one triangle of the grid: whole, or cut along the edge
    const x = f[a] - g.from, y = f[b] - g.from, z = f[c] - g.from, inside = (x >= 0 ? 1 : 0) + (y >= 0 ? 1 : 0) + (z >= 0 ? 1 : 0); if (!inside || (f[a] > over && f[b] > over && f[c] > over)) return;
    if (inside === 3) { net.tri(corner(a), corner(b), corner(c)); return; }
    const one = inside === 1, k = one ? (x >= 0 ? 0 : y >= 0 ? 1 : 2) : x < 0 ? 0 : y < 0 ? 1 : 2, [p, q, s] = k === 0 ? [a, b, c] : k === 1 ? [b, c, a] : [c, a, b], m = rim(p, q), n = rim(p, s);
    if (one) net.tri(corner(p), m[0], n[0]); else net.quad(m[0], corner(q), corner(s), n[0]); cuts.push(Math.min(p, q) * side * side + Math.max(p, q), Math.min(p, s) * side * side + Math.max(p, s));
  };
  for (let J = 0; J < N; J += BLOCK, yield) for (let I = 0; I < N; I += BLOCK) {
    let low = Infinity, high = -Infinity, holes = 0; for (let j = J; j <= J + BLOCK; j++) for (let i = j * side + I, e = i + BLOCK; i <= e; i++) { const v = f[i]; if (v < low) low = v; if (v > high) high = v; holes += hole[i]; }
    if (high < g.from || low > over || holes === (BLOCK + 1) ** 2) continue;
    if (low >= g.from && !holes) { // nothing happens in here: a fan from the middle to all corners of its border
      const mid = corner((J + BLOCK / 2) * side + I + BLOCK / 2), round: number[] = []; for (let k = 0; k < BLOCK; k++) round.push(J * side + I + k); for (let k = 0; k < BLOCK; k++) round.push((J + k) * side + I + BLOCK); for (let k = 0; k < BLOCK; k++) round.push((J + BLOCK) * side + I + BLOCK - k); for (let k = 0; k < BLOCK; k++) round.push((J + BLOCK - k) * side + I);
      for (let k = 0; k < round.length; k++) net.tri(mid, corner(round[k]), corner(round[(k + 1) % round.length])); continue;
    }
    for (let j = J; j < J + BLOCK; j++) for (let i = I; i < I + BLOCK; i++) { const a = j * side + i; if (hole[a]) continue; if ((i + j) % 2) { three(a, a + 1, a + side + 1); three(a, a + side + 1, a + side); } else { three(a, a + 1, a + side); three(a + 1, a + side + 1, a + side); } }
  }
  // the edge: round at the top, then down to its foot; in the colour of a glaze that runs thin
  net.paint(g.lip, g.stuff); const round = g.foot * 0.75, lips = new Map<number, [number, number, number]>(), on = (d: Vec3, h: number): Vec3 => [d[0] * (R + h), d[1] * (R + h) + CENTRE[1], d[2] * (R + h)];
  const lip = (key: number): [number, number, number] => { let e = lips.get(key); if (!e) { const [, d, out] = rims.get(key)!, top = on(d, g.top + 0.12); lips.set(key, (e = [put(mad(top, out, -round), d), put(top, rough ? norm(mad(d, out, 0.25)) : norm(mad(d, out, 1.1))), put(mad(on(d, g.top - g.foot), out, g.foot * 0.45), norm(mad(out, d, 0.25)))])); } return e; };
  for (let i = 0; i < cuts.length; i += 2) { if (i % 400 === 0) yield; const a = lip(cuts[i]), b = lip(cuts[i + 1]); if (rough) net.quad(a[1], b[1], b[2], a[2]); else net.quad(a[0], b[0], b[1], a[1]).quad(a[1], b[1], b[2], a[2]); }
  if (g.from !== 0 || g.pool) return;
  net.paint('#ffce7a', Stuff.Light); const lines = new Map<number, [number, number]>(), line = (key: number): [number, number] => { let e = lines.get(key); if (!e) { const [, d, out] = rims.get(key)!, p = (x: number): number => { const q = mad(on(d, g.top + 0.5), out, -x); return net.at(q, d, [q[0] + q[1] * 0.3, q[2] + q[1] * 0.5, 0, 0], 1); }; lines.set(key, (e = [p(GILT), p(GILT + GILT_WIDE)])); } return e; };
  for (let i = 0; i < cuts.length; i += 2) { if (i % 400 === 0) yield; const a = line(cuts[i]), b = line(cuts[i + 1]); net.quad(a[0], b[0], b[1], a[1]); }
}

export function* createGround(stage: Stage, rough = false): Work<Batch> {
  yield* survey(); const map = rough ? coarse() : relief(), net = new Net(), line = GLAZES.filter((g) => !g.pool);
  for (const [k, g] of GLAZES.entries()) yield* pour(net, map, g, g.pool || k + 1 >= line.length ? 1e9 : line[k + 1].from + (rough ? 68 : 34), rough);
  return stage.batch(rough ? 'planet.low' : 'planet', net.mesh(stage.gl, [-R, -R, -R], [R, R, R]), [{ pos: [0, 0, 0], glow: 0.14 }], { rise: 'none', crooked: 0, cast: false, act: `${ROLL} void act(inout vec3 p, inout vec3 n, inout One i) { roll(i); turn1 = -1.0; if (a_part < 0.5) i.glow = (a_ink >> 24) == 5u ? 1e-4 : 0.0; else { press(i.pos + spin(i.rot, p)); dark(i); } /* a trace of light keeps the colour of a glaze; on anything else it would mean: stays paper */ { vec3 w = i.pos + spin(i.rot, p) + vec3(0.0, RR, 0.0), u = normalize(p + vec3(0.0, RR, 0.0)); float h = length(w) - RR; p -= u * h * 0.75 * smoothstep(900.0, 5000.0, length(uEye)) * smoothstep(0.32, 0.05, dot(normalize(uEye + vec3(0.0, RR, 0.0) - w), w / RR)); } /* the rim of the world is a clean circle */ if (uLamp > 0.0) { vec3 w = i.pos + spin(i.rot, p), u = normalize(p + vec3(0.0, RR, 0.0)); p -= u * 60.0 * gone(w); } }` });
}

/** The ball under the glazes, only for the eyes of the lamps: it keeps the sun from the walls on the night side, and throws the one round shadow a globe has on a table. */
export function createCore(stage: Stage): Batch {
  const net = new Net(), W = 56, H = 28, rows = Array.from({ length: H + 1 }, (_, j) => Array.from({ length: W + 1 }, (_, i) => { const a = (j / H) * Math.PI, w = (i / W) * Math.PI * 2, d: Vec3 = [Math.sin(a) * Math.sin(w), Math.cos(a), Math.sin(a) * Math.cos(w)]; return net.at(d, d, [i, j, 0, 0]); }));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) net.quad(rows[j][i], rows[j + 1][i], rows[j + 1][i + 1], rows[j][i + 1]);
  // the camera is the only one that stands in the origin of its own picture: for it there is nothing here
  return stage.batch('planet.core', net.mesh(stage.gl, [-1, -1, -1], [1, 1, 1]), [{ pos: CENTRE, size: [R, R, R] }], { rise: 'none', crooked: 0, act: `void act(inout vec3 p, inout vec3 n, inout One i) { p = abs(uVP[3][3]) < 1e-3 ? vec3(0.0) : a_pos * ${(R - 34).toFixed(1)}; }` });
}
