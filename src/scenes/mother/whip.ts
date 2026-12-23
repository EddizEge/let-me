/**
 * What a thread does when one end lets go. It is worked out once, step by step, as a chain that keeps its length: the
 * free end springs off, swings down like a pendulum, is caught by something far above and pulled up until the thread is straight. What the
 * scene asks for afterwards is only a place in that table, so it stays a pure function of the seconds since it let go.
 */
import { clamp, len, lerp, norm, sub, type Vec3 } from '../../math';

const N = 44, RATE = 60, LONG = 1.6, STEP = 1 / 240, CAUGHT = 0.64, PULL = 0.5;
export interface Whip { (s: number): Vec3[]; long: number }
/** a = the hand that still holds it, b = where it was tied, up = the way it is pulled, size = a metre in these units, reach = how high the picture is above a, kick = a jerk to the side as it lets go. */
export function whip(a: Vec3, b: Vec3, up: Vec3, size: number, reach: number, kick: Vec3 = [0, 0, 0]): Whip {
  const L = len(sub(b, a)), back = norm(sub(a, b)), M = (N + 1) * 3, end = M - 3, p = new Float64Array(M), q = new Float64Array(M), table: Float32Array[] = [], from = [0, 0, 0], way = [0, 0, 0];
  for (let i = 0; i <= N; i++) { const k = (i / N) ** 3; for (let c = 0; c < 3; c++) { p[i * 3 + c] = lerp(a[c], b[c], i / N); q[i * 3 + c] = p[i * 3 + c] - STEP * size * k * (12 * back[c] + 4.5 * up[c] + kick[c]); } }
  for (let n = 0; n <= LONG / STEP; n++) {
    const t = n * STEP, u = clamp((t - CAUGHT) / PULL, 0, 1), e = u * u * (3 - 2 * u), g = -19 * size * (1 - e) * STEP * STEP, drag = 1 - (1.2 + 3.2 * e) * STEP;
    if (n % (1 / STEP / RATE) === 0) table.push(Float32Array.from(p));
    if (u <= 0) for (let c = 0; c < 3; c++) { from[c] = p[end + c]; way[c] = ((p[end + c] - q[end + c]) / STEP) * PULL; }
    for (let i = 3; i < M; i++) { const x = p[i]; p[i] = x + (x - q[i]) * drag + g * up[i % 3]; q[i] = x; }
    const lead = u > 0 ? [0, 1, 2].map((c) => from[c] * (1 + 2 * u) * (1 - u) ** 2 + way[c] * u * (1 - u) ** 2 + (a[c] + up[c] * reach) * u * u * (3 - 2 * u) - up[c] * reach * 0.9 * u * u * (1 - u)) : null, far = lead ? Math.hypot(lead[0] - a[0], lead[1] - a[1], lead[2] - a[2]) : 0, rest = Math.max(L, far * 1.001) / N;
    for (let k = 0; k < 18; k++) { // every link keeps its length, no link folds back sharply; the hand does not move
      for (let i = 3; i < end; i++) p[i] += (0.5 * (p[i - 3] + p[i + 3]) - p[i]) * 0.05;
      if (lead) for (let c = 0; c < 3; c++) p[end + c] = lead[c];
      for (let i = 0; i < end; i += 3) {
        const x = p[i + 3] - p[i], y = p[i + 4] - p[i + 1], z = p[i + 5] - p[i + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-6, d = ((l - rest) / l) * (i ? 0.5 : 1) * (l < rest ? 0.25 : 1);
        if (i) { p[i] += x * d; p[i + 1] += y * d; p[i + 2] += z * d; } p[i + 3] -= x * d; p[i + 4] -= y * d; p[i + 5] -= z * d;
      }
    }
  }
  const f = ((s: number): Vec3[] => {
    const x = clamp(s * RATE, 0, table.length - 1.001), i = Math.floor(x), k = x - i, u = table[i], v = table[i + 1];
    return Array.from({ length: N + 1 }, (_, j): Vec3 => [lerp(u[j * 3], v[j * 3], k), lerp(u[j * 3 + 1], v[j * 3 + 1], k), lerp(u[j * 3 + 2], v[j * 3 + 2], k)]);
  }) as Whip;
  f.long = LONG; return f;
}
