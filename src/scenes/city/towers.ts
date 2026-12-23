/** Towers and domes of porcelain: the crown of the capital, and one in the middle of every city of 2060. */
import { Stuff } from '../../contracts';
import { Net } from './net';
import { ROLL } from './roll';

/** Towers in the shape of what one makes of porcelain: [radius, height] of eight cuts, five kinds. */
const KINDS: [number, number][][] = [
  [[1, 0], [0.94, 0.66], [1.16, 0.70], [1.16, 0.73], [0.8, 0.75], [0.8, 0.86], [0.42, 0.93], [0, 1]], // campanile
  [[1, 0], [1, 0.40], [0.78, 0.43], [0.78, 0.68], [0.54, 0.71], [0.54, 0.87], [0.34, 0.95], [0, 1]], // steps
  [[1, 0], [1, 0.38], [1.12, 0.41], [1.04, 0.56], [0.76, 0.72], [0.36, 0.83], [0.13, 0.87], [0, 1]], // dome
  [[1, 0], [0.70, 0.24], [0.48, 0.50], [0.32, 0.74], [0.24, 0.84], [0.42, 0.88], [0.34, 0.93], [0, 1]], // needle with a bead
  [[1, 0], [0.74, 0.20], [0.62, 0.46], [0.74, 0.68], [1.05, 0.84], [1.12, 0.88], [0.5, 0.91], [0, 0.96]], // vase
];
const CUTS = 8, TAU = Math.PI * 2;
/** sides, rows of windows. From far away eight and five will do: there are fewer windows, but as much light. For weak machines there are none. */
export function tower(gl: WebGL2RenderingContext, SIDES = 12, ROWS = 9): ReturnType<Net['mesh']> {
  const net = new Net(), wide = 1.2 / SIDES, step = 0.855 / ROWS, tall = 4.5 / ROWS; net.paint('#fafaf8');
  const rows = Array.from({ length: CUTS }, (_, k) => Array.from({ length: SIDES }, (_, i) => { const a = (i / SIDES) * TAU; return net.at([Math.cos(a), Math.sin(a), k], [1, 0, 0], [i * 2, k * 6, 0, 0]); }));
  for (let k = 0; k + 1 < CUTS; k++) for (let i = 0; i < SIDES; i++) net.quad(rows[k][i], rows[k][(i + 1) % SIDES], rows[k + 1][(i + 1) % SIDES], rows[k + 1][i]);
  net.paint('#ffd58a', Stuff.Light); for (let k = 0; k < ROWS; k++) for (let i = 0; i < SIDES; i++) { const a = ((i + (k % 2) * 0.5) / SIDES) * TAU, h = 0.06 + k * step, v = (d: number, y: number): number => net.at([Math.cos(a + d), Math.sin(a + d), -h], [1, 0, 0], [i + d * 9, k + y, 0, y], 1); net.quad(v(-wide, -tall), v(wide, -tall), v(wide, tall), v(-wide, tall)); }
  return net.mesh(gl);
}
export const TOWER = `${ROLL}
const vec2 CUT[${KINDS.length * CUTS}] = vec2[${KINDS.length * CUTS}](${KINDS.flat().map(([a, b]) => `vec2(${a.toFixed(2)}, ${b.toFixed(2)})`).join(', ')});
void act(inout vec3 p, inout vec3 n, inout One i) { // own: r, azimuth, kind, -; size: radius, height, -
  float g = grown(i, 1.4); roll(i); float away = smoothstep(900.0, 5000.0, length(uEye)); i.size.x *= 1.0 + 0.7 * away; /* never thinner than a pixel or two: thin ones sparkle */
  { vec3 x, y, z; press(i.pos + spin(i.rot, plan(i.own.x, i.own.y, 0.0, x, y, z))); } if (away > 0.0) { vec3 x, y, z, at = i.pos + spin(i.rot, plan(i.own.x, i.own.y, 0.0, x, y, z)); i.size.y *= mix(1.0, mix(0.30, 0.8, smoothstep(0.03, 0.34, dot(normalize(uEye - at), spin(i.rot, z)))), away); } // seen from the side they lie down like the roofs: a crown, not thorns
  if (uLamp > 0.0) { vec3 x, y, z; g *= 1.0 - gone(i.pos + spin(i.rot, plan(i.own.x, i.own.y, 0.0, x, y, z))); } if (g <= 0.0) { p = vec3(0.0); return; } int k = int(i.own.z + 0.5) * ${CUTS}; vec2 a, b, c; float w;
  if (a_pos.z >= 0.0) { int j = int(a_pos.z + 0.5); c = CUT[k + j]; a = CUT[k + max(j - 1, 0)]; b = CUT[k + min(j + 1, ${CUTS - 1})]; }
  else { float h = -a_pos.z; for (int j = 0; j < ${CUTS - 1}; j++) { a = CUT[k + j]; b = CUT[k + j + 1]; if (h <= b.y) break; } c = vec2(mix(a.x, b.x, (h - a.y) / max(b.y - a.y, 1e-3)), h); if (abs(b.x - a.x) * i.size.x > (b.y - a.y) * i.size.y * 0.5 || c.x * i.size.x < 2.2) { p = vec3(0.0); return; } float y = a_uv.w * 2.4 / i.size.y; c += vec2(0.15 / i.size.x + (b.x - a.x) / max(b.y - a.y, 1e-3) * y, y); }
  vec3 er, ew, up, foot = plan(i.own.x, i.own.y, 0.0, er, ew, up), out3 = ew * a_pos.x + er * a_pos.y; vec2 t = vec2((b.x - a.x) * i.size.x, (b.y - a.y) * i.size.y);
  p = foot + out3 * c.x * i.size.x * mix(0.7, 1.0, g) + up * (c.y * i.size.y * g - (a_pos.z == 0.0 ? 8.0 : 0.0)); n = normalize(out3 * t.y - up * t.x); if (a_part < 0.5) { i.glow = 0.0; shine(i, 0.45); } else dark(i);
}`;
