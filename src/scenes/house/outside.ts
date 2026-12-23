/** Round the house: the roof with its open attic, the chimney and its paper smoke, washing between the wall and the tree. World metres. */
import { HOUSE, Stuff } from '../../contracts';
import type { Paper } from '../../kit/paper';
import { rng, type Vec3 } from '../../math';
import { BACK } from './plan';

const SIDE = (HOUSE.w * HOUSE.wide) / 2 + 0.2, TOP = HOUSE.h * HOUSE.high, OPEN = HOUSE.open, RIDGE = TOP + 3.05, EAVE = SIDE + 0.5;
const disc = (x: number, y: number, r: number, n = 14, wob = 0, seed = 1): [number, number][] => { const q = rng(seed); return Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, k = r * (1 - wob * q()); return [x + Math.cos(a) * k, y + Math.sin(a) * k]; }); };

export function roof(p: Paper): void {
  const t = 0.17, z1 = OPEN + 0.32, z0 = BACK - 0.35, low = TOP - 0.02;
  for (const s of [-1, 1]) { // two sheets of card, leaning on each other; folded, cut, glued
    const a: Vec3 = [s * EAVE, low - (0.5 * (RIDGE - low)) / SIDE, 0], l = Math.hypot(EAVE, RIDGE - a[1]), nx = (s * (RIDGE - a[1])) / l * t, ny = (EAVE / l) * t, at = (x: number, y: number, z: number): Vec3 => [x, y, z], f = (q: Vec3[]): void => { s > 0 ? p.face(q[0], q[1], q[2], q[3], 0, [6, 1]) : p.face(q[1], q[0], q[3], q[2], 0, [6, 1]); };
    p.piece().ink('#b98d66'); f([at(a[0], a[1], z0), at(0, RIDGE, z0), at(0, RIDGE, z1), at(a[0], a[1], z1)]); // under it
    p.ink('#8c6f5c'); f([at(a[0] + nx, a[1] + ny, z1), at(0, RIDGE + t * 1.08, z1), at(0, RIDGE + t * 1.08, z0), at(a[0] + nx, a[1] + ny, z0)]);
    p.ink('#f0e9dc'); const e = [at(a[0], a[1], z1), at(0, RIDGE, z1), at(0, RIDGE + t * 1.08, z1), at(a[0] + nx, a[1] + ny, z1)]; s > 0 ? p.face(e[1], e[0], e[3], e[2], 1, [10, 1]) : p.face(e[0], e[1], e[2], e[3], 1, [10, 1]);
    p.ink('#a5835c'); const n = 46; for (let i = 0; i < n; i++) { const q = (k: number): [number, number] => { const u = k / n, o = (k % 2 ? 0.2 : 0.8) * t; return [a[0] * (1 - u) + (nx / t) * o, a[1] + (RIDGE - a[1]) * u + (ny / t) * o]; }, [x0, y0] = q(i), [x1, y1] = q(i + 1), w = 0.013, m = Math.hypot(x1 - x0, y1 - y0), u = (-(y1 - y0) / m) * w, v = ((x1 - x0) / m) * w; p.face([x0 - u, y0 - v, z1 + 0.004], [x1 - u, y1 - v, z1 + 0.004], [x1 + u, y1 + v, z1 + 0.004], [x0 + u, y0 + v, z1 + 0.004]); }
  }
  // the attic: nobody lives there, everything is kept there
  p.piece().ink('#a98660').cut([[-SIDE, TOP], [SIDE, TOP], [0, RIDGE - 0.02]], 0.02); p.put([0, 0, BACK - 0.02], [0, 0, 0], (q) => { q.ink('#c9ad84').cut([[-SIDE, TOP], [SIDE, TOP], [0, RIDGE - 0.02]], 0.02); q.ink('#8a6b4c'); for (let i = -6; i <= 6; i++) { const h = (1 - Math.abs(i * 0.98) / SIDE) * (RIDGE - TOP); q.face([i * 0.98 - 0.015, TOP, 0.012], [i * 0.98 + 0.015, TOP, 0.012], [i * 0.98 + 0.015, TOP + h, 0.012], [i * 0.98 - 0.015, TOP + h, 0.012]); } });
  p.put([0, 0, BACK], [0, 0, 0], (q) => { q.ink('#efe3cb').cut(disc(-1.55, TOP + 1.35, 0.44, 18), 0.03).ink('#ffdca0', Stuff.Light).cut(disc(-1.55, TOP + 1.35, 0.36, 18), 0.05).ink('#efe3cb').box(0.05, 0.74, 0.05, 'z', [-1.55, TOP + 0.98, 0.03]).box(0.74, 0.05, 0.05, 'z', [-1.55, TOP + 1.325, 0.03]); });
  const z = OPEN - 0.55; p.ink('#8a6547').box(0.16, RIDGE - TOP - 0.05, 0.16, 'y', [0, TOP, z]).box(5.6, 0.13, 0.13, '', [0, TOP + 1.62, z]); for (const s of [-1, 1]) p.put([s * 0.06, TOP + 0.55, z - 0.02], [0, 0, -s * 0.92], (q) => q.box(0.12, 1.75, 0.1));
  const box = (x: number, y: number, w: number, h: number, dz: number, c: string): void => { p.ink(c).box(w, h, 0.5, '', [x, TOP + y, z + dz]).ink('#e2c493').box(0.09, h + 0.004, 0.504, 'y', [x, TOP + y, z + dz]); };
  box(1.35, 0, 0.75, 0.5, -0.1, '#c9a06b'); box(2.2, 0, 0.62, 0.44, 0.1, '#bd9159'); box(1.62, 0.5, 0.6, 0.4, -0.1, '#c9a06b'); box(-3.7, 0, 0.7, 0.46, 0, '#c9a06b'); box(4.1, 0, 0.55, 0.36, 0.1, '#c9a06b');
  p.ink('#6f8ca3').box(0.8, 0.5, 0.42, '', [-2.6, TOP, z]).ink('#d8b26a').box(0.82, 0.05, 0.44, '', [-2.6, TOP + 0.3, z]); // a trunk, a birdcage without a bird, a chair with three legs
  p.ink('#7e9470').put([-0.75, TOP, z], [0, 0.5, 0], (q) => q.box(0.42, 0.04, 0.4, '', [0, 0.44, 0]).box(0.42, 0.55, 0.04, '', [0, 0.46, -0.19]).box(0.05, 0.44, 0.05, '', [-0.17, 0, 0.16]).box(0.05, 0.44, 0.05, '', [0.17, 0, -0.16]).box(0.05, 0.44, 0.05, '', [-0.17, 0, -0.16]));
  p.ink('#b98d4f'); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; p.wire([[3.2 + Math.cos(a) * 0.2, TOP, z + 0.1 + Math.sin(a) * 0.2], [3.2 + Math.cos(a) * 0.2, TOP + 0.4, z + 0.1 + Math.sin(a) * 0.2], [3.2, TOP + 0.62, z + 0.1]], 0.012, 3); }
  // chimney, and the cat that is always up there
  p.ink('#b9917c').box(0.85, 2.95, 0.8, 'y', [3.6, TOP, OPEN - 1.1]).ink('#f0e9dc').box(1.02, 0.16, 0.96, '', [3.6, TOP + 2.95, OPEN - 1.1]).ink('#a27a66'); for (let j = -3; j < 7; j++) for (let i = 0; i < 2; i++) { const x = 3.22 + i * 0.42 + (j % 2) * 0.2; if (x < 3.8) p.face([x, TOP + 1.05 + j * 0.27, OPEN - 0.695], [x + 0.33, TOP + 1.05 + j * 0.27, OPEN - 0.695], [x + 0.33, TOP + 1.2 + j * 0.27, OPEN - 0.695], [x, TOP + 1.2 + j * 0.27, OPEN - 0.695]); }
  const cx = -3.3, cy = RIDGE + t - (Math.abs(cx) / EAVE) * (RIDGE - low + 0.23) + 0.06; p.ink('#e0a24c').put([cx, cy, OPEN - 0.15], [0, 0, 0.36], (q) => q.cut([[-0.3, 0], [0.24, 0], [0.27, 0.2], [0.17, 0.46], [0.22, 0.62], [0.24, 0.82], [0.13, 0.74], [0.03, 0.74], [-0.07, 0.83], [-0.07, 0.6], [-0.18, 0.36], [-0.32, 0.2]], 0.08).cut([[-0.28, 0], [-0.24, 0.1], [-0.5, 0.05], [-0.68, 0.16], [-0.72, 0.34], [-0.8, 0.34], [-0.78, 0.1], [-0.56, -0.04]], 0.06)); // on the sunny side
}

