/** What holds the lace together: ring streets (some of them a line of light), and the bridges from city to city. */
import { Stuff, type Batch, type Inst, type Stage } from '../../contracts';
import { clamp, cross, rng, type Vec3 } from '../../math';
import { azimuth, CAPITAL, CITIES, far, FRONT, frameOf, POLE, type City } from './map';
import { type Work } from './later';
import { Net } from './net';
import { ROLL } from './roll';

const WHITE: Vec3 = [0.93, 0.93, 0.925], GOLD: Vec3 = [1, 0.79, 0.45];
/** size: x 1 = ring round the city, 2 = straight line away from it; y height; z how much it arches. own: ring: radius, width, azimuth, angle; line: from, width, azimuth, length. */
const ACT = `${ROLL}
void act(inout vec3 p, inout vec3 n, inout One i) {
  float g = grown(i, 0.8), t = a_pos.x; roll(i); turn1 = -1.0; if (g <= 0.0) { p = vec3(0.0); return; }
  vec3 er, ew, up; float w = a_pos.y * i.own.y * 0.5 * g * (i.glow > 0.01 ? mix(0.55, 1.1, smoothstep(900.0, 5000.0, length(uEye))) : 1.0), h = i.size.y - 7.0 * (1.0 - g) - abs(a_pos.y) * 1.4 + i.size.z * sin(3.14159 * t);
  if (i.size.x < 1.5) { p = plan(i.own.x + w, i.own.z + i.own.w * (t - 0.5) * g, h, er, ew, up); n = normalize(up + er * a_pos.y * 0.7); }
  else { p = plan(i.own.x + i.own.w * t * g, i.own.z, h, er, ew, up) + ew * w; n = normalize(up + ew * a_pos.y * 0.7); }
  if (uLamp > 0.0) p -= up * 30.0 * gone(i.pos + spin(i.rot, p)); press(i.pos + spin(i.rot, p));
  // one light for the whole world: it belongs to the ring streets, then to the rails, then to the ring streets
  float on = order(); if (on > 0.0) { float green; { vec3 t = tact(i.size.x < 1.5 ? 0 : 1); green = t.y * (1.0 + 0.7 * t.z); } if (i.glow > 0.01) i.glow *= mix(1.0, 0.30 + 1.3 * green, on); else if (i.size.z > 1.0) { i.glow = max(i.glow, 0.085 * green * on); i.tint = mix(i.tint, vec3(1.0, 0.80, 0.48), min(green * on, 1.0)); } }
  if (i.glow > 0.01) dark(i); else shine(i, 0.30);
}`;
export function ribbon(gl: WebGL2RenderingContext, n: number): ReturnType<Net['mesh']> {
  const net = new Net().paint('#ffffff', Stuff.Light), rows = Array.from({ length: n + 1 }, (_, i) => [-1, 0, 1].map((s) => net.at([i / n, s, 0], [0, 1, 0], [i * 3, s, 0, 0]))); for (let i = 0; i < n; i++) for (let s = 0; s < 2; s++) net.quad(rows[i][s], rows[i + 1][s], rows[i + 1][s + 1], rows[i][s + 1]);
  return net.mesh(gl);
}

