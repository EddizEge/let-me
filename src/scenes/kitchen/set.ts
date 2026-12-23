/** What stands still in both kitchens: room, window, table, a cupboard and a shelf. One mesh, room metres. */
import { ROOM, Stuff, WINDOW } from '../../contracts';
import { Paper, type Mesh } from '../../kit/paper';
import { type Vec3 } from '../../math';
import { HOOK, SASH, YEAR_AT } from './places';

export const TABLE = { x: 0.69, back: -0.38, front: 0.452, top: ROOM.table };
const L = ROOM.left, W = ROOM.right - ROOM.left, H = ROOM.height, B = ROOM.back, F = WINDOW, D = F - B, MID = (F + B) / 2;
const WALL = '#6b6558', WALL2 = '#706a5d', WOOD = '#8f7350', KRAFT = '#c9a06b';

/** Floor, walls, ceiling and the wall with the window behind us. They only catch light: the dusk of the street has to get in through all of it. */
export function shell(gl: WebGL2RenderingContext): Mesh {
  const p = new Paper();
  // floor: boards of card, no two alike
  const tones = ['#5d4a36', '#665139', '#594733', '#6a553d', '#604c37'], n = 9;
  for (let i = 0; i < n; i++) p.ink(tones[(i * 3) % 5], Stuff.Card).box(W / n - 0.004, 0.02, D, 'y', [L + (i + 0.5) * (W / n), -0.02, MID]);
  // walls: big sheets, glued edge to edge
  for (let i = 0; i < 3; i++) p.ink(i % 2 ? WALL : WALL2).box(W / 3, H, 0.03, 'yYz', [L + (i + 0.5) * (W / 3), 0, B - 0.015]);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) p.ink(i % 2 ? WALL2 : WALL).box(0.03, H, D / 4, s < 0 ? 'xyY' : 'XyY', [s * (W / 2 + 0.015), 0, B + (i + 0.5) * (D / 4)]);
  p.ink('#4d4a44').box(W, 0.03, D, 'Y', [0, H, MID]);
  p.ink(WOOD, Stuff.Card).box(W, 0.085, 0.022, 'yz', [0, 0, B + 0.011]); // skirting
  for (const s of [-1, 1]) p.box(0.022, 0.085, D, 'y', [s * (W / 2 - 0.011), 0, MID]);

  // the wall behind us and its window: the camera leaves through it
  const s = SASH, z = F + 0.08, wood = '#8a6a48';
  p.ink(WALL, Stuff.Paper).box(W, s.sill, 0.16, '', [0, 0, z]).box(W, H - s.top, 0.16, '', [0, s.top, z]).box(s.left - L, s.top - s.sill, 0.16, 'yY', [(L + s.left) / 2, s.sill, z]).box(ROOM.right - s.right, s.top - s.sill, 0.16, 'yY', [(ROOM.right + s.right) / 2, s.sill, z]);
  const w = s.right - s.left, h = s.top - s.sill, t = 0.05;
  p.ink(wood, Stuff.Card).box(w + 0.16, 0.03, 0.3, '', [0, s.sill - 0.012, z]);
  for (const k of [-1, 1]) p.box(t, h, s.deep + 0.05, 'yY', [k * (w / 2 - t / 2), s.sill, z]);
  p.box(w, t, s.deep + 0.05, '', [0, s.top - t, z]);
  for (const k of [-1, 1]) p.put([k * (w / 2 - t), s.sill + 0.02, F + 0.2], [0, k * 1.42, 0], (q) => { // two casements, open to the street
    const cw = w / 2 - t, c = -k * (cw / 2), bar = 0.042, top = h - t - 0.03;
    q.ink('#93734f', Stuff.Card).box(bar, top, 0.03, '', [-k * (bar / 2), 0, 0]).box(bar, top, 0.03, '', [-k * (cw - bar / 2), 0, 0]).box(cw - bar * 2, bar, 0.03, '', [c, 0, 0]).box(cw - bar * 2, bar, 0.03, '', [c, top - bar, 0]).box(cw - bar * 2, 0.028, 0.024, '', [c, top * 0.56, 0]);
  });
  return p.mesh(gl);
}

