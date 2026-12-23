/**
 * Everything in the two kitchens that somebody picks up, pushes or lets go. All shapes lie in one mesh and are drawn in
 * one call: an instance keeps the shape whose number it carries (i_own.x) and drops the rest. Shapes are in room metres, each about its own origin.
 */
import { Stuff, type Batch, type Inst, type Stage } from '../../contracts';
import { Paper, type Mesh } from '../../kit/paper';
import { add, mul, qmul, qrot, smooth, type Quat, type Vec3 } from '../../math';
import { SHADE } from './lamp';
import { DRAWING, ROUND, SHEET, YEAR_SIZE } from './places';
import { redHand } from '../street/signs';
import { ask, CIRCLE } from './wonder';

type Pt = [number, number];
const LEAD = '#4a4640', BRASS = '#c9a96a';
/** How the two big sheets curl; what is written on them has to curl with them. Metres from the sheet's own lower middle. */
export const curl = {
  drawing: (x: number, y: number): number => { const [w, h] = DRAWING.size; return 0.016 * Math.max(0, (y / h - 0.72) / 0.28) ** 2 * (0.5 + 1.1 * x) + 0.013 * Math.max(0, (-x / w - 0.3) / 0.2) ** 2 * (1 - y / h); },
  sheet: (x: number, y: number): number => { const [w, h] = SHEET.size; return 0.05 * (x / w) ** 2 + 0.21 * Math.max(0, y / h - 0.75) ** 2 * (0.4 - x / w); },
};
/** A round hole in a sheet, as a disc of the board's colour just over it. */
const gone = (p: Paper, [cx, cy]: Pt, r: number, at: (x: number, y: number) => Vec3): void => { const n = 28, q = (k: number, i: number): Vec3 => { const a = (i / n) * Math.PI * 2; return at(cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k); }; p.ink('#7d5c34', Stuff.Card); for (const [a, b] of [[0.01, 0.4], [0.4, 0.75], [0.75, 1]]) for (let i = 0; i < n; i++) p.face(q(a, i), q(b, i), q(b, i + 1), q(a, i + 1)); };
/** The sheet that leans on the mug in 2076 hangs a little over it, as tracing paper does: it once was hers. */
const over = (x: number, y: number): number => 0.55 * x * x - 0.02 * smooth(0.8, 1, y / 0.22);
/** Paper torn off along one side. */
const torn = (w: number, h: number, n: number, deep: number): Pt[] => [[-w / 2, h / 2], [-w / 2, -h / 2], ...Array.from({ length: n + 1 }, (_, i): Pt => [-w / 2 + (w * i) / n, -h / 2 - deep * (0.5 + 0.5 * Math.sin(i * 2.7) * Math.cos(i * 1.3 + 0.4))]).slice(1, -1), [w / 2, -h / 2 + deep * 0.3], [w / 2, h / 2]];

/** The small house of the drawing and of the globe: the only thing that ever stood on top of the world. Stands on y = 0, 1 = its width. */
export function littleHouse(p: Paper): void {
  p.ink('#f4ecd9').box(1, 0.78, 0.8).ink('#8b7f70', Stuff.Card);
  for (const s of [-1, 1]) p.put([0, 1.16, 0], [0, 0, s * 0.72], (q) => q.box(0.86, 0.045, 1, '', [s * -0.4, -0.02, 0]));
  p.ink('#f4ecd9').put([0, 0.78, 0.4 - 0.02], [0, 0, 0], (q) => q.cut([[-0.5, 0], [0.5, 0], [0, 0.42]], 0.04)).put([0, 0.78, -0.4 + 0.02], [0, 0, 0], (q) => q.cut([[-0.5, 0], [0.5, 0], [0, 0.42]], 0.04));
  // the door and the two windows are where they still are in 2076
  const pane = (x: number, y: number, w: number, h: number, ink: string, t = 0.032): void => { const at = (a: number, b: number, c: number, d: number, z: number): void => { p.face([a, b, z], [a + c, b, z], [a + c, b + d, z], [a, b + d, z]); }; p.ink(ink, Stuff.Card); at(x, y, w, h, 0.412); p.ink(LEAD, Stuff.Card); at(x - t, y - t, w + 2 * t, t, 0.418); at(x - t, y + h, w + 2 * t, t, 0.418); at(x - t, y, t, h, 0.418); at(x + w, y, t, h, 0.418); };
  pane(-0.35, 0.03, 0.22, 0.38, '#a98a5e'); pane(0.09, 0.3, 0.25, 0.25, '#f2c04a'); pane(-0.13, 0.81, 0.2, 0.18, '#f2c04a');
}

