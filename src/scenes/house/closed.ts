/** The same house in 2048: closed again, white like the rest of the city, and somebody alone behind each of its fifty windows. Only ever seen from far away. */
import { HOUSE, Stuff } from '../../contracts';
import type { Paper } from '../../kit/paper';
import { BACK } from './plan';

export function closed(p: Paper): void {
  const top = HOUSE.h * HOUSE.high, side = (HOUSE.w * HOUSE.wide) / 2 + 0.2, z0 = BACK - 0.06, z1 = HOUSE.open, z = (z0 + z1) / 2, WHITE = '#f3f3f1';
  p.ink(WHITE).box(side * 2, top, z1 - z0, 'yY', [0, 0, z]).put([0, 0, z], [0, 0, 0], (q) => q.cut([[-side, top], [side, top], [0, top + 3.05]], z1 - z0 - 0.01));
  for (const s of [-1, 1]) { const run = side + 0.5, a = Math.atan2(3.05, side); p.put([0, top + 3.1, z], [0, 0, -s * a], (q) => q.box(run / Math.cos(a), 0.2, z1 - z0 + 0.7, '', [(s * run) / Math.cos(a) / 2, 0, 0])); }
  p.box(0.9, 2.6, 0.8, 'y', [3.7, top + 0.9, z - 0.4]).box(HOUSE.w, 0.12, 0.7, '', [0, 2.35, z1 + 0.35]);
  for (let f = 0; f < HOUSE.high; f++) {
    p.ink(WHITE).box(side * 2 + 0.16, 0.12, 0.1, 'z', [0, f * HOUSE.h - 0.12, z1 + 0.05]);
    for (let c = 0; c < HOUSE.wide; c++) for (const s of [1, -1]) { // front and back
      const x = (c - 2) * HOUSE.w, y = f * HOUSE.h + 0.9, at = s > 0 ? z1 + 0.012 : z0 - 0.012, w = 0.56; if (!f && c === 2 && s > 0) continue;
      p.ink('#ffd79a', Stuff.Light).piece().face([x - s * w, y, at], [x + s * w, y, at], [x + s * w, y + 1.36, at], [x - s * w, y + 1.36, at]); if (s > 0) p.ink(WHITE).box(1.4, 0.09, 0.2, 'z', [x, y - 0.09, z1 + 0.1]).box(0.05, 1.36, 0.05, 'zyY', [x, y, z1 + 0.03]);
    }
  }
  p.ink('#ffd79a', Stuff.Light).piece().face([-0.5, 0, z1 + 0.012], [0.5, 0, z1 + 0.012], [0.5, 2.1, z1 + 0.012], [-0.5, 2.1, z1 + 0.012]);
}