/** Every city holds on to its nearest neighbours. gates: where the roads come in (azimuths in the plan of the city). */
export const NEAR = CITIES.filter((c) => far(c.d, FRONT) < 2300), ROADS = ((): [City, City][] => {
  const r = rng(77), out: [City, City][] = [], done = new Set<string>();
  for (const [i, c] of NEAR.entries()) for (const { j } of NEAR.map((o, j) => ({ j, gap: far(c.d, o.d) - c.r - o.r })).filter((o) => o.j !== i && o.gap < 330).sort((a, b) => a.gap - b.gap).slice(0, 2 + Math.floor(r() * 2))) {
    const o = NEAR[j], key = i < j ? `${i}-${j}` : `${j}-${i}`; if (done.has(key) || cross(c.d, o.d).every((x) => x === 0)) continue; done.add(key); out.push([c, o]);
  }
  return out;
})();
/** The capital's own: from its edge to the cities round it, as long as no other city stands in the way. */
export const SPURS: City[] = ((): City[] => { const out: City[] = []; for (const c of NEAR.filter((c) => far(c.d, POLE) - c.r - CAPITAL < 620 && c.r > 60).sort((a, b) => far(a.d, POLE) - a.r - far(b.d, POLE) + b.r)) { const w = azimuth(POLE, c.d); if (Math.sin(w) > -0.55 && out.every((o) => { const v = azimuth(POLE, o.d), d = Math.abs(Math.atan2(Math.sin(w - v), Math.cos(w - v))); return d > 0.30; }) && out.length < 9) out.push(c); } return out; })();
/** Where its trains go round: a rail on its very edge. */
export const RIM = 665;
export const gates = (c: City): number[] => ROADS.flatMap(([a, b]) => (a === c ? [azimuth(a.d, b.d)] : b === c ? [azimuth(b.d, a.d)] : []));
/** A street inside a city: a ring (r) or, with w, a straight one from the square to the edge. */
export interface Street { c: City; r: number; born: number; main: boolean; w?: number; to?: number }

export function* createCords(stage: Stage, streets: Street[], bornAt: (d: Vec3) => number): Work<{ rings: Batch; roads: Batch; ways: Inst[] }> {
  const list: Inst[] = [], look1 = { rise: 'none', crooked: 0, cast: false, act: ACT } as const;
  for (const s of streets) {
    const { pos, rot } = frameOf(s.c.d), h = s.c.water ? 1.5 : 5, look = { tint: s.main ? GOLD : WHITE, glow: s.main ? 0.16 : 1e-4, born: s.born };
    list.push(s.w === undefined ? { pos, rot, size: [1, h, 0.01], own: [s.r, s.main ? 6.5 : 4, 0, 6.2832], ...look } : { pos, rot, size: [2, h, 0], own: [s.r, 7, s.w, s.to! - s.r], ...look });
  }
  for (const [n, [c, o]] of ROADS.entries()) {
    if (n % 16 === 0) yield; const { pos, rot } = frameOf(c.d), d = far(c.d, o.d);
    list.push({ pos, rot, size: [2, 3, clamp((d - c.r - o.r) * 0.05, 2, 11)], own: [c.r - 4, 7, azimuth(c.d, o.d), d - c.r - o.r + 8], tint: WHITE, glow: 1e-4, born: Math.max(bornAt(c.d), bornAt(o.d)) + 1.2 });
  }
  const own = { pos: [0, 0, 0] as Vec3, rot: [0, 0, 0, 1] as [number, number, number, number], born: 2048.6 };
  list.push({ ...own, size: [1, 2.6, 0.01], own: [RIM, 7, 0, 6.2832], tint: GOLD, glow: 0.16 }); for (const c of SPURS) { const l = far(c.d, POLE) - c.r - RIM; list.push({ ...own, size: [2, 4, clamp(l * 0.05, 4, 16)], own: [RIM + 3, 7, azimuth(POLE, c.d), l + 2], tint: WHITE, glow: 1e-4, born: Math.max(2048.8, bornAt(c.d) + 0.4) }); }
  for (const x of [-13.5, 13.5]) list.push({ ...own, size: [2, 2.6, 0], own: [236, 9, Math.PI / 2 - x / 257, 43], tint: WHITE, glow: 1e-4, born: 2047 }); // two bridges carry the avenue over the canal
  list.sort((a, b) => a.born! - b.born!); const round = (i: Inst): boolean => (i.size as Vec3)[0] < 1.5; // straight ones need only as many pieces as the ground is curved
  return { rings: stage.batch('cords', ribbon(stage.gl, 56), list.filter(round), look1), roads: stage.batch('roads', ribbon(stage.gl, 9), list.filter((i) => !round(i)), look1), ways: list };
}
