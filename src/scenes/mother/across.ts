/**
 * The other side of the street, as she sees it from her window: your house, its one lit window, and its two neighbours,
 * dark against the evening. Room metres of your kitchen (floor y = 0); the kitchen, its window and its frame belong to the scene kitchen.
 */
import { Stuff, WINDOW } from '../../contracts';
import type { Paper } from '../../kit/paper';
import { clamp, mix3, mul, rng, smooth, type Vec3 } from '../../math';
import { pencil, type P2 } from './sheet';

/** The kitchen's window, and the place where the red thread leaves it (the same numbers as in kitchen/places.ts). */
export const SASH = { x: 0.8, y0: 0.888, y1: 2.215 }, LEAVES: Vec3 = [0.6, 1.58, WINDOW];
const Z = WINDOW + 0.185, T = 0.05, LOW = -5.2;

export function across(p: Paper): void {
  const r = rng(41), at = (z: number, f: () => void): void => { p.put([0, 0, z], [0, 0, 0], f); };
  const pane = (x: number, y: number, w: number, h: number, bars = 1): void => {
    p.ink('#24242b', Stuff.Card).box(w, h, 0.012, 'z', [x, y, Z + T / 2 + 0.004]); p.ink('#8f8a82', Stuff.Card);
    for (const s of [-1, 1]) p.box(0.055, h + 0.05, 0.05, 'z', [x + (s * w) / 2, y - 0.025, Z + T / 2 + 0.02]); for (const s of [0, 1]) p.box(w, 0.055, 0.05, 'z', [x, y + s * h - 0.0275, Z + T / 2 + 0.02]);
    p.box(w + 0.2, 0.04, 0.13, 'z', [x, y - 0.065, Z + T / 2 + 0.06]); for (let i = 1; i <= bars; i++) p.box(0.032, h, 0.03, 'z', [x - w / 2 + (w * i) / (bars + 1), y, Z + T / 2 + 0.018]); p.box(w, 0.032, 0.03, 'z', [x, y + h * 0.62, Z + T / 2 + 0.018]);
  };
  /** Boards or stones, as somebody would mark them with a ruler and then lose patience. */
  const rows = (x0: number, x1: number, y0: number, y1: number, d: number, hole = false): void => at(Z + T / 2, () => { for (let y = y0; y < y1; y += d) { const cut = hole && y > SASH.y0 - 0.12 && y < SASH.y1 + 0.1 ? [[x0, -1.62], [1.62, x1]] : [[x0, x1]]; for (const [a, b] of cut) { const s = a + r() * 0.5, e = b - r() * 0.7; if (e > s + 0.3) pencil(p, [[s, y], [e, y + (r() - 0.5) * 0.02]], { r, wide: 0.011, dark: 0.42, cell: 0.07, wander: 0.005, gap: 0.16, ends: 0.04, up: 0.003, paper: [0.5, 0.53, 0.58] }); } } });
  /** A gable roof seen from the front: two slabs that lean on each other and stand out over the wall. */
  const gable = (x: number, half: number, eaves: number, top: number, tone: string): void => { const a = Math.atan2(top - eaves, half), l = Math.hypot(half, top - eaves) + 0.26; p.ink(tone, Stuff.Card); for (const s of [-1, 1]) p.put([x, top + 0.075, Z - 0.42], [0, 0, -s * a], (q) => q.box(l, 0.075, 1.1, '', [(s * l) / 2, 0, 0])); };
  const chimney = (x: number, y: number, h: number, tone: string): void => { p.ink(tone, Stuff.Card).box(0.34, h, 0.3, '', [x, y, Z - 0.6]).box(0.42, 0.07, 0.38, '', [x, y + h, Z - 0.6]); };

  // yours: the shape a child draws when it draws a house
  const half: P2[] = [[0, LOW], [2.46, LOW], [2.46, 2.86], [0, 3.62], [0, SASH.y1], [SASH.x, SASH.y1], [SASH.x, SASH.y0], [0, SASH.y0]];
  p.ink('#8b94a4'); at(Z, () => { p.piece(20).cut(half, T); p.piece(20).cut(half.map(([x, y]): P2 => [-x, y]).reverse(), T); }); // one sheet, so both halves are one piece
  p.piece(40);
  for (const s of [-1, 1]) p.ink('#79818f').box(0.12, 2.86 - LOW, 0.05, 'z', [s * 2.4, LOW, Z + T / 2 + 0.02]);
  p.ink('#6d727e', Stuff.Card).box(4.92, 0.075, 0.09, 'z', [0, -0.16, Z + T / 2 + 0.04]).box(4.92, 0.075, 0.09, 'z', [0, 2.74, Z + T / 2 + 0.04]);
  rows(-2.3, 2.3, LOW + 0.5, 2.8, 0.31, true); gable(0, 2.46, 2.86, 3.62, '#4e505c'); chimney(1.25, 3.1, 1.05, '#6c6a72'); pane(-1.2, -2.1, 0.86, 1.25); pane(1.2, -2.1, 0.86, 1.25);
  // the one on the left is lower: over its roof the evening comes in
  p.ink('#7d8492').box(3.9, 1.05 - LOW, T, '', [-4.62, LOW, Z - 0.12]); rows(-6.5, -2.7, LOW + 0.3, 0.95, 0.42); p.ink('#474a56', Stuff.Card).put([-4.62, 1.01, Z - 0.05], [-1.05, 0, 0], (q) => q.box(4.1, 1.5, 0.06));
  chimney(-5.7, 1.1, 1.3, '#66666f'); for (const x of [-5.7, -4.5, -3.35]) { pane(x, -0.45, 0.72, 1.1); pane(x, -2.9, 0.72, 1.1); }
  // the one on the right has a flat roof and a water tank
  p.ink('#878798').box(4.0, 4.5 - LOW, T, '', [4.95, LOW, Z - 0.1]); p.ink('#5c5d69', Stuff.Card).box(4.16, 0.16, 0.3, '', [4.95, 4.5, Z - 0.05]); rows(3.0, 6.8, LOW + 0.2, 4.3, 0.5);
  for (const x of [3.6, 4.9, 6.2]) for (const y of [-2.7, 0.15, 2.85]) pane(x, y, 0.78, 1.2);
  p.ink('#474a56', Stuff.Card).put([5.2, 4.66, Z - 0.7], [0, 0, 0], (q) => { q.turn([[0.5, 0.35], [0.5, 1.15], [0.52, 1.15], [0, 1.5]], 12, false); for (const [x, z] of [[-0.36, -0.36], [0.36, -0.36], [0.36, 0.36], [-0.36, 0.36]]) q.box(0.05, 0.36, 0.05, '', [x, 0, z]); });
}

