/** The planet's surface as a grid of measurements (made once, shared by the ground and by the houses that follow the coast), and the lines of equal height through it. */
import { R } from '../../contracts';
import { dot, mix3, norm, type Vec3 } from '../../math';
import { all, type Work } from './later';
import { CAPITAL, ground, POLE, toDir } from './map';

/** Cells per side (a multiple of 2 x BLOCK), corners per side; how far the grid reaches: radians round the middle of the picture. */
export const N = 208, BLOCK = 8, side = N + 1, WIDE = 1.66;
export interface Relief { /** cells per side */ n: number; dirs: Float32Array; coast: Float32Array; pool: Float32Array; /** 1 = under the capital, which has a ground of its own */ hole: Uint8Array }
let made: Relief | null = null;
/** Every other corner of it: for weak machines. */
export function coarse(): Relief {
  const { dirs, coast, pool, hole } = relief(), n = N / 2, m = (n + 1) ** 2, o: Relief = { n, dirs: new Float32Array(m * 3), coast: new Float32Array(m), pool: new Float32Array(m), hole: new Uint8Array(m) };
  for (let j = 0, k = 0; j <= n; j++) for (let i = 0; i <= n; i++, k++) { const a = j * 2 * side + i * 2; o.dirs.set(dirs.subarray(a * 3, a * 3 + 3), k * 3); o.coast[k] = coast[a]; o.pool[k] = pool[a]; o.hole[k] = hole[a]; }
  return o;
}
export function relief(): Relief { if (!made) all(survey()); return made!; }
export function* survey(): Work {
  if (made) return; const n = side * side, dirs = new Float32Array(n * 3), coast = new Float32Array(n), pool = new Float32Array(n), hole = new Uint8Array(n), under = Math.cos((CAPITAL - 60) / R);
  for (let j = 0, k = 0; j < side; j++, yield) for (let i = 0; i < side; i++, k++) { // square -> disc (Shirley, Chiu) -> cap of the sphere: no corner anywhere, all triangles alike
    const a = (i / N) * 2 - 1, b = (j / N) * 2 - 1, big = Math.abs(a) > Math.abs(b), r = big ? a : b, w = r === 0 ? 0 : big ? (Math.PI / 4) * (b / a) : Math.PI / 2 - (Math.PI / 4) * (a / b), d = toDir([r * Math.cos(w) * WIDE, r * Math.sin(w) * WIDE]);
    dirs[k * 3] = d[0]; dirs[k * 3 + 1] = d[1]; dirs[k * 3 + 2] = d[2]; const g = ground(d); coast[k] = g.coast; pool[k] = g.pool; hole[k] = dot(d, POLE) > under ? 1 : 0;
  }
  for (const level of STEPS) { calm(coast, level, true); yield; calm(coast, level, false); yield; }
  made = { n: N, dirs, coast, pool, hole };
}
/** Where one glaze ends and the next begins (metres to the coast; see ground.ts). */
export const STEPS = [-215, -128, -62, 0, 100, 190, 290, 400, 520];
/** Pockets and islets of a few cells look like cracks in the glaze: they go to what lies round them. */
function calm(f: Float32Array, level: number, below: boolean, least = 26): void {
  const n = f.length, seen = new Uint8Array(n), list = new Int32Array(n); for (let i = 0; i < n; i++) if (below !== f[i] < level) seen[i] = 1; // 1 = not of this kind, or already met
  for (let from = 0; from < n; from++) {
    if (seen[from]) continue; let end = 1, edge = false; list[0] = from; seen[from] = 1;
    for (let i = 0; i < end; i++) {
      const k = list[i], x = k % side; if (x === 0 || x === N || k < side || k >= n - side) edge = true;
      if (x > 0 && !seen[k - 1]) { seen[k - 1] = 1; list[end++] = k - 1; } if (x < N && !seen[k + 1]) { seen[k + 1] = 1; list[end++] = k + 1; } if (k >= side && !seen[k - side]) { seen[k - side] = 1; list[end++] = k - side; } if (k < n - side && !seen[k + side]) { seen[k + side] = 1; list[end++] = k + side; }
    }
    if (end < least && !edge) for (let i = 0; i < end; i++) f[list[i]] = below ? level + 0.5 : level - 0.5;
  }
}

/** Lines along which f has one value, as chains of directions. */
export function* contour(f: Float32Array, level: number): Work<Vec3[][]> {
  const { dirs } = relief(), next = new Map<number, number[]>(), point = new Map<number, Vec3>(), dir = (i: number): Vec3 => [dirs[i * 3], dirs[i * 3 + 1], dirs[i * 3 + 2]];
  const cut = (a: number, b: number): number => { if (a > b) [a, b] = [b, a]; const key = a * side * side + b; if (!point.has(key)) point.set(key, norm(mix3(dir(a), dir(b), (level - f[a]) / (f[b] - f[a])))); return key; }, link = (a: number, b: number): void => { const l = next.get(a); if (l) l.push(b); else next.set(a, [b]); };
  const three = (a: number, b: number, c: number): void => { const x = f[a] >= level, y = f[b] >= level, z = f[c] >= level; if (x === y && y === z) return; const [p, q, s] = x !== y && x !== z ? [a, b, c] : y !== x && y !== z ? [b, a, c] : [c, a, b], m = cut(p, q), n = cut(p, s); link(m, n); link(n, m); };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (i === 0 && j % 12 === 0) yield; const a = j * side + i, up = f[a] >= level; if (up === f[a + 1] >= level && up === f[a + side] >= level && up === f[a + side + 1] >= level) continue;
    if ((i + j) % 2) { three(a, a + 1, a + side + 1); three(a, a + side + 1, a + side); } else { three(a, a + 1, a + side); three(a + 1, a + side + 1, a + side); }
  }
  const seen = new Set<number>(), out: Vec3[][] = [], walk = (from: number): void => { const chain: Vec3[] = []; let k: number | undefined = from; while (k !== undefined && !seen.has(k)) { seen.add(k); chain.push(point.get(k)!); k = next.get(k)!.find((x) => !seen.has(x)); } if (chain.length > 3) out.push(chain); };
  yield; for (const [k, l] of next) if (l.length === 1) walk(k); yield; for (const k of next.keys()) if (!seen.has(k)) { walk(k); yield; }
  return out;
}
