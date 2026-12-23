/**
 * What is written and drawn in the kitchen, stroke by stroke. A line is a chain of short flat pieces, numbered in the
 * order in which the pencil makes them; an instance shows the pieces from i_own.x to i_own.y, so a line can really grow.
 */
import { type Batch, type Inst, type Stage } from '../../contracts';
import { Paper } from '../../kit/paper';
import { add, clamp, len, mul, qrot, sub, type Quat, type Vec3 } from '../../math';
import { FLAT } from './globe';
import { ROUND, SHEET } from './places';
import { curl } from './things';
import { CIRCLE } from './wonder';

type Pt = [number, number];
const LEAD = '#4a4640';

class Pen {
  readonly p = new Paper(); readonly tip: Vec3[] = [[0, 0, 0]]; // tip[k] = where the pencil is when piece k is done
  get now(): number { return this.tip.length; }
  /** A line through the points, cut into pieces of about step metres. Pressing harder makes it wider. */
  line(pts: Pt[], w: number, tone: string, lift: (x: number, y: number) => number, step = 0.009): this {
    this.p.ink(tone); const z = (q: Pt): Vec3 => [q[0], q[1], lift(q[0], q[1]) + 0.0045];
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / step)), d: Pt = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], o: Pt = [-d[1], d[0]];
      for (let k = 0; k < n; k++) {
        const s = k / n, e = (k + 1) / n, r = w * (0.86 + 0.2 * Math.sin(this.now * 0.73) + 0.1 * Math.sin(this.now * 2.1)) / 2, at = (t: number, more: number): Pt => [a[0] + (b[0] - a[0]) * t + d[0] * more, a[1] + (b[1] - a[1]) * t + d[1] * more], u = at(s, -w * 0.22), v = at(e, w * 0.22);
        this.p.piece(this.now).face(z([u[0] - o[0] * r, u[1] - o[1] * r]), z([v[0] - o[0] * r, v[1] - o[1] * r]), z([v[0] + o[0] * r, v[1] + o[1] * r]), z([u[0] + o[0] * r, u[1] + o[1] * r])); this.tip.push(z(at(e, 0)));
      }
    }
    return this;
  }
}
const pen = new Pen();
export interface Part { from: number; to: number }
const part = (f: () => void): Part => { const from = pen.now; f(); return { from, to: pen.now }; };

// The child's world: a circle that does not close. Origin of all of it: the lower middle of the sheet on the board.
const MIDDLE: Pt = ROUND.at, RADIUS = ROUND.r, START = 1.12;
const world = (k: number): Pt => { const a = START + k * Math.PI * 2 * 0.955, r = RADIUS * (1 + 0.022 * Math.sin(a * 2 + 0.6) + 0.014 * Math.sin(a * 3 + 2) + 0.05 * Math.max(0, k - 0.86)); return [MIDDLE[0] + Math.cos(a) * r, MIDDLE[1] + Math.sin(a) * r]; };
const drawn = (x: number, y: number): number => curl.drawing(x, y) + 0.0022;
const ring = (c: Pt, r: number, n: number): Pt[] => Array.from({ length: n + 1 }, (_, i): Pt => { const a = (i / n) * Math.PI * 2; return [c[0] + Math.sin(a) * r, c[1] + Math.cos(a) * r]; });
/** Figures as a teacher writes them, in a box of 0.6 x 1. */
const FIGURES: Record<string, Pt[][]> = {
  1: [[[0.08, 0.74], [0.34, 1], [0.34, 0]]], 2: [[[0.02, 0.8], [0.16, 0.98], [0.42, 0.98], [0.54, 0.78], [0.44, 0.5], [0.0, 0.0], [0.58, 0.02]]], 4: [[[0.42, 0], [0.42, 1], [0.0, 0.34], [0.6, 0.34]]],
  8: [[[0.3, 0.54], [0.08, 0.72], [0.12, 0.94], [0.3, 1], [0.5, 0.92], [0.52, 0.72], [0.3, 0.54], [0.04, 0.34], [0.06, 0.08], [0.3, 0], [0.54, 0.08], [0.56, 0.34], [0.3, 0.54]]], '-': [[[0.0, 0.5], [0.6, 0.5]]],
};
/** The homework: 1/2, 1/4, 1/8, side by side to the right of the circle, large enough for a telephone. */
const sums = (): void => { const h = 0.072, mid = SHEET.size[1] / 2; (['2', '4', '8'] as const).forEach((n, i) => { for (const [c, v] of [['1', 0.016], ['-', -h / 2], [n, -0.016 - h]] as const) for (const l of FIGURES[c]) pen.line(l.map(([a, b]): Pt => [0.046 + i * 0.069 + a * h * 0.62, mid + v + b * h]), 0.0082, LEAD, curl.sheet, 0.02); }); };
export const PARTS = {
  /** land and sea, in wax crayon: they were there before */
  crayon: part(() => { for (const l of FLAT) pen.line(l.pts.map(([x, y]): Pt => [x + MIDDLE[0], y + MIDDLE[1]]), 0.0078, l.ink, drawn, 0.03); }),
  circle: part(() => { pen.line(Array.from({ length: 97 }, (_, i) => world(i / 96)), 0.0078, LEAD, drawn, 0.03); }),
  /** the homework of 2029: a circle to be cut, and three questions */
  task: part(() => { sums(); pen.line(ring(CIRCLE.at, CIRCLE.r, 40), 0.0082, LEAD, curl.sheet, 0.03); }),
};
/** Where the pencil stands when k of the part is drawn (0..1), on the sheet it is drawn on (from its lower middle). */
export const tipAt = (p: Part, k: number): Vec3 => pen.tip[clamp(Math.round(p.from + (p.to - p.from) * k), p.from, p.to - 1)];

const GROW = 'void act(inout vec3 p, inout vec3 n, inout One i) { if (a_part < i.own.x - 0.5 || a_part > i.own.y - 0.5) p = vec3(0.0); }';
export class Marks {
  readonly batch: Batch; private list: Inst[] = [];
  constructor(stage: Stage, name: string, private readonly at: Vec3, private readonly scale: number, options: Partial<Batch>) { this.batch = stage.batch(name, pen.p.mesh(stage.gl), [], { room: 8, act: GROW, rise: 'none', crooked: 0, boil: 0, cast: false, ...options }); }
  clear(): void { this.list = []; }
  /** Show a part as far as it is drawn (0..1); on = where the lower middle of its sheet is. */
  put(p: Part, k: number, on: { at: Vec3; rot: Quat }): void { if (k > 0) this.list.push({ pos: add(this.at, mul(on.at, this.scale)), rot: on.rot, size: [this.scale, this.scale, this.scale], seed: 0.31, own: [p.from, p.from + Math.round((p.to - p.from) * clamp(k, 0, 1)), 0, 0] }); }
  show(): void { this.batch.count = this.list.length; if (this.list.length) this.batch.set(this.list); }
}
/** Where a sheet that stands or lies is: at = its lower middle, tilt = how far it leans back. */
export const reaches = (on: { at: Vec3; rot: Quat }, p: Vec3): Vec3 => add(on.at, qrot(on.rot, p));
export const apart = (a: Vec3, b: Vec3): number => len(sub(a, b));
