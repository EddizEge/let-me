/**
 * People in the streets of 2048, small ones as in a model: along the quays, up and down the avenue, over the square. They are the only thing down there
 * that does as it likes. In 2060 the button presses itself, light runs through the streets, and where it has
 * passed there are fewer; it presses itself again, and there is nobody.
 */
import { Stuff, type Batch, type Inst, type Stage } from '../../contracts';
import { rng, type Vec3 } from '../../math';
import { at } from '../../story';
import { type Work } from './later';
import { Net } from './net';
import { ROLL, WAVES } from './roll';

/** own: from (radius, azimuth) to (radius, azimuth); pos: where on the way, how fast (ways a second), height of the ground; size: height, width, which wave of light takes them. */
const ACT = `${ROLL}
void act(inout vec3 p, inout vec3 n, inout One i) {
  vec3 way = i.pos; i.pos = vec3(0.0); roll(i); float t = way.x + uT * way.y, k = abs(fract(t * 0.5) * 2.0 - 1.0), side = fract(t * 0.5) < 0.5 ? -1.0 : 1.0, step1 = sin((uT * 1.7 + i.seed * 9.0) * 6.2832);
  vec3 er, ew, up, at = plan(mix(i.own.x, i.own.z, k), mix(i.own.y, i.own.w, k), way.z, er, ew, up); press(i.pos + spin(i.rot, at));
  float here = smoothstep(2044.0, 2046.5, uYear) * (1.0 - smoothstep(0.05, 0.6, after * ${WAVES}.0 - i.size.z)); if (here <= 0.0 || uLamp > 0.0) { p = vec3(0.0); return; }
  vec3 x = normalize(er * (i.own.z - i.own.x) + ew * (i.own.w - i.own.y) * i.own.x + 1e-4) * side, z = cross(x, up); // the way they go
  vec3 q = vec3(a_pos.x * i.size.y, a_pos.y * i.size.x * (1.0 + 0.03 * step1), a_pos.z * i.size.y * 0.75) * vec3(sqrt(here), here, sqrt(here)); q.x += q.y * 0.06; // they lean into their way a little
  p = at + x * q.x + up * q.y + z * q.z; n = normalize(x * a_nor.x + up * a_nor.y + z * a_nor.z); i.glow = 5e-4; if (here < 0.999) shine(i, 0.25); // so little light means: stays paper. People do, in a world of porcelain
}`;

export function* createWalkers(stage: Stage): Work<Batch> {
  const r = rng(4812), net = new Net(), list: Inst[] = [], AXIS = Math.PI / 2, SIDES = 6;
  // a coat, shoulders, a neck and a head
  net.paint('#ffffff', Stuff.Card); const cut: [number, number][] = [[0.12, 0], [0.19, 0.13], [0.155, 0.45], [0.19, 0.66], [0.055, 0.765], [0.122, 0.875], [0, 1]];
  const rows = cut.map(([d, y], j) => { const a = cut[Math.max(0, j - 1)], b = cut[Math.min(cut.length - 1, j + 1)]; return Array.from({ length: SIDES }, (_, i) => { const w = (i / SIDES) * Math.PI * 2, c = Math.cos(w), s = Math.sin(w); return net.at([c * d, y, s * d], [c * (b[1] - a[1]), a[0] - b[0], s * (b[1] - a[1])], [i, j, 0, 0]); }); });
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < SIDES; i++) net.quad(rows[j][i], rows[j][(i + 1) % SIDES], rows[j + 1][(i + 1) % SIDES], rows[j + 1][i]);
  const COATS: Vec3[] = [[0.20, 0.28, 0.44], [0.82, 0.62, 0.28], [0.40, 0.50, 0.38], [0.68, 0.44, 0.34], [0.42, 0.30, 0.38], [0.20, 0.20, 0.24], [0.90, 0.84, 0.72], [0.20, 0.28, 0.44]];
  const put = (a: [number, number], b: [number, number], ground: number, pace = 1): void => { const long = Math.max(4, Math.hypot(b[0] - a[0], (b[1] - a[1]) * a[0])); list.push({ pos: [r() * 2, ((1.1 + r() * 0.9) * pace) / long, ground], own: [a[0], a[1], b[0], b[1]], size: [3.9 + r() * 0.9, 4.0 + r() * 0.8, r() < 0.6 ? 0 : 1], tint: COATS[Math.floor(r() * COATS.length)], seed: r() }); };
  /** Along a ring street, not through the pools of the avenue. */
  const ring = (R0: number, n: number, ground: number, wide = 1.4): void => { for (let i = 0; i < n; i++) { const free = 24 / R0, w = AXIS + free + r() * (Math.PI * 2 - 2 * free), long = (22 + r() * 46) / R0, e = Math.min(w + long, AXIS + Math.PI * 2 - free), d = R0 + (r() - 0.5) * wide * 2; if (Math.sin(w) * R0 > -330) put([d, w], [d + (r() - 0.5) * wide, e], ground); } };
  const flat = (x0: number, z0: number, x1: number, z1: number, ground: number): void => put([Math.hypot(x0, z0), Math.atan2(z0, x0)], [Math.hypot(x1, z1), Math.atan2(z1, x1)], ground);
  ring(240.6, 120, 1.3); ring(273.6, 80, 1.3); ring(233, 80, 0.05, 2.4); ring(157, 30, 0.05); ring(178, 26, 0.05); ring(198.5, 30, 0.05); ring(312.5, 34, 0.05); ring(346, 30, 0.05); ring(376, 20, 0.05); ring(407, 34, 0.9);
  yield; for (const [z0, z1, n] of [[142, 234, 74], [286, 402, 64], [462, 634, 40]]) for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, x = s * (10.5 + r() * 7.5), z = z0 + r() * (z1 - z0), e = Math.min(z1, Math.max(z0, z + (r() - 0.5) * 80)); flat(x, z, x + (r() - 0.5) * 3, Math.abs(e - z) < 8 ? z + 9 : e, 0.05); }
  for (let i = 0; i < 64; i++) { const x = (r() - 0.5) * 62, z = 28 + r() * 78, a = r() * 6.2832, l = 9 + r() * 24; flat(x, z, Math.max(-33, Math.min(33, x + Math.cos(a) * l)), Math.max(26, Math.min(108, z + Math.sin(a) * l)), 0.02); }
  for (let i = 0; i < 26; i++) { const a = AXIS + 0.3 + r() * (6.2832 - 0.6), d = 122 + r() * 10; if (Math.sin(a) * d > -90) put([d, a], [d + (r() - 0.5) * 4, a + (12 + r() * 20) / d], 0.02); }
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } // weak machines draw only the first half: a fair sample
  return stage.batch('walkers', net.mesh(stage.gl), list, { rise: 'none', crooked: 0, act: ACT, when: (f) => f.story > 5.02 && f.beat <= at('planet') && (f.beat < at('planet') || f.since < 3.1) });
}
