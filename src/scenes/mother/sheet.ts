/**
 * Scissors and pencil for what the straight cuts of the kit cannot do: smooth outlines, sheets fine enough to be bent
 * and painted point by point, and lines drawn by a hand. Everything lies in the xy plane and looks towards +z.
 */
import type { Stuff } from '../../contracts';
import type { Paper } from '../../kit/paper';
import { clamp, cross, dot, lerp, mix3, norm, type Quat, type Vec3 } from '../../math';

export type P2 = [number, number];
/** A place the scissors pass through; with a third number they stop and turn there. */
export type Knot = P2 | [number, number, 1];

/** A smooth line through the knots, n short cuts from one to the next. */
export function curve(k: Knot[], n: number, closed = false): P2[] {
  const m = k.length, at = (i: number): Knot => k[closed ? (i + m) % m : clamp(i, 0, m - 1)], out: P2[] = [];
  const way = (a: Knot, b: Knot, l: number): P2 => { const x = b[0] - a[0], y = b[1] - a[1], d = Math.hypot(x, y) || 1; return [(x / d) * l, (y / d) * l]; };
  for (let i = 0; i < (closed ? m : m - 1); i++) {
    const b = at(i), c = at(i + 1), l = Math.hypot(c[0] - b[0], c[1] - b[1]), s = way(b.length > 2 ? b : at(i - 1), c, l), e = way(b, c.length > 2 ? c : at(i + 2), l);
    for (let j = 0; j < n; j++) {
      const t = j / n, u = 1 - t, h0 = (1 + 2 * t) * u * u, h1 = t * u * u, h2 = t * t * (3 - 2 * t), h3 = -t * t * u;
      out.push([b[0] * h0 + s[0] * h1 + c[0] * h2 + e[0] * h3, b[1] * h0 + s[1] * h1 + c[1] * h2 + e[1] * h3]);
    }
  }
  if (!closed) out.push([k[m - 1][0], k[m - 1][1]]);
  return out;
}
/** The same line in even steps of about d. */
export function even(line: P2[], d: number): P2[] {
  const run = [0]; for (let i = 1; i < line.length; i++) run.push(run[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const n = Math.max(2, Math.round(run[run.length - 1] / d)); let j = 0;
  return Array.from({ length: n + 1 }, (_, i) => { const s = (run[run.length - 1] * i) / n; while (j < run.length - 2 && run[j + 1] < s) j++; const k = (s - run[j]) / (run[j + 1] - run[j] || 1); return [lerp(line[j][0], line[j + 1][0], k), lerp(line[j][1], line[j + 1][1], k)]; });
}
/** x of a line at the height y (the line only ever climbs). */
export const across = (line: P2[]) => (y: number): number => { let i = 0; while (i < line.length - 2 && line[i + 1][1] < y) i++; const a = line[i], b = line[i + 1]; return lerp(a[0], b[0], clamp((y - a[1]) / (b[1] - a[1] || 1), 0, 1)); };

export interface Weave {
  /** Heights of the rows, from below, and how many cells a row has. */
  rows: number[]; cols: number;
  left: (y: number) => number; right: (y: number) => number;
  /** How far the sheet stands out of its plane. */
  lie?: (x: number, y: number) => number;
  /** Multiplies the colour: more layers, more pencil dust. */
  tone?: (x: number, y: number) => number;
  thick?: number; rim?: boolean;
  /** Below 0: for the scene's own GLSL (a_uv.z), the paint shop takes no notice. */
  mark?: number;
}
export const steps = (a: number, b: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));

/** One sheet between a left and a right cut, in cells small enough to carry light and colour of their own. */
export function weave(p: Paper, w: Weave): void {
  const lie = w.lie ?? ((): number => 0), t = (w.thick ?? 0.0024) / 2, c = [...p['tone']] as Vec3, first = p['v'].length / 14, m = w.mark ?? 0, e = 0.004;
  for (const y of w.rows) for (let i = 0; i <= w.cols; i++) {
    const x = lerp(w.left(y), w.right(y), i / w.cols), k = w.tone?.(x, y) ?? 1; p['tone'] = [c[0] * k, c[1] * k ** 1.12, c[2] * k ** 1.34]; // more paper, warmer light
    p['vert']([x, y, lie(x, y) + t], norm([(lie(x - e, y) - lie(x + e, y)) / (2 * e), (lie(x, y - e) - lie(x, y + e)) / (2 * e), 1]), 0, x, y, m, m);
  }
  const s = w.cols + 1; for (let j = 0; j + 1 < w.rows.length; j++) for (let i = 0; i < w.cols; i++) { const k = first + j * s + i; p['idx'].push(k, k + 1, k + s + 1, k, k + s + 1, k + s); }
  p['tone'] = c; if (w.rim === false) return;
  const cut = (a: P2, b: P2): void => { p.face([a[0], a[1], lie(...a) - t], [b[0], b[1], lie(...b) - t], [b[0], b[1], lie(...b) + t], [a[0], a[1], lie(...a) + t], 1); };
  w.rows.forEach((y, j) => { if (!j) return; const o = w.rows[j - 1]; cut([w.right(o), o], [w.right(y), y]); cut([w.left(y), y], [w.left(o), o]); });
  for (const y of [w.rows[0], w.rows[w.rows.length - 1]]) for (let i = 0; i < w.cols; i++) cut([lerp(w.left(y), w.right(y), i / w.cols), y], [lerp(w.left(y), w.right(y), (i + 1) / w.cols), y]);
}

export interface Lead { r: () => number; wide?: number; /** 0..1 */ dark?: number; lie?: (x: number, y: number) => number; up?: number; wander?: number; gap?: number; ends?: number; ink?: Vec3; paper?: Vec3; cell?: number; mark?: number; stuff?: Stuff }
export const GRAPHITE: Vec3 = [0.29, 0.275, 0.25];
/** A pencil line: pressed harder in the middle than at its ends, broken by the tooth of the paper, never quite true. */
export function pencil(p: Paper, line: P2[], o: Lead): void {
  const { r, wide = 0.005, dark = 0.85, up = 0.0024, wander = 0.0016, gap = 0.07, ends = 0.2, cell = 0.0045, mark = 0 } = o, ink = o.ink ?? GRAPHITE, paper = o.paper ?? [0.9, 0.86, 0.78], lie = o.lie ?? ((): number => 0);
  const pts = even(line, cell), n = pts.length - 1; let drift = 0, press = 0.8;
  const side = pts.map((q, i): [P2, P2, number] => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, u = i / n;
    drift = drift * 0.86 + (r() - 0.5) * wander; press = clamp(press + (r() - 0.5) * 0.3, 0.55, 1);
    const k = Math.min(1, 0.3 + Math.min(u, 1 - u) / Math.max(ends, 1e-3)) * press, h = wide * 0.5 * (0.45 + 0.55 * k), s0 = drift + h * (0.8 + 0.4 * r()), s1 = drift - h * (0.8 + 0.4 * r());
    return [[q[0] + nx * s0, q[1] + ny * s0], [q[0] + nx * s1, q[1] + ny * s1], k];
  });
  for (let i = 0; i < n; i++) {
    const [a, b, k] = side[i], [c, d] = side[i + 1]; if (r() < gap * (1.7 - k)) continue;
    p.ink(mix3(paper, ink, dark * (0.45 + 0.55 * k) * (0.8 + 0.2 * r())), o.stuff);
    const v = [b, d, c, a].map((q) => p['vert']([q[0], q[1], lie(q[0], q[1]) + up], [0, 0, 1], 0, q[0], q[1], mark, mark)); p['idx'].push(v[0], v[1], v[2], v[0], v[2], v[3]);
  }
}

/** The turn that carries x, y, z onto three axes at right angles to each other. */
export function basis(x: Vec3, y: Vec3, z: Vec3): Quat {
  const t = x[0] + y[1] + z[2];
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
  if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
  if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
  const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s];
}
/** The turn of something that hangs along -y: it now points along dir, its flat side as far towards face as it can. */
export function hanging(dir: Vec3, face: Vec3): Quat { const y = norm([-dir[0], -dir[1], -dir[2]]), k = dot(face, y), z = norm([face[0] - y[0] * k, face[1] - y[1] * k, face[2] - y[2] * k]); return basis(cross(y, z), y, z); }
