/**
 * Her room, one of the fifty: 2.7 x 2.8 x 4 m, open at the back (z = 4). Metres of the room: floor y = 0, the window in the
 * wall at z = 0. The window is the same one in 2048.
 */
import { HOME, HOUSE, Stuff } from '../../contracts';
import type { Paper } from '../../kit/paper';
import { rng, type Vec3 } from '../../math';
import { pencil, steps, type P2 } from './sheet';

export const here = (x: number, y: number, z: number): Vec3 => [x, HOME[1] + y, HOUSE.front + z];
/** The opening: from, to, sill, where the arch springs, its crown; the wall is this thick; the bar under the small panes. */
export const WIN = { x0: -0.98, x1: 0.66, y0: 0.92, y1: 2.0, top: 2.12, deep: 0.15, bar: 1.675 };
export const TABLE = { x0: -0.6, x1: 0.92, z0: 0.99, z1: 1.76, y: 0.92 };
export const MID = (WIN.x0 + WIN.x1) / 2;
const HALF = 1.28 + 0.05, HIGH = 2.64, ROUND = (WIN.x1 - WIN.x0) / 2;
/** The upper edge of the opening. */
export const arch = (x: number, inset = 0): number => WIN.y1 - inset + (WIN.top - WIN.y1) * (1 - ((x - MID) / ROUND) ** 2);