/** The evening itself: a painted card far behind the roofs, brightest low on the left, where the sun has just gone, and torn paper for clouds. */
export function evening(p: Paper): void {
  const r = rng(6), z = -17, stops: [number, Vec3][] = [[-14, [0.62, 0.42, 0.36]], [0, [0.99, 0.74, 0.5]], [3.2, [1, 0.8, 0.55]], [5.4, [0.97, 0.69, 0.5]], [8, [0.8, 0.58, 0.54]], [12, [0.56, 0.47, 0.55]], [20, [0.36, 0.36, 0.5]], [30, [0.26, 0.28, 0.42]]];
  const tone = (x: number, y: number): Vec3 => { let i = 0; while (i < stops.length - 2 && stops[i + 1][0] < y) i++; const [a, c] = stops[i], [b, d] = stops[i + 1], k = 1 - 0.3 * smooth(-16, 26, x); return mul(mix3(c, d, clamp((y - a) / (b - a), 0, 1)), k); };
  const nx = 30, ny = 150, at = (i: number, j: number): Vec3 => [-46 + (92 * i) / nx, -14 + (44 * j) / ny, z]; p.piece();
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = at(i, j), b = at(i + 1, j + 1); p.ink(tone((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), Stuff.Light); const v = [a, at(i + 1, j), b, at(i, j + 1)].map((q) => p['vert'](q, [0, 0, 1], 0, q[0], q[1], 0, 0)); p['idx'].push(v[0], v[1], v[2], v[0], v[2], v[3]); }
  for (const [x, y, w, h, d] of [[-7.5, 6.6, 15, 0.75, 0], [4.5, 8.1, 19, 1.0, 0.5], [-13, 10.2, 17, 1.2, 0.9], [9.5, 5.5, 11, 0.5, 0.2], [-1, 11.6, 24, 1.3, 1.3]]) {
    const n = 34, up: P2[] = [], low: P2[] = []; for (let i = 0; i <= n; i++) { const u = i / n, fat = Math.sin(Math.PI * u) ** 0.7; up.push([(u - 0.5) * w, h * fat * (0.45 + 0.55 * r()) + 0.02]); low.push([(u - 0.5) * w, -h * 0.32 * fat * (0.6 + 0.4 * r())]); }
    p.ink(mul(tone(x, y + 2.2), 0.9 - d * 0.06), Stuff.Light).put([x, y, z + 1.6 - d], [0, 0, 0], (q) => q.cut([...low, ...up.reverse()], 0.05));
  }
}
