/**
 * Dust: what the threads shook off as they went up. In the dark round the planet nothing else tells how large it is, and dust of this size
 * means a very small planet. No stars: it is soft and out of focus, it drifts and turns, some of it hangs close to the lens, and it shines
 * only where light passes, never in the shadow of the globe. Before there is a wall behind it, it is gone: there it would be dirt.
 */
import { R, Stuff, type Batch, type Frame, type Inst, type Stage } from '../../contracts';
import { rng, type Vec3 } from '../../math';
import { DUSK, flight, HOLD, LAMP, OUT, PLANET, SUN, TICKS } from './dawn';
import { LINE_END, LINE_WIDE } from './threads';
import { type Work } from './later';
import { Net } from './net';

const ACT = `${SUN}
${TICKS}
void act(inout vec3 p, inout vec3 n, inout One i) { // pos: from the middle of the planet; size: radius, how long; own: a number, when it shows (seconds of the flight), stirred up by the threads, how bright
  const float RR = ${R.toFixed(1)}; float c = uBatch.x, q = i.own.x * 6.2832;
  float T = ticks(); vec3 g = i.pos + vec3(sin(T * 0.23 + q) * 95.0 + sin(T * 0.61 + q * 3.0) * 22.0, cos(T * 0.19 + q * 2.0) * 80.0, sin(T * 0.17 + q * 5.0) * 110.0); g.y -= i.own.z * 950.0 * exp(-max(c - 2.4, 0.0) / 1.4);
  vec3 key = sun(c); float along = dot(g, key), off = length(g - key * along) / RR, show = smoothstep(i.own.y, i.own.y + 1.5, c) * (1.0 - smoothstep(${DUSK[0].toFixed(1)}, ${OUT.toFixed(1)}, c)) * (1.0 - smoothstep(2.2, 5.0, off)); if (along < 0.0) show *= smoothstep(0.90, 1.12, off);
  // before the globe one would see it as a dark spot, right beside it as a splinter that came off: there it hides
  vec3 C = vec3(0.0, -RR, 0.0), w = C + g, v = w - uEye, o = C - uEye; float z = length(v), far = length(o), rim = sqrt(max(0.0, 1.0 - RR * RR / (far * far))); show *= 1.0 - smoothstep(rim - 0.018, rim - 0.007, dot(v, o) / (z * far)); show *= smoothstep(500.0, 1300.0, z);
  // nor may it cut the red line in two, or stand before the bead: seen from the lens, how far from both of them it passes
  float view = inversesqrt(dot(vec3(uVP[0][1], uVP[1][1], uVP[2][1]), vec3(uVP[0][1], uVP[1][1], uVP[2][1]))), wide = i.size.x * view / 0.315, near = dot(v.xz, o.xz) / dot(o.xz, o.xz); // 1: as far as the line
  if (near > 0.0 && near < 1.05) { vec2 s = vec2((v.x * o.z - v.z * o.x) / length(o.xz), uEye.y * near + v.y - ${LINE_END.toFixed(1)} * near) / near; show *= smoothstep(0.0, 60.0, min(s.y > 0.0 ? abs(s.x) - ${(LINE_WIDE / 2).toFixed(1)} : 1e5, length(s) - 190.0) - wide * i.size.y / near); }
  { float y = uEye.y + (w.y - uEye.y) * uEye.z / max(uEye.z - w.z, 1.0); show *= 1.0 - smoothstep(850.0, 1200.0, y); } /* before the lamp it would be a hole in its light */ { vec3 d = w - vec3(0.0, ${LAMP.bulb.toFixed(1)}, 0.0); show *= mix(0.25, 2.2, smoothstep(0.72, 0.84, -d.y / length(d))); } /* in its cone it shines */ if (show < 0.004) { p = vec3(0.0); return; }
  vec3 X = normalize(vec3(uVP[0][0], uVP[1][0], uVP[2][0])), Y = normalize(vec3(uVP[0][1], uVP[1][1], uVP[2][1])); float s = q + T * (i.own.x - 0.5) * 0.9;
  vec2 d = vec2(a_pos.x * i.size.y, a_pos.y * (i.size.y > 1.0 ? 0.62 : 1.0)); d.y += (i.size.y - 1.0) * 0.16 * (1.0 - a_pos.x * a_pos.x); d = mat2(cos(s), sin(s), -sin(s), cos(s)) * d * wide; // a flake, or a bit of lint, slightly bent
  i.pos = w; i.rot = vec4(0.0, 0.0, 0.0, 1.0); p = X * d.x + Y * d.y; n = -v / z; i.glow = max(i.own.w * show * (0.62 + 0.38 * sin(T * (0.45 + 0.6 * i.own.x) + q * 7.0)) * (a_pos.z < 0.5 ? 1.0 : a_pos.z < 1.5 ? 0.5 : 0.17), 1e-5);
}`;