const SHAPES = {
  /** Origin: the hook in the ceiling. */
  shade: (p: Paper) => {
    const { r, rim, top, neck } = SHADE, o = rim - 2.7, h = top - 2.7;
    p.ink('#3c4240', Stuff.Card).turn([[r, o], [neck, h]], 14, false).ink('#b9803f').turn([[neck - 0.002, h - 0.004], [r - 0.004, o + 0.001]].map(([a, b]): Pt => [a, b]), 14, false); // gold: when it looks at us its face must not be brighter than the bulb
    p.ink('#2d3230', Stuff.Card).turn([[neck + 0.002, h - 0.002], [neck * 0.62, h + 0.03], [0.018, h + 0.036], [0.016, h + 0.075], [0.006, h + 0.08]], 12); // cap and cable grip
    p.ink(BRASS, Stuff.Metal).turn([[0.03, 2.045 - 2.7], [0.03, h - 0.004]], 10); // socket
    p.wire([[0, o + 0.012, r - 0.012], [0, o + 0.004, r + 0.02], [0, 1.885 - 2.7, 0.285], [0, 1.873 - 2.7, 0.3]], 0.0032, 6); // the little arm the cord runs over
  },
  bulb: (p: Paper) => { p.ink('#ffc47a', Stuff.Light).turn([[0, -0.742], [0.018, -0.738], [0.034, -0.722], [0.04, -0.7], [0.034, -0.676], [0.022, -0.66], [0.02, -0.65]], 14); },
  bead: (p: Paper) => { p.ink('#b9824c', Stuff.Card).turn([[0.004, 0.021], [0.013, 0.018], [0.0205, 0.009], [0.0225, 0], [0.0205, -0.009], [0.013, -0.018], [0.004, -0.021]].map(([a, b]): Pt => [a, b]).reverse(), 16); },
  /** Its own middle, writing towards +z; the thread goes through the hole. */
  tag: (p: Paper) => { p.ink('#efe2c6').cut(torn(0.17, 0.092, 13, 0.011), 0.0022).ink('#a98a5c', Stuff.Card).put([0, 0.034, 0.0016], [Math.PI / 2, 0, 0], (q) => q.turn([[0.0085, 0], [0.0085, 0.0008], [0.004, 0.0009]], 12)); },
  /** Faces +z: the seat's middle over the origin, the back at -z. */
  chair: (p: Paper) => {
    const w = 0.4, d = 0.38, s = 0.45, t = 0.03, h = 0.92, c = '#94744e', e = '#a58459';
    p.ink(e, Stuff.Card).box(w, 0.024, d, '', [0, s - 0.024, 0]).ink(c, Stuff.Card);
    for (const x of [-1, 1]) p.box(t, s - 0.024, t, 'Yy', [x * (w / 2 - t), 0, d / 2 - t]).box(t, h, t, 'y', [x * (w / 2 - t / 2), 0, -d / 2 + t / 2]);
    for (const [y, k] of [[0.62, 0.045], [0.74, 0.045], [0.86, 0.075]]) p.ink(e, Stuff.Card).box(w - t * 2, k, 0.014, '', [0, y, -d / 2 + t / 2]);
    p.ink(c, Stuff.Card).box(w - t * 2, 0.03, 0.014, '', [0, 0.2, d / 2 - t]);
  },
  mug: (p: Paper) => {
    p.ink('#ded5c2').turn([[0, 0], [0.041, 0], [0.043, 0.1]], 16, false).ink('#6f8ca3').turn([[0.0432, 0.062], [0.0438, 0.084]], 16, false).ink('#c9bfab').turn([[0.041, 0.1], [0.039, 0.012]], 16, false).ink('#3d2a1c').turn([[0.0405, 0.084], [0, 0.084]], 16, false);
    p.ink('#ded5c2').put([0.041, 0, 0], [0, 0, 0], (q) => { const a: Vec3[] = [[0, 0.082, 0], [0.02, 0.083, 0], [0.034, 0.07, 0], [0.036, 0.05, 0], [0.026, 0.032, 0], [0, 0.026, 0]]; for (let i = 0; i + 1 < a.length; i++) { const [u, v] = [a[i], a[i + 1]], z = 0.008; q.face([u[0], u[1], z], [u[0], u[1], -z], [v[0], v[1], -z], [v[0], v[1], z]); } });
  },
  /** One curl of tracing paper that stands for steam. */
  steam: (p: Paper) => { const n = 26, at = (i: number): Vec3 => { const k = i / n, a = 0.6 + k * 7.4, r = 0.006 + 0.017 * Math.sin(k * 2.6); return [Math.cos(a) * r + 0.008 * Math.sin(k * 5), k * 0.17, Math.sin(a) * r]; }; p.ink('#f4efe4', Stuff.Tracing); for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1), w = 0.0075 * (1 - (i / n) ** 3 * 0.85), v = 0.0075 * (1 - ((i + 1) / n) ** 3 * 0.85); p.face([a[0], a[1] - w, a[2]], [b[0], b[1] - v, b[2]], [b[0], b[1] + v, b[2]], [a[0], a[1] + w, a[2]]); } },
  /** Paper cup of the string telephone: its bottom, where the thread goes in, looks towards +z; the mouth towards -z. */
  cup: (p: Paper) => p.put([0, 0, 0], [Math.PI / 2, 0, 0], (q) => { q.ink('#efe4cd').turn([[0.047, -0.055], [0.033, 0.045]], 16, false).ink('#7e9470').turn([[0.0462, -0.034], [0.0436, -0.016]], 16, false).ink('#d9ccb2').turn([[0.0325, 0.041], [0.0455, -0.053]], 16, false).ink('#e6d9bf').turn([[0.0322, 0.038], [0, 0.038]], 16, false).ink('#c8321f').put([0, 0.0385, 0], [0, 0, 0], (k) => k.turn([[0.004, 0], [0.004, 0.003], [0, 0.004]], 8)); }),
  /** The board on the table with the child's sheet on it: origin = middle of the sheet, facing +z before it is laid down (tilt about x). */
  board: (p: Paper) => {
    const [w, h] = DRAWING.size;
    p.ink('#a9824f', Stuff.Card).box(w + 0.07, h + 0.05, 0.008, '', [0, -h / 2 - 0.025, -0.008]);
    for (const x of [-1, 1]) p.put([x * (w / 2 - 0.02), h / 2 - 0.03, -0.012], [Math.PI / 2 - DRAWING.tilt, 0, 0], (q) => q.box(0.02, 0.012, 0.12, '', [0, -0.006, -0.065]));
    p.ink('#f6eedc').put([0, -h / 2, 0.0022], [0, 0, 0], (q) => q.sheet(w, h, 0.0015, ([x, y, z]) => [x, y, z + curl.drawing(x, y)], [10, 6]));
    p.ink('#d8c9a8', Stuff.Tracing).put([-w / 2 + 0.035, h / 2 - 0.012, 0.005], [0, 0, 0.7], (q) => q.face([-0.028, -0.011, 0], [0.028, -0.011, 0], [0.028, 0.011, 0], [-0.028, 0.011, 0]));
  },
  house: (p: Paper) => p.put([0, 0, 0], [0, 0, 0], littleHouse, 0.062),
  /** The homework of 2029. Origin = lower middle, facing +z. What is written on it are strokes (marks.ts). */
  sheet: (p: Paper) => { const [w, h] = SHEET.size; p.ink('#f4ead5').sheet(w, h, 0.003, ([x, y, z]) => [x, y, z + curl.sheet(x, y)], [8, 5]); },
  badge: (p: Paper) => {
    p.ink('#6f8ca3').put([0, 0, 0], [0, 0, 0.09], (q) => q.box(0.011, 0.115, 0.0018, '', [0, -0.115, 0.001])).put([0, 0, 0], [0, 0, -0.09], (q) => q.box(0.011, 0.115, 0.0018, '', [0, -0.115, 0.003]));
    p.ink(BRASS, Stuff.Metal).box(0.024, 0.014, 0.006, '', [0, -0.124, 0.002]).ink('#f3ead8').box(0.096, 0.128, 0.004, '', [0, -0.25, 0.0]);
    p.ink('#6f8ca3').box(0.096, 0.026, 0.0012, 'z', [0, -0.148, 0.0036]).ink('#d69a3a').put([0, -0.187, 0.0046], [Math.PI / 2, 0, 0], (q) => q.turn([[0.0185, 0], [0, 0.0004]], 18)).cut([[-0.03, -0.228], [0.03, -0.228], [0.024, -0.212], [0, -0.206], [-0.024, -0.212]], 0.0014);
  },
  /** The four things of the last scene. The paperwork: a dozen sheets, never quite straight, the uppermost with writing on it. Stands on y = 0, 0.082 high. */
  deck: (p: Paper) => {
    for (let i = 0; i < 12; i++) p.put([Math.sin(i * 2.3) * 0.007, i * 0.0066, Math.cos(i * 1.7) * 0.006], [0, Math.sin(i * 1.9) * 0.07, 0], (q) => q.ink(['#f1e6d0', '#e2d5ba', '#f4ecdb', '#cda873', '#eadfc8', '#aab4b8'][(i * 5) % 6]).box(0.235, 0.0046, 0.165));
    p.put([0, 0.0795, 0], [-Math.PI / 2, 0, 0.05], (q) => { q.ink('#f7efdd').box(0.23, 0.16, 0.002, '', [0, -0.08, 0]).ink('#6f6a61'); for (let r = 0; r < 6; r++) q.box(r === 5 ? 0.09 : 0.18 - (r % 3) * 0.016, 0.007, 0.0006, '', [r === 5 ? -0.045 : -(r % 3) * 0.008, 0.045 - r * 0.02, 0.0024]); });
  },
  ask: (p: Paper) => p.put([0, 0, 0], [0, 0, 0], (q) => ask(q, '#8fb45e'), 0.23),
  /** The word that ends a talk: the red hand of 2038, on a card with a foot. Stands on y = 0. */
  stop: (p: Paper) => { const w = 0.172; p.ink('#f7efdd').cut([[-w / 2, 0], [w / 2, 0.001], [w / 2 + 0.001, w], [-w / 2 + 0.002, w * 1.01]], 0.006).put([0, w / 2, 0], [0, 0, 0], (q) => redHand((o) => q.ink('#c23a26').put([0, 0, 0.0042], [0, 0, 0], (r) => r.cut(o.map(([x, y]): Pt => [x * w * 1.12, y * w * 1.12]), 0.0016)), 0)).ink('#d8c9a8').put([0, w * 0.62, -0.004], [0.5, 0, 0], (q) => q.box(0.05, w * 0.7, 0.003, '', [0, -w * 0.7, 0])); },
  /** Her window at night, seen from yours: warm, small, and she herself in it, with her knot of hair. Origin = where the thread goes in. */
  hers: (p: Paper) => {
    const w = 0.082, h = 0.11; p.ink('#1b1a22').box(w * 2 + 0.018, h * 2 + 0.018, 0.004, '', [0, -h - 0.009, -0.004]).ink('#ffbd62').put([0, 0, 0.0012], [0, 0, 0], (q) => q.cut([[-w, -h], [w, -h], [w, h], [-w, h]], 0.001));
    p.ink('#120a08').put([0.016, -0.012, 0.012], [0, 0, 0], (q) => { const round = (x: number, y: number, r: number): Pt[] => Array.from({ length: 14 }, (_, i): Pt => [x + Math.cos((i / 14) * 6.2832) * r, y + Math.sin((i / 14) * 6.2832) * r]); q.cut([[-0.062, 0.012 - h], [0.058, 0.012 - h], [0.046, -0.05], [0.014, -0.034], [-0.014, -0.034], [-0.05, -0.05]], 0.001).cut(round(0, 0, 0.037), 0.001).cut(round(0.012, 0.045, 0.018), 0.001); });
    p.ink('#1b1a22').box(w * 2, 0.007, 0.002, '', [0, 0.066, 0.022]);
  },
  /** On the front edge of the table: middle, facing +z. */
  year: (p: Paper) => { const [w, h] = YEAR_SIZE; p.ink('#f1e6d0').cut([[-w / 2, -h / 2], [w * 0.2, -h / 2 - 0.002], [w / 2, -h / 2 + 0.001], [w / 2 + 0.002, h * 0.1], [w / 2, h / 2], [-w * 0.1, h / 2 + 0.0015], [-w / 2, h / 2 - 0.001]], 0.0022); },
  /** The same place in porcelain: a shallow field the number is cut into. */
  plate: (p: Paper) => { const [w, h] = YEAR_SIZE; p.ink('#e9e9e6').box(w, h, 0.003, 'z', [0, -h / 2, 0]); },
  pencil: (p: Paper) => p.put([0, 0, 0], [0, 0, 0], (q) => { // tip at the origin, up along +y, 0.19 long
    q.ink('#3a3835').turn([[0, 0], [0.0022, 0.008]], 7).ink('#dcb988').turn([[0.0022, 0.008], [0.0068, 0.027]], 7, false).ink('#39505c').turn([[0.0068, 0.027], [0.0068, 0.168]], 7, false).ink(BRASS, Stuff.Metal).turn([[0.0072, 0.168], [0.0072, 0.178]], 8).ink('#d8a79c').turn([[0.0066, 0.178], [0.0062, 0.189], [0, 0.191]], 8);
  }),
  stub: (p: Paper) => { p.ink('#3a3835').turn([[0, 0], [0.0024, 0.008]], 7).ink('#dcb988').turn([[0.0024, 0.008], [0.0074, 0.027]], 7, false).ink('#c98f3a').turn([[0.0074, 0.027], [0.0074, 0.118], [0, 0.12]], 7, false); },
  /** 2076: a thin blank tile leans on the mug: once it was the mother's sheet of tracing paper. Origin = lower middle, facing +z. */
  tile: (p: Paper) => { p.ink('#eef0f0').sheet(0.17, 0.22, 0.004, ([x, y, z]) => [x, y, z + over(x, y)], [6, 10]); },
  /** Two thick books on the child's chair, 0.092 high together: without them it would not see over the table. */
  books: (p: Paper) => {
    for (const [y, h, w, d, a, c] of [[0, 0.05, 0.27, 0.21, 0.06, '#6d7f86'], [0.05, 0.042, 0.24, 0.185, -0.12, '#a3764c']] as [number, number, number, number, number, string][])
      p.put([0, y, 0], [0, a, 0], (q) => q.ink('#eadfc6').box(w - 0.012, h - 0.008, d - 0.01, '', [0, 0.004, 0.003]).ink(c, Stuff.Card).box(w, 0.005, d, '', [0, h - 0.005, 0]).box(w, 0.005, d).box(w, h, 0.005, '', [0, 0, -d / 2]));
  },
  /** The child's ball, glued together from paper gores: radius 0.085. */
  ball: (p: Paper) => { const R = 0.085, at = (i: number): Pt => { const a = -Math.PI / 2 + (Math.PI * i) / 9; return [Math.cos(a) * R + 1e-4, Math.sin(a) * R]; }; for (let i = 0; i < 9; i++) p.ink(['#e8d9b8', '#e8d9b8', '#6f8ca3', '#e8d9b8', '#d9a03a'][Math.abs(i - 4)]).turn([at(i), at(i + 1)], 16, false); },
  /** What is left where a circle has been: the board shows through. Same origin as the thing the sheet lies on, and put there with the same seed, or it would tremble through the paper. */
  hole: (p: Paper) => gone(p, ROUND.at, 0.142, (x, y) => [x, y - DRAWING.size[1] / 2, curl.drawing(x, y) + 0.0052]),
  gap: (p: Paper) => gone(p, CIRCLE.at, CIRCLE.r, (x, y) => [x, y, curl.sheet(x, y) + 0.0042]),
  /** The stand of the homework sheet: a board with a ledge and a leg behind. Origin = lower middle of the sheet, facing +z before it leans back. */
  stand: (p: Paper) => { const [w, h] = SHEET.size; p.ink('#a9824f', Stuff.Card).box(w + 0.05, h + 0.03, 0.01, '', [0, -0.012, -0.014]).ink('#8f6c40', Stuff.Card).box(w + 0.05, 0.016, 0.04, '', [0, -0.016, 0.004]).put([0, h * 0.72, -0.02], [0.95, 0, 0], (q) => q.box(0.05, 0.33, 0.01, '', [0, -0.33, 0])); },
  /** Winter 2029. The cloth on the table, room metres: blue with two pale stripes, its scalloped edge hangs down in front, behind the tag with the year. */
  cloth: (p: Paper) => {
    const x = 0.71, z0 = -0.4, z1 = 0.4565, y = 0.7425, n = 14, blue = '#5b86ab', pale = '#efe6d0', edge = (w: number, drop: number): Pt[] => [[-w, 0], ...Array.from({ length: n * 2 + 1 }, (_, i): Pt => [-w + (w * i) / n, -drop - (i % 2 ? 0.022 : 0)]), [w, 0]];
    p.ink(blue).box(x * 2, 0.002, z1 - z0, '', [0, y - 0.002, (z0 + z1) / 2]).put([0, y, z1], [0, 0, 0], (q) => q.cut(edge(x, 0.105), 0.002));
    for (const s of [-1, 1]) p.put([s * x, y, (z0 + z1) / 2], [0, (s * Math.PI) / 2, 0], (q) => q.cut(edge((z1 - z0) / 2, 0.105), 0.002));
    p.ink(pale); for (const d of [0.05, 0.075]) { p.box((x - d) * 2, 0.0012, 0.012, '', [0, y, z1 - d]); for (const s of [-1, 1]) p.box(0.012, 0.0012, z1 - z0 - d, '', [s * (x - d), y, (z0 + z1 - d) / 2]); }
    p.box(x * 2, 0.012, 0.001, '', [0, y - 0.094, z1 + 0.0016]);
  },
  /** A knitted scarf over the hook, where the badge from work used to hang. Origin: the hook. */
  scarf: (p: Paper) => { for (const [x, l, a, z] of [[-0.035, 0.5, 0.05, 0], [0.04, 0.4, -0.07, 0.008]]) p.put([x, 0, z], [0, 0, a], (q) => { for (let i = 0; i < 10; i++) q.ink(i === 7 || i === 9 ? '#7d7466' : '#e3d7bd').box(0.11 - 0.03 * Math.max(0, 1 - i / 2), l / 10, 0.01, '', [0, -((i + 1) * l) / 10, 0]); q.ink('#e3d7bd'); for (let i = 0; i < 6; i++) q.box(0.008, 0.04, 0.004, '', [-0.045 + i * 0.018, -l - 0.04, 0]); }); },
  /** The strut behind the sheet that leans at the right end of the table in 2076. Origin = where that sheet stands. */
  strut: (p: Paper) => p.ink('#dfe2e2').put([0, 0, -0.117], [0.357, 0, 0], (q) => q.box(0.03, 0.15, 0.005)),
  /** The foot of the globe: it ends under it, at 0.8. */
  foot: (p: Paper) => p.ink('#e9e9e6').turn([[0.088, 0], [0.09, 0.004], [0.084, 0.009], [0.05, 0.016], [0.022, 0.026], [0.011, 0.04], [0.0095, 0.052], [0.014, 0.0595], [0.03, 0.064]], 28),
} satisfies Record<string, (p: Paper) => void>;
export type Thing = keyof typeof SHAPES;
const NAMES = Object.keys(SHAPES) as Thing[], ROOMY = 64;
const ONE = `void act(inout vec3 p, inout vec3 n, inout One i) { if (floor(a_part / ${ROOMY}.0) != i.own.x) p = vec3(0.0); }`;