/** A wall of thick card with her window cut into it, in two halves that meet in the middle of the window. outer(s) = the outline of its left (0) and right (1) half, from the middle of the lower edge round to the middle of the upper one. */
export function wall(p: Paper, outer: (s: 0 | 1) => P2[], part = 70): void {
  for (const s of [0, 1] as const) { const jamb = s ? WIN.x1 : WIN.x0, top = steps(jamb, MID, 14).map((x): P2 => [x, arch(x)]); p.piece(part).put([0, 0, WIN.deep / 2], [0, 0, 0], (q) => q.cut([...outer(s), ...top.reverse(), [jamb, WIN.y0], [MID, WIN.y0]], WIN.deep)); }
}
/** Frame, bar, two short posts, a deep sill: strips of brown card. */
export function frame(p: Paper, wood = '#8A6A48'): void {
  const t = 0.05, d = 0.06, z = 0.05, { x0, x1, y0, y1, bar } = WIN, post = (x: number, w: number, a: number, b: number, dd = d): void => { p.box(w, b - a, dd, '', [x, a, z]); };
  p.ink(wood, Stuff.Card); post(x0 + t / 2, t, y0, y1 + 0.012); post(x1 - t / 2, t, y0, y1 + 0.012);
  const o = steps(x0, x1, 28), up = o.map((x): P2 => [x, arch(x)]), low = o.map((x): P2 => [MID + (x - MID) * (1 - (2 * t) / (x1 - x0)), arch(x) - t]);
  p.put([0, 0, z], [0, 0, 0], (q) => q.cut([...low, ...up.reverse()], d));
  p.box(x1 - x0 - 2 * t, 0.042, d * 1.15, '', [MID, bar - 0.021, z]); for (const k of [-1, 1]) post(MID + k * 0.235, 0.028, bar + 0.02, arch(MID + k * 0.235) - t + 0.01, d * 0.7);
  p.box(x1 - x0 + 0.17, 0.034, 0.3, '', [MID, y0 - 0.034, 0.1]); p.box(x1 - x0 + 0.09, 0.05, 0.02, '', [MID, y0 - 0.084, WIN.deep + 0.012]);
}
export function table(p: Paper): void {
  const { x0, x1, z0, z1, y } = TABLE, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  p.ink('#bfa688', Stuff.Card).box(w, 0.028, d, '', [cx, y - 0.028, cz]); p.ink('#8d7458', Stuff.Card).box(w - 0.12, 0.07, 0.02, '', [cx, y - 0.1, z0 + 0.06]).box(w - 0.1, y - 0.08, 0.02, '', [cx, 0.05, z1 - 0.05]);
  for (let i = 0; i < 3; i++) { const dx = x0 + 0.1 + ((w - 0.2) * (i + 0.5)) / 3; p.ink('#987e60', Stuff.Card).box((w - 0.2) / 3 - 0.03, 0.17, 0.014, 'z', [dx, y - 0.215, z1 - 0.033]); p.ink('#c99f4e', Stuff.Metal).put([dx, y - 0.13, z1 - 0.026], [Math.PI / 2, 0, 0], (q) => q.turn([[0.008, 0], [0.008, 0.01], [0.015, 0.016], [0.012, 0.025], [0, 0.028]], 12)); }
  for (let i = 0; i < 3; i++) p.ink('#94795b', Stuff.Card).box((w - 0.2) / 3 - 0.03, 0.44, 0.014, 'z', [x0 + 0.1 + ((w - 0.2) * (i + 0.5)) / 3, 0.18, z1 - 0.033]); // and three doors under them
  p.ink('#8d7458', Stuff.Card);
  for (const x of [x0 + 0.06, x1 - 0.06]) for (const z of [z0 + 0.06, z1 - 0.06]) p.box(0.05, y - 0.028, 0.05, '', [x, 0, z]);
}
/** Everything that stands still. */
export function room(p: Paper): void {
  const depth = HOUSE.open - HOUSE.front - 0.012, r = rng(12), t = 0.05, H = HIGH + t;
  p.ink('#cdbb9c', Stuff.Paper); wall(p, (s) => { const x = (HALF - t) * (s ? 1 : -1); return [[MID, 0], [x, 0], [x, H - t], [MID, H - t]]; });
  for (const s of [-1, 1]) p.box(t, H - t, depth, '', [s * (HALF - t / 2), 0, depth / 2]);
  p.ink('#8f6f56').box(2 * HALF, 0.03, depth, '', [0, 0, depth / 2]).ink('#c9bca2').box(2 * HALF, t, depth, '', [0, H - t, depth / 2]);
  p.piece(80); frame(p);
  // a skirting board, a rod for the curtains, and the lines somebody drew to know where the window goes
  p.ink('#8A6A48', Stuff.Card).box(2 * (HALF - t), 0.09, 0.014, '', [0, 0.03, WIN.deep + 0.008]); p.ink('#a8854f', Stuff.Card).wire([[-1.24, 2.225, 0.215], [0.93, 2.225, 0.215]], 0.0085, 8);
  for (const x of [-1.24, 0.93]) p.put([x, 2.225, 0.215], [0, 0, 0], (q) => q.turn([[0, -0.02], [0.014, -0.014], [0.02, 0], [0.014, 0.014], [0, 0.02]], 10));
  // the drawing of 2026, pinned up next to the window: a round world in wax crayon, a house on top of it
  p.ink('#f6efdf').put([1.04, 1.36, WIN.deep + 0.004], [0, 0, -0.04], (q) => {
    const o = { r, wide: 0.0064, dark: 0.9, up: 0.0062, gap: 0.03, ends: 0.02 }, draw = (l: P2[]): void => pencil(q, l, o), ball = (x: number, y: number, k: number, n = 30): P2[] => steps(0, 6.2832, n).slice(0, -1).map((a): P2 => [x + Math.cos(a) * k, y + Math.sin(a) * k]), wax = (z: number, ink: string, l: P2[]): void => { q.ink(ink).put([0, 0, z], [0, 0, 0], (k) => k.cut(l, 0.001)); };
    q.sheet(0.29, 0.27, 0.0016); wax(0.0022, '#8db2cb', ball(0, 0.095, 0.08)); wax(0.0034, '#87a35f', [[-0.064, 0.112], [-0.04, 0.147], [0.002, 0.152], [0.006, 0.124], [-0.022, 0.108], [-0.03, 0.074], [-0.056, 0.08]]); wax(0.0034, '#87a35f', [[0.016, 0.084], [0.048, 0.106], [0.062, 0.076], [0.036, 0.042], [0.01, 0.05]]); wax(0.0034, '#d9694a', [[-0.046, 0.212], [0.046, 0.212], [0, 0.25]]); wax(0.0022, '#ecb04a', ball(-0.104, 0.212, 0.02, 18));
    draw(steps(1.12, 7.1, 60).map((a): P2 => [Math.cos(a) * 0.081, 0.095 + Math.sin(a) * 0.081])); draw([[-0.032, 0.17], [-0.033, 0.212], [0.033, 0.213], [0.032, 0.17]]); draw([[-0.047, 0.21], [0, 0.252], [0.047, 0.211]]);
    q.ink('#c99f4e', Stuff.Metal).put([-0.004, 0.258, 0.001], [Math.PI / 2, 0, 0], (k) => k.turn([[0.006, 0], [0.004, 0.004], [0, 0.005]], 10));
  });
  const z = WIN.deep, lead = (l: P2[], dark = 0.3): void => { p.put([0, 0, z], [0, 0, 0], (q) => pencil(q, l, { r, wide: 0.0034, dark, gap: 0.22, paper: [0.7, 0.63, 0.52], up: 0.0015, cell: 0.008, ends: 0.05 })); };
  lead([[WIN.x0 - 0.02, WIN.y0 - 0.3], [WIN.x0 - 0.02, 2.52]]); lead([[WIN.x1 + 0.02, WIN.y0 - 0.22], [WIN.x1 + 0.02, 2.44]]); lead([[-1.27, WIN.top + 0.015], [1.24, WIN.top + 0.008]], 0.24);
}
/** The pleats of a curtain: a sheet of thin paper, pushed together. Its lower hem lies on y = 0. */
export function curtain(p: Paper, wide: number, high: number, folds: number, seed: number): void {
  const r = rng(seed), a = Array.from({ length: 5 }, () => r() * 6.28), deep = (x: number, y: number): number => { const u = (x / wide) * folds * 6.283; return (0.03 + 0.012 * Math.sin(u * 0.31 + a[0])) * Math.sin(u + 0.7 * Math.sin(u * 0.5 + a[1]) + 0.35 * Math.sin((y / high) * 3 + a[2])) * (1 - 0.25 * (y / high)); };
  p.sheet(wide, high, 0.0016, ([x, y, z]) => { const s = x + wide / 2, k = 1 + 0.10 * (1 - y / high) * Math.sin(a[3] + (s / wide) * 5); return [s * k, y, z + deep(s, y)]; }, [Math.round(folds * 14), 8]);
}