export interface Motes { batch: Batch; update(f: Frame): void }
export function* createMotes(stage: Stage): Work<Motes> {
  const r = rng(2076), net = new Net(), list: Inst[] = [], N = 12; net.paint('#ffffff', Stuff.Light);
  // three rings, each fainter than the one inside it: an edge without an edge
  const ring = (d: number, level: number): number[] => Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2, x = Math.cos(a) * d, y = Math.sin(a) * d; return net.at([x, y, level], [0, 0, 1], [x, y, 0, 0]); });
  const mid = net.at([0, 0, 0], [0, 0, 1], [0, 0, 0, 0]), heart = ring(0.42, 0); for (let i = 0; i < N; i++) net.tri(mid, heart[i], heart[(i + 1) % N]);
  for (const [a, b, level] of [[0.42, 0.72, 1], [0.72, 1, 2]]) { const p = ring(a, level), q = ring(b, level); for (let i = 0; i < N; i++) net.quad(p[i], q[i], q[(i + 1) % N], p[(i + 1) % N]); }
  // small round points would be stars: what is round is wide and faint, the rest is lint
  const put = (pos: Vec3, wake: number, size: number, bright: number, long = 1): void => { if (Math.hypot(...pos) < R * 1.12) return; list.push({ pos, size: [size, long, 1], tint: r() < 0.6 ? [0.94, 0.85, 0.70] : [0.80, 0.80, 0.80], glow: 1e-5, own: [r(), 3.6 + r() * 1.7, wake, bright] }); };
  const some = (pos: Vec3, wake: number): void => { if (r() < 0.45) put(pos, wake, 13 + 13 * r(), 0.007 + 0.015 * r() ** 2, 2.4 + 2.4 * r()); else put(pos, wake, 15 + 20 * r() ** 2, 0.004 + 0.011 * r() ** 2); };
  for (let i = 0; i < 30; i++) { const a = r() * 6.2832, d = 150 + Math.sqrt(r()) * 1300; some([Math.cos(a) * d, R + 250 + r() * 3000, Math.sin(a) * d], 0.5 + 0.5 * r()); } // where the threads went
  for (let i = 0; i < 56; i++) some([(r() - 0.5) * 10800, (r() - 0.5) * 8600, -3800 + r() * 8300], 0.12 * r());
  for (let i = 0; i < 90; i++) { const a = r() * 6.2832, y = r(), d = Math.sqrt(r()) * (1500 + 1500 * y); some([Math.cos(a) * d, R + 1300 - y * 3300, Math.sin(a) * d], 0.2); } // in the light of the lamp
  yield; const batch = stage.batch('motes', net.mesh(stage.gl, [-1, -1, -1], [1, 1, 1]), list, { rise: 'none', crooked: 0, cast: false, act: ACT, when: (f) => f.beat === PLANET && f.since > 3.6 && f.since < HOLD - 0.1 });
  return { batch, update(f) { batch.boil = flight(f); } };
}
