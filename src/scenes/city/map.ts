/**
 * The map of the planet as it is in 2060: where land and water are, and where its cities stand. Everything is measured on the side the
 * camera sees: q = [right, up] in radians from the middle of the picture (1 = 1600 m), as the globe stands about half way through its turn.
 */
import { R } from '../../contracts';
import { clamp, cross, dot, len, lerp, mad, norm, qrot, quat, rng, smooth, type Quat, type Vec3 } from '../../math';
import { REST } from './dawn';

export type Q = [number, number];
// ---------------------------------------------------------------- noise
const lattice = (x: number, y: number, z: number): number => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth, -1..1. */
export function noise(x: number, y: number, z: number): number {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), s = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10), u = s(x - X), v = s(y - Y), w = s(z - Z), m = (a: number, b: number, t: number): number => a + (b - a) * t;
  const e = (k: number): number => m(m(lattice(X, Y, Z + k), lattice(X + 1, Y, Z + k), u), m(lattice(X, Y + 1, Z + k), lattice(X + 1, Y + 1, Z + k), u), v);
  return m(e(0), e(1), w) * 2 - 1;
}
export function fbm(d: Vec3, f: number, o: number): number { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += noise(d[0] * f + i * 7.3, d[1] * f + i * 3.1, d[2] * f - i * 5.7) * a; f *= 2.03; a *= 0.5; } return s; }

// ---------------------------------------------------------------- the side we see
const LOOK = Math.atan2(1980, 7000);
export const FRONT: Vec3 = qrot(quat([0, 1, 0], -REST), [0, Math.sin(LOOK), Math.cos(LOOK)]);
const RIGHT: Vec3 = norm(cross([0, 1, 0], FRONT)), UP: Vec3 = cross(FRONT, RIGHT);
export const toDir = (q: Q): Vec3 => { const u = q[0], v = q[1], a = Math.sqrt(u * u + v * v), s = a > 1e-9 ? Math.sin(a) / a : 1, c = Math.cos(a); return [FRONT[0] * c + (RIGHT[0] * u + UP[0] * v) * s, FRONT[1] * c + (RIGHT[1] * u + UP[1] * v) * s, FRONT[2] * c + (RIGHT[2] * u + UP[2] * v) * s]; };
export const toQ = (d: Vec3): Q => { const c = clamp(dot(d, FRONT), -1, 1), a = Math.acos(c), x = dot(d, RIGHT), y = dot(d, UP), l = Math.sqrt(x * x + y * y) || 1; return [(x / l) * a, (y / l) * a]; };
/** Metres along the ground between two directions. */
export const far = (a: Vec3, b: Vec3): number => Math.acos(clamp(dot(a, b), -1, 1)) * R;
/** Turns y (up) into d; x lies along the ground towards the right. */
export function stand(d: Vec3): Quat { const a = Math.acos(clamp(d[1], -1, 1)), ax = cross([0, 1, 0], d); return len(ax) < 1e-6 ? [0, 0, 0, 1] : quat(ax, a); }

/** The larger / smaller of two, without a crease where they meet (w = how round, metres). */
const most = (a: number, b: number, w: number): number => { const h = Math.max(w - Math.abs(a - b), 0) / w; return Math.max(a, b) + h * h * w * 0.25; }, least = (a: number, b: number, w: number): number => -most(-a, -b, w);

// ---------------------------------------------------------------- cities
export interface City { d: Vec3; r: number; kind: number; seed: number; water: boolean; /** cosine of how far it shapes the ground */ reach: number }
export const POLE: Vec3 = [0, 1, 0], CAPITAL = 660;

/** Metres to the coast before there are any cities: > 0 land. A sea in the shape of an S lies between two continents, so that white, green and blue share the disc, and the sun finds water to shine on. */
export function raw(d: Vec3): number {
  const [u, v] = toQ(d), c = 0.06 - 0.54 * Math.sin(v * 2.1 + 0.25), w = 0.31 + 0.12 * Math.cos(v * 2.6 - 0.6), n = fbm(d, 2.4, 3);
  return least((Math.abs(u - c) - w) * R * 0.8 + n * 560, far(d, LAKE) - 120 - fbm(d, 7, 2) * 110, 160);
}
const LAKE = toDir([0.80, 0.42]);

export const CITIES: City[] = (() => {
  const r = rng(2060), out: City[] = [], sizes = [330, 300, 270, ...Array(9).fill(220), ...Array(20).fill(165), ...Array(40).fill(112), ...Array(50).fill(72)] as number[];
  for (const size of sizes) for (let go = 0; go < 60; go++) {
    const a = r() * 6.2832, l = Math.sqrt(r()) * 1.62, d = toDir([Math.cos(a) * l, Math.sin(a) * l]), rc = size * (0.9 + r() * 0.2), f = raw(d);
    if (far(d, POLE) < CAPITAL + rc + 40 || out.some((c) => far(d, c.d) < c.r + rc + 26)) continue;
    const water = f < -rc * 0.35; if (water && r() < 0.45) continue; if (!water && f < rc * 0.3 && r() < 0.6) continue;
    out.push({ d, r: rc, kind: Math.floor(r() * 5), seed: r(), water, reach: Math.cos((rc + 320) / R) }); break;
  }
  return out;
})();

/** The cities that may have a say in what a place looks like, kept by cubes of space: forty thousand places would otherwise each ask all of them. */
const CUBE = 7, cubes = new Map<number, City[]>();
export function about(d: Vec3): City[] {
  const x = Math.floor(d[0] * CUBE), y = Math.floor(d[1] * CUBE), z = Math.floor(d[2] * CUBE), key = ((x + 8) * 16 + y + 8) * 16 + z + 8; let l = cubes.get(key);
  if (!l) { const m: Vec3 = [(x + 0.5) / CUBE, (y + 0.5) / CUBE, (z + 0.5) / CUBE]; cubes.set(key, (l = CITIES.filter((c) => dot(m, c.d) + 0.87 / CUBE >= c.reach))); } return l;
}
/**
 * Metres to the coast with everything on it (land: what is high; every city stands in a hollow of its own, in the sea in a lagoon), and metres
 * to the edge of the nearest pool: the celadon that lies under the white of a city on land.
 */
export function ground(d: Vec3): { coast: number; pool: number } {
  let f = raw(d), pool = -900;
  for (const c of about(d)) {
    if (dot(d, c.d) < c.reach) continue; const a = far(d, c.d) - c.r;
    if (c.water) f = most(f, lerp(-38, -300, smooth(-10, 230, a)), 60); else { f = lerp(Math.min(f, 58), f, smooth(6, 210, a)); pool = Math.max(pool, 13 - a); }
  }
  const a = far(d, POLE) - CAPITAL; if (a < 320) { f = most(f, 40 - a * 0.9, 140); f = lerp(Math.min(f, 58), f, smooth(6, 210, a)); }
  return { coast: f, pool };
}
/** The planet's own frame at a city: right-hand and forward direction along the ground (azimuth 0 and 90 degrees). */
export const frameOf = (d: Vec3): { pos: Vec3; rot: Quat } => ({ pos: [d[0] * R, d[1] * R - R, d[2] * R], rot: stand(d) });
/** Azimuth from one place to another, in the plan of the first. */
export function azimuth(from: Vec3, to: Vec3): number { const { rot } = frameOf(from), t = norm(mad(to, from, -dot(to, from))); return Math.atan2(dot(t, qrot(rot, [0, 0, 1])), dot(t, qrot(rot, [1, 0, 0]))); }