/** A tree as model makers cut them: sheets of green card stuck into each other. */
export function tree(p: Paper, x: number, z: number, h: number, seed: number, greens = ['#7e9470', '#92a582', '#6b8266', '#a5b48f']): void {
  const r = rng(seed), k = h / 8; p.ink('#8a6547').put([x, 0, z], [0, 0.5, 0], (q) => { q.cut([[-0.24 * k, 0], [0.24 * k, 0], [0.12 * k, h * 0.6], [-0.12 * k, h * 0.6]], 0.08 * k); q.put([0, 0, 0], [0, Math.PI / 2, 0], (w) => w.cut([[-0.24 * k, 0], [0.24 * k, 0], [0.12 * k, h * 0.6], [-0.12 * k, h * 0.6]], 0.08 * k)); });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI, y = h * (0.56 + 0.24 * r()), s = k * (1.25 + r() * 0.6); p.ink(greens[i % greens.length]).put([x + (r() - 0.5) * 1.5 * k, y, z + (r() - 0.5) * 0.8 * k], [0, a * 0.55 - 0.75, 0], (q) => q.cut(disc(0, 0, s, 30, 0.045, seed * 9 + i), 0.05 * k)); }
}

/** What the wind moves: smoke (a_part 1 to 9) and the washing (10 and more, each hung at the height LINE has at its x). */
const FROM: Vec3 = [-SIDE, 9.35, OPEN - 0.5], TO: Vec3 = [-13.1, 8.2, OPEN - 0.9];
const rope = (u: number): Vec3 => [FROM[0] + (TO[0] - FROM[0]) * u, FROM[1] + (TO[1] - FROM[1]) * u - 0.62 * 4 * u * (1 - u), FROM[2] + (TO[2] - FROM[2]) * u];
export function wind(p: Paper): void {
  for (let i = 0; i < 9; i++) { const u = i / 8, x = 3.6 + 4.6 * u ** 1.35 + 0.22 * Math.sin(u * 9), y = TOP + 3.32 + 1.15 * u ** 0.7; p.piece(i).ink(i % 2 ? '#fbf6ea' : '#efe8da').put([0, 0, OPEN - 1.0 + (i % 3) * 0.12], [0, 0, 0], (q) => q.cut(disc(x, y, 0.2 + 0.42 * u, 22, 0.05, i + 3), 0.05)); }
  const shirt = (k: number): [number, number][] => [[-0.26 * k, -0.78 * k], [0.26 * k, -0.78 * k], [0.25 * k, -0.28 * k], [0.46 * k, -0.4 * k], [0.52 * k, -0.2 * k], [0.24 * k, 0], [-0.24 * k, 0], [-0.52 * k, -0.2 * k], [-0.46 * k, -0.4 * k], [-0.25 * k, -0.28 * k]];
  const trousers = (k: number): [number, number][] => [[-0.25 * k, 0], [-0.3 * k, -1.0 * k], [-0.07 * k, -1.0 * k], [0, -0.35 * k], [0.07 * k, -1.0 * k], [0.3 * k, -1.0 * k], [0.25 * k, 0]], sheet = (w: number, h: number): [number, number][] => [[-w, 0], [-w, -h], [w, -h * 1.03], [w, 0]], sock = (k: number): [number, number][] => [[-0.08 * k, 0], [-0.08 * k, -0.34 * k], [0.16 * k, -0.42 * k], [0.18 * k, -0.28 * k], [0.08 * k, -0.24 * k], [0.08 * k, 0]];
  const wash: [number, string, [number, number][]][] = [[0.09, '#f6f0e2', shirt(1.05)], [0.235, '#6f8ca3', trousers(1.05)], [0.37, '#e6b84a', shirt(0.62)], [0.445, '#c98f80', sock(1.1)], [0.485, '#c98f80', sock(1.1)], [0.6, '#f6f0e2', sheet(0.62, 1.15)], [0.735, '#7e9470', shirt(0.95)], [0.85, '#efe3cb', trousers(0.66)], [0.93, '#a3b8c4', shirt(0.5)]];
  wash.forEach(([u, c, o], i) => { const at = rope(u); p.piece(10 + i).ink(c).put(at, [0, 0, 0.02 * (i % 3) - 0.02], (q) => q.cut(o, 0.025)); p.piece(10 + i).ink('#8a6547').box(0.035, 0.11, 0.05, '', [at[0] - 0.12, at[1] - 0.05, at[2]]); });
  p.piece(29).ink('#efe3cb').wire(Array.from({ length: 13 }, (_, i) => rope(i / 12)), 0.018, 4);
}
export const WIND = `
void act(inout vec3 p, inout vec3 n, inout One i) {
  int part = int(a_part + 0.5); float t = uTick;
  if (part < 10) { float u = float(part) / 9.0; p.x += u * 0.35 * sin(t * 0.9 - u * 5.0); p.y += u * 0.16 * sin(t * 1.3 - u * 7.0 + 1.0); }
  else if (part < 29) { float u = (p.x + ${SIDE.toFixed(3)}) / ${(TO[0] + SIDE).toFixed(3)}, y = ${FROM[1].toFixed(3)} + ${(TO[1] - FROM[1]).toFixed(3)} * u - 2.48 * u * (1.0 - u), h = y - p.y, a = 0.20 * sin(t * 1.7 + float(part) * 1.3) + 0.10 * sin(t * 2.9 + p.x * 2.0) + 0.10; p.z += h * a; p.x -= h * 0.05 * sin(t * 1.7 + float(part)); n = normalize(n + vec3(0.0, a, 0.0)); }
}`;

