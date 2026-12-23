/** The ground in front of the house: a big grey board with stones cut from card, a street, kerbs, lamp posts. Flat, although the planet is round. */
import { Stuff, type Inst } from '../../contracts';
import { Paper } from '../../kit/paper';
import { rng, type Vec3 } from '../../math';

export const EDGE = 33, NEAR = 111;
const STONE = ['#c3b69c', '#b9ac93', '#cbbfa6', '#b1a48c', '#bfb196'], hex = (c: string, k: number): Vec3 => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) * k) as Vec3;
export function ground(): Paper {
  const p = new Paper(), r = rng(77), lift = (): number => (r() > 0.8 ? 0.02 : 0.007) * r(), flat = (x0: number, z0: number, x1: number, z1: number, y: number): void => { p.piece().face([x0, y + lift(), z1], [x1, y + lift(), z1], [x1, y + lift(), z0], [x0, y + lift(), z0]); };
  p.ink('#a3977f').box(EDGE * 2, 0.4, NEAR - 2.5, 'y', [0, -0.42, (NEAR + 2.5) / 2]); // the board everything is glued to
  p.ink('#8c8273'); for (let x = -EDGE; x < EDGE; x += 11) flat(x + 0.03, 6.6, x + 10.97, 13.2, 0.012); // the street behind the house, in lengths, with a line of dashes
  p.ink('#e6dcc6'); for (let x = -32; x < 32; x += 2.4) flat(x, 9.82, x + 1.3, 9.98, 0.02);
  p.ink('#cfc3aa'); for (const z of [6.35, 13.35]) for (let x = -EDGE; x < EDGE; x += 5.5) p.box(5.44, 0.14, 0.3, 'y', [x + 2.75, 0, z]);
  // the square: rows of stones, no two rows cut alike
  for (let z = 14, row = 0; z < NEAR - 1; row++) { const fine = z > 58 && z < 100, d = z < 21 ? 2.3 : fine ? 1.15 + r() * 0.45 : 2.5 + r() * 0.9; for (let x = -EDGE - r() * 2; x < EDGE;) { const w = fine ? 1.1 + r() * 1.0 : 2.4 + r() * 1.5, a = Math.max(x, -EDGE), b = Math.min(x + w, EDGE); if (b - a > 0.3) { p.ink(hex(STONE[Math.floor(r() * STONE.length)], 0.94 + r() * 0.1)); flat(a + 0.02, z + 0.02, b - 0.02, z + d - 0.02, 0.012 + r() * (fine ? 0.012 : 0.022)); } x += w; } z += d; }
  // where many feet have been
  p.ink('#9c8f78').put([0, 0.036, 23.2], [0, 0, 0], (q) => q.face([-1.5, 0, 2.2], [1.5, 0, 2.2], [1.15, 0, -2.2], [-1.15, 0, -2.2]));
  return p;
}

/** A post with a paper lantern. */
export function post(): Paper {
  const p = new Paper(); p.ink('#4a4640').turn([[0.17, 0], [0.13, 0.35], [0.06, 0.42], [0.05, 4.3]], 8).box(0.62, 0.05, 0.05, '', [0, 4.3, 0]).turn([[0.3, 4.98], [0.05, 5.2], [0, 5.24]], 8, false);
  p.ink('#ffcf8a', Stuff.Light).turn([[0.13, 4.36], [0.24, 4.94]], 8, false); return p;
}
export const POSTS: Inst[] = [[-10.5, 71], [9.4, 66], [-13.5, 52], [12.5, 47], [-12, 33], [12, 30]].map(([x, z], i) => ({ pos: [x, 0, z] as Vec3, glow: 0.55, seed: i / 7 }));