/** What stands and hangs in the room and never moves. */
export function furniture(gl: WebGL2RenderingContext): Mesh {
  const p = new Paper();
  p.ink('#c9a96a', Stuff.Metal).put([0, H - 0.024, 0], [0, 0, 0], (q) => q.turn([[0.012, 0], [0.05, 0.008], [0.055, 0.024]], 14)); // where the lamp hangs from

  // the hook, brass on a small round plate
  p.ink('#c9a96a', Stuff.Metal).put([HOOK[0], HOOK[1], B], [Math.PI / 2, 0, 0], (q) => q.turn([[0.024, 0], [0.024, 0.004], [0.018, 0.008], [0, 0.009]], 14));
  p.wire([[0, 0.004, 0], [0, 0.002, 0.024], [0, -0.012, 0.038], [0, -0.026, 0.036], [0, -0.033, 0.026], [0, -0.028, 0.016]].map((q) => [HOOK[0] + q[0], HOOK[1] + q[1], B + q[2]] as Vec3), 0.0042, 7);

  // the table: top with a folded edge, apron, four legs
  const tx = TABLE.x * 2, tz = TABLE.front - TABLE.back, tm = (TABLE.front + TABLE.back) / 2;
  p.ink(KRAFT, Stuff.Card).box(tx, 0.03, tz, '', [0, TABLE.top - 0.03, tm]);
  p.ink('#bd9560', Stuff.Card).box(tx - 0.05, 0.062, 0.012, 'z', [0, TABLE.top - 0.092, YEAR_AT[2] - 0.022]).box(tx - 0.05, 0.062, 0.012, '', [0, TABLE.top - 0.092, TABLE.back + 0.022]);
  for (const s of [-1, 1]) p.box(0.012, 0.062, tz - 0.06, '', [s * (TABLE.x - 0.028), TABLE.top - 0.092, tm]);
  for (const s of [-1, 1]) for (const z of [TABLE.back + 0.05, TABLE.front - 0.05]) p.ink('#b58d5a', Stuff.Card).box(0.052, TABLE.top - 0.03, 0.052, 'Yy', [s * (TABLE.x - 0.05), 0, z]);

  // a low cupboard in the corner, a kettle on it; a shelf with three jars and a plate
  const cx = 1.62, cz = B + 0.24, ch = 0.84;
  p.ink('#7d7a6a', Stuff.Card).box(1.1, ch, 0.44, 'yz', [cx, 0, cz]).ink('#9a7d56', Stuff.Card).box(1.16, 0.03, 0.49, '', [cx, ch, cz + 0.01]);
  for (const s of [-1, 1]) { p.ink('#878472', Stuff.Card).box(0.5, 0.66, 0.012, 'z', [cx + s * 0.265, 0.1, cz + 0.226]); p.ink('#c9a96a', Stuff.Metal).put([cx + s * 0.06, 0.46, cz + 0.232], [Math.PI / 2, 0, 0], (q) => q.turn([[0.008, 0], [0.008, 0.012], [0.015, 0.018], [0.013, 0.026], [0, 0.029]], 10)); }
  p.put([cx - 0.27, ch + 0.03, cz + 0.02], [0, -0.7, 0], (q) => {
    q.ink('#7f8f96').turn([[0, 0], [0.088, 0], [0.094, 0.02], [0.086, 0.09], [0.058, 0.13], [0.05, 0.133]], 12, false).turn([[0.052, 0.133], [0.03, 0.148], [0, 0.152]], 12, false);
    q.ink('#3b3a38').put([0, 0.152, 0], [0, 0, 0], (k) => k.turn([[0.006, 0], [0.006, 0.01], [0.012, 0.016], [0.01, 0.026], [0, 0.03]], 8));
    q.ink('#7f8f96').wire([[0.075, 0.055, 0], [0.11, 0.08, 0], [0.135, 0.12, 0], [0.155, 0.132, 0]], 0.012, 8);
    q.ink('#3b3a38').wire([[-0.05, 0.12, 0], [-0.06, 0.19, 0], [-0.03, 0.225, 0], [0.03, 0.225, 0], [0.06, 0.19, 0], [0.05, 0.12, 0]], 0.006, 6);
  });
  const sy = 1.5, sx = 1.24;
  p.ink('#9a7d56', Stuff.Card).box(1.02, 0.022, 0.19, '', [sx, sy, B + 0.095]);
  for (const s of [-0.4, 0.4]) p.put([sx + s, sy, B], [0, 0, 0], (q) => q.box(0.014, 0.012, 0.15, '', [0, -0.012, 0.075]).box(0.014, 0.13, 0.012, '', [0, -0.13, 0.006]));
  const jar = (x: number, r: number, h: number, tone: string, lid: string): void => { p.put([x, sy + 0.022, B + 0.09], [0, x * 9, 0], (q) => { q.ink(tone).turn([[0, 0], [r, 0], [r, h * 0.86], [r * 0.9, h * 0.92]], 11, false); q.ink(lid, Stuff.Card).turn([[r * 1.04, h * 0.9], [r * 1.04, h], [0, h + 0.004]], 11, false); }); };
  jar(sx - 0.4, 0.05, 0.155, '#b9ae95', '#8a6a48'); jar(sx - 0.27, 0.044, 0.12, '#a9a48e', '#8a6a48'); jar(sx - 0.155, 0.038, 0.095, '#93a0a2', '#8a6a48');
  p.ink('#cfc6b2').put([sx + 0.14, sy + 0.022 + 0.098, B + 0.045], [Math.PI / 2 - 0.28, 0, 0], (q) => q.turn([[0, 0.004], [0.062, 0.004], [0.1, 0.018], [0.1, 0.021], [0.06, 0.008], [0, 0.008]], 22));
  return p.mesh(gl);
}