/** The two trees and what leans on the wall. */
export function garden(p: Paper): void {
  tree(p, -14.5, OPEN - 1.5, 10.8, 4); tree(p, -10.9, OPEN - 7.5, 6.0, 8, ['#a5b48f', '#b9c4a4', '#8da27c', '#a5b48f']); tree(p, 10.8, OPEN - 2.2, 7.4, 6);
  p.put([-8.0, 0, OPEN - 0.4], [0, 0, 0.06], (q) => { q.ink('#4a4640'); for (const x of [-0.52, 0.52]) q.put([x, 0.38, 0], [Math.PI / 2, 0, 0], (w) => w.turn([[0.38, -0.02], [0.38, 0.02], [0.325, 0.02], [0.325, -0.02], [0.38, -0.02]], 16, false)); q.ink('#d69a3a'); for (const [a, b] of [[[-0.52, 0.38], [-0.22, 0.88]], [[-0.22, 0.88], [0.34, 0.94]], [[0.34, 0.94], [-0.08, 0.37]], [[-0.08, 0.37], [-0.52, 0.38]], [[-0.08, 0.37], [-0.26, 1.03]], [[0.52, 0.38], [0.32, 1.1]]]) q.wire([[a[0], a[1], 0], [b[0], b[1], 0]], 0.028, 4); q.ink('#5b4a3c').box(0.28, 0.06, 0.12, '', [-0.27, 1.02, 0]).box(0.06, 0.06, 0.42, '', [0.3, 1.1, 0]); });
}