export interface Put { at: Vec3; rot?: Quat; k?: number; glow?: number; tint?: Vec3; seed?: number }
/** Things by name, in the metres of a room that stands somewhere in the world, scale times as large. */
export class Things {
  readonly batch: Batch; /** what is put from now on has only so much colour: eyes that are not used to the dark yet */ dim = 1; private list: Inst[] = []; private static mesh: Mesh | null = null;
  constructor(stage: Stage, name: string, private readonly at: Vec3, private readonly scale: number, options: Partial<Batch>) {
    if (!Things.mesh) { const p = new Paper(); NAMES.forEach((n, i) => { p.piece(i * ROOMY); SHAPES[n](p); }); Things.mesh = p.mesh(stage.gl); }
    this.batch = stage.batch(name, Things.mesh, [], { room: 40, act: ONE, rise: 'none', crooked: 0.0016 * scale, boil: 1.6, ...options });
  }
  clear(): void { this.list = []; this.dim = 1; }
  put(name: Thing, o: Put): void { const k = this.scale * (o.k ?? 1), id = NAMES.indexOf(name); this.list.push({ pos: add(this.at, mul(o.at, this.scale)), rot: o.rot, size: [k, k, k], glow: o.glow, tint: this.dim < 1 ? mul(o.tint ?? [1, 1, 1], this.dim) : o.tint, seed: o.seed ?? (id * 0.137 + 0.05) % 1, own: [id, 0, 0, 0] }); }
  show(): void { this.batch.count = this.list.length; if (this.list.length) this.batch.set(this.list); }
}
/** b, seen from a: places inside places. */
export const inside = (a: { at: Vec3; rot: Quat }, at: Vec3, rot: Quat = [0, 0, 0, 1]): { at: Vec3; rot: Quat } => ({ at: add(a.at, qrot(a.rot, at)), rot: qmul(a.rot, rot) });
