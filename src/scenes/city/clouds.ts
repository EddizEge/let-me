/** Clouds, drawn as one draws on porcelain with a brush full of slip: thin raised strokes that swell and run out, in long streams and in two great whorls over the sea. They turn a little more slowly than the world. */
import { R, Stuff, type Batch, type Stage } from '../../contracts';
import { cross, mad, mul, norm, qrot, quat, rng, type Vec3 } from '../../math';
import { REST } from './dawn';
import { CITIES, far, ground, noise, POLE, toDir, type Q } from './map';
import { type Work } from './later';
import { Net } from './net';
import { ROLL } from './roll';

const LAG = 0.3, HIGH = 34, SEG = 14, ACROSS = [-1, -0.62, 0, 0.62, 1], SWELL = [0, 0.72, 1, 0.72, 0];
/** a_pos: the middle of the stroke; a_nor: across it; uv.zw: how far across, how high; part: when it is drawn. */
const ACT = `${ROLL}
void act(inout vec3 p, inout vec3 n, inout One i) {
  float g = clamp((uYear - 2053.0 - fract(a_part * 0.137) * 3.0) / 2.4, 0.0, 1.0); g *= g * (3.0 - 2.0 * g); vec3 up = normalize(a_pos + vec3(0.0, RR, 0.0)), across = a_nor.xyz;
  float h = uBatch.x * ${(0.5 * (1 - LAG)).toFixed(4)}; vec4 q = vec4(0.0, sin(h), 0.0, cos(h)); vec3 c = vec3(0.0, -RR, 0.0) + spin(q, a_pos + vec3(0.0, RR, 0.0)), u2 = spin(q, up); float low = smoothstep(0.02, 0.30, dot(normalize(uEye - c), u2));
  p = c + spin(q, across) * a_uv.z * g * mix(0.4, 1.0, low) + u2 * (a_uv.w * g * low + mix(6.0, ${HIGH}.0, low) - 40.0 * (1.0 - g)); n = normalize(u2 + spin(q, across) * clamp(a_uv.z / 12.0, -1.0, 1.0) * 0.6); i.glow = 0.0;
  if (uLamp > 0.0) p -= u2 * 110.0 * gone(c);
}`;

export function* createClouds(stage: Stage): Work<Batch> {
  const net = new Net(), r = rng(271), back = quat([0, 1, 0], REST * LAG); let part = 0; net.paint('#fafaf8', Stuff.Ground);
  const stroke = (line: Vec3[], wide: number): void => { // directions as they lie over the ground in the middle of the long look
    part++; let last: number[] = [];
    line.forEach((d0, k) => {
      const d = qrot(back, d0), a = qrot(back, line[Math.max(0, k - 1)]), b = qrot(back, line[Math.min(line.length - 1, k + 1)]), side = norm(cross(d, [b[0] - a[0], b[1] - a[1], b[2] - a[2]])), t = k / (line.length - 1), w = wide * Math.max(0, Math.sin(Math.PI * t ** 0.85)) ** 0.5 + 0.4; // round at the ends, like a stroke of the brush and not like a thorn
      const row = ACROSS.map((x, j) => net.at([d[0] * R, d[1] * R - R, d[2] * R], side, [k * 20, x * w, x * w, SWELL[j] * w * 0.42], part)); if (k) for (let j = 0; j + 1 < row.length; j++) net.quad(last[j], row[j], row[j + 1], last[j + 1]); last = row;
    });
  };
  const step = (d: Vec3, dir: Vec3, m: number): Vec3 => norm(mad(d, dir, m / R));
  // two whorls, wide and small
  for (const [q, size, turn, arms] of [[[-0.25, 0.03], 1, 0.4, 5], [[0.42, -0.30], 0.66, 2.1, 4]] as [Q, number, number, number][]) {
    const c = toDir(q), x = norm(cross([0, 1, 0], c)), y = cross(c, x);
    for (let a = 0; a < arms; a++, yield) for (let j = 0; j < 4; j++) {
      const r0 = (34 + j * 62 + r() * 16) * size, w0 = turn + (a / arms) * Math.PI * 2 + j * 0.62 + r() * 0.25, span = 1.25 - j * 0.14 + r() * 0.2;
      stroke(Array.from({ length: SEG + 1 }, (_, k) => { const w = w0 + (k / SEG) * span, m = r0 * Math.exp(0.42 * (w - w0)); return step(c, [0, 1, 2].map((i) => x[i] * Math.cos(w) + y[i] * Math.sin(w)) as Vec3, m); }), (9 + j * 2.6) * (0.6 + size * 0.4));
    }
  }
  // streams along the parallels, bent by the wind; two to four strokes side by side. Not over the towns, nor along the rows of small houses on the coasts: between them a cloud's shadow would be black spots
  const begun: Vec3[] = [], free = (e: Vec3): boolean => { const { coast } = ground(e); return (coast < 12 || coast > 88) && CITIES.every((c) => c.r < 90 || far(c.d, e) > c.r + 14); };
  for (let go = 0; go < 1500 && begun.length < 11; go++) {
    if (go % 8 === 0) yield;
    const a = r() * 6.2832, l = Math.sqrt(r()) * 1.42, d = toDir([Math.cos(a) * l, Math.sin(a) * l]); if (far(d, POLE) < 1080 || begun.some((o) => far(o, d) < 560) || CITIES.some((c) => c.r > 90 && far(c.d, d) < c.r + 130) || far(d, toDir([-0.25, 0.03])) < 460 || far(d, toDir([0.42, -0.30])) < 330 || !free(d)) continue;
    const n = 2 + Math.floor(r() * 3), good: Vec3[][] = []; for (let j = 0; j < n; j++) {
      const north = (e: Vec3): Vec3 => cross(e, norm(cross([0, 1, 0], e))); let e = step(step(d, north(d), (j - (n - 1) / 2) * 40), norm(cross([0, 1, 0], d)), (r() - 0.5) * 220); const m = (240 + r() * 230) * (j % 2 ? 0.7 : 1), line = [e];
      for (let k = 0; k < SEG; k++) { const east = norm(cross([0, 1, 0], e)), s = noise(e[0] * 3.1, e[1] * 3.1 + 5, e[2] * 3.1) * 0.75; e = step(e, norm(mad(mul(north(e), s), east, 1)), m / SEG); line.push(e); }
      if (line.every(free)) good.push(line);
    }
    if (good.length < 2) continue; begun.push(d); for (const line of good) stroke(line, 11 + r() * 6);
  }
  return stage.batch('clouds', net.mesh(stage.gl, [-R, -R, -R], [R, R, R]), [{ pos: [0, 0, 0] }], { rise: 'none', crooked: 0, act: ACT });
}
