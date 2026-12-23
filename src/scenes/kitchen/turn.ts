/** Two small things about turning that src/math.ts does not have. */
import { cross, dot, mad, norm, type Quat, type Vec3 } from '../../math';

/** The turn that brings x, y, z onto these three axes (unit, square to each other). */
export function axes(x: Vec3, y: Vec3, z: Vec3): Quat {
  const t = x[0] + y[1] + z[2];
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
  if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
  if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
  const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s];
}
/** y along up, and z as close to front as that allows. */
export function upright(up: Vec3, front: Vec3): Quat {
  const y = norm(up); let z = mad(front, y, -dot(front, y)); if (Math.hypot(...z) < 1e-3) z = Math.abs(y[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; z = norm(mad(z, y, -dot(z, y)));
  return axes(cross(y, z), y, z);
}
/** Part of the way from one turn to the other. */
export function halfway(a: Quat, b: Quat, k: number): Quat { const f = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, q = [0, 1, 2, 3].map((i) => a[i] * (1 - k) + b[i] * f * k), l = Math.hypot(...q) || 1; return q.map((v) => v / l) as Quat; }
