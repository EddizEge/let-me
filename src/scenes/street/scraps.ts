/** What was torn off the sheets: it flutters over the heads and lies on the stones. When everything stops, it hangs in the air; then it goes the way of the sheets. */
import { type Inst } from '../../contracts';
import { Paper } from '../../kit/paper';
import { rng, type Vec3 } from '../../math';
import { CLOCK } from './clock';
import { SOULS } from './crowd';
import { FLIGHT, WHITE } from './signs';

const CARD = ['#d9993c', '#7b9569', '#6a8fb0', '#cb8070', '#e2c88e', '#f0e6d0'], rgb = (c: string): Vec3 => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as Vec3;
/** own: where in its fall it begins, seconds a fall takes (0 = it lies there already), when it leaves, how it turns. */
export function scraps(): Inst[] {
  const r = rng(77), near = SOULS.filter((s) => s.z > 70), list: Inst[] = [], one = (x: number, y: number, z: number, k: number, life: number): void => { list.push({ pos: [x, y, z], size: [k, k * (0.55 + r() * 0.5), 1], tint: rgb(CARD[Math.floor(r() * CARD.length)]), seed: r(), own: [r(), life, FLIGHT.from - 0.1 + r() * FLIGHT.spread, 3 + r() * 6] }); };
  for (let i = 0; i < 26; i++) one(-2.6 + r() * 5.2, 2.7 + r() * 0.7, 83.6 + r() * 2.6, 0.06 + r() * 0.09, 1.5 + r() * 0.9); // over the seven in front
  for (let i = 0; i < 74; i++) { const s = near[Math.floor(r() * near.length)]; one(s.x + (r() - 0.5) * 0.8, 2.2 + r() * 0.8, s.z + (r() - 0.5) * 0.6, 0.07 + r() * 0.12, 1.5 + r() * 1.1); }
  for (let i = 0; i < 40; i++) { const z = 70 + r() * 20, far = 95.6 - z; one((-0.62 + 1.1 * r()) * far, 0.055, z, 0.09 + r() * 0.15, 0); }
  return list;
}
export const scrap = (): Paper => new Paper().piece(0).ink('#ffffff').cut([[-0.5, -0.42], [0.1, -0.5], [0.46, -0.3], [0.5, 0.36], [0.05, 0.5], [-0.38, 0.34]], 0.02);
export const SCRAP = `${CLOCK}
vec2 rot(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
void act(inout vec3 p, inout vec3 n, inout One i) {
  float s = since(), d = done(), seed = i.seed, k = d < 0.0 ? 0.0 : (d - i.own.z) / 0.95; bool lies = i.own.y == 0.0; if (s < 0.9 || k >= 1.0) { p = vec3(0.0); return; }
  float t = lies ? 0.0 : fract(s / max(i.own.y, 0.1) + i.own.x) * i.own.y, a = lies ? seed * 6.28 : t * i.own.w + seed * 6.28, b = lies ? 1.5708 : t * i.own.w * 0.7 + seed * 17.0, w = lies ? 0.0 : 1.0, e = ease(k), m = 1.0 - e;
  a += e * 5.0; b = mix(b, 6.2832, e); p.xy = rot(p.xy, a); n.xy = rot(n.xy, a); p.yz = rot(p.yz, b); n.yz = rot(n.yz, b);
  vec3 at = i.pos + w * vec3((h1(seed * 3.1) - 0.5) * 1.1 * t + 0.14 * sin(t * 6.0 + seed * 40.0), 0.55 * t - 0.72 * t * t, (h1(seed * 5.3) - 0.5) * 0.7 * t); at.y = max(at.y, 0.05);
  vec3 z = ${`vec3(${WHITE.at.map((x) => x.toFixed(2)).join(', ')})`} + vec3(h1(seed) - 0.5, h1(seed * 1.3) - 0.5, 0.06), over = mix(at, z, 0.45) + vec3((h1(seed * 9.1) - 0.5) * 1.4, 1.1, 0.0); i.pos = at * m * m + over * 2.0 * m * e + z * e * e;
  i.tint = mix(i.tint, vec3(0.957, 0.945, 0.918), smoothstep(0.1, 0.6, e)); p *= mix(1.0, 0.6, smoothstep(0.75, 1.0, k)) * step(k, 0.97);
}`;
