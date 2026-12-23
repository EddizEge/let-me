/**
 * The red thread: the only strong colour in the piece, always between two people. Pure functions of time give its shape;
 * one batch draws all of it as a round line, never thinner than two pixels, however far away.
 */
import type { Batch, Cam, Frame, Inst, Stage } from '../../contracts';
import { Paper } from '../../kit/paper';
import { add, clamp, dot, len, lerp, mad, mix3, norm, sub, type Vec3 } from '../../math';

export const RED = '#C8321F';
/** From a to b, hanging sag metres below the straight line in its middle; shake moves it sideways (0..1 along it). */
export function hang(a: Vec3, b: Vec3, sag: number, n: number, shake?: (u: number) => Vec3): Vec3[] {
  return Array.from({ length: n + 1 }, (_, i) => { const u = i / n, p: Vec3 = [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - 4 * sag * u * (1 - u), lerp(a[2], b[2], u)]; return shake ? add(p, shake(u)) : p; });
}
export const depth = (p: Vec3, c: Cam): number => dot(sub(p, c.eye), c.fwd);
/** The same line in the same picture, only nearer to the lens: every point slides along its own ray until it is as deep as deep(z, u) says. A lens that melts the street must not melt the thread. */
export const slide = (l: Vec3[], c: Cam, deep: (z: number, u: number) => number): Vec3[] => l.map((p, i) => { const z = depth(p, c); return z > c.near ? mad(c.eye, sub(p, c.eye), deep(z, i / (l.length - 1)) / z) : p; });
/** How a taut string answers a voice: three of its own tones, standing still at both ends. v = how loud, 0..1. */
export const sing = (t: number, u: number, v: number): number => v * (Math.sin(Math.PI * u) * Math.sin(t * 71) + 0.55 * Math.sin(2 * Math.PI * u) * Math.sin(t * 113 + 1) + 0.3 * Math.sin(3 * Math.PI * u) * Math.sin(t * 149 + 2));
/** Somebody talks: syllables, words, pauses. 0..1 */
export function voice(t: number): number { const word = Math.sin(t * 2.1) + Math.sin(t * 3.37 + 1) * 0.7, say = Math.max(0, Math.sin(t * 13.1 + Math.sin(t * 5.3) * 1.2)); return Math.min(1, Math.max(0, word + 0.55)) * (0.35 + 0.65 * say); }

const ACT = `void act(inout vec3 p, inout vec3 n, inout One i) { // i_rot, i_size: the direction of the line at both ends of this piece; i_own: the way to its end, its radius
  vec3 t = normalize(mix(i.rot.xyz, i.size, a_pos.z)), s = normalize(cross(t, vec3(0.6, 0.0, 0.8))), b = cross(t, s), on = i.own.xyz * a_pos.z;
  float r = max(i.own.w, distance(i.pos + on, uEye) * i.rot.w); n = s * a_pos.x + b * a_pos.y; p = on + n * r; i.rot = vec4(0.0, 0.0, 0.0, 1.0);
}`;
/** The shared shader stretches the grain of a thing by its size: none of the three may vanish. */
const bent = (d: Vec3): Vec3 => d.map((x) => (Math.abs(x) < 0.02 ? 0.02 : x)) as Vec3;
/** What turns the red into the blue of the sky of 2048. */
const DUSK: Vec3 = [0.25, 0.3, 0.9];
/** More points where the line goes into the night: it must not get dark in steps. */
const finer = (l: Vec3[], night: (p: Vec3) => number): Vec3[] => l.flatMap((p, i) => { const q = l[i + 1]; if (!q || Math.abs(night(q) - night(p)) < 0.08) return [p]; return Array.from({ length: 8 }, (_, k): Vec3 => mix3(p, q, k / 8)); });
export interface Threads { batch: Batch; /** bold: how much thicker than usual */ show(lines: Vec3[][], f: Frame, glow?: number, bold?: number, /** how much of a line has gone into the night there, 0..1 */ night?: (p: Vec3) => number): void }
/** room = pieces altogether; thin = radius (metres), fine = smallest radius seen from the eye. */
export function threads(stage: Stage, name: string, room: number, options: Partial<Batch> = {}, thin = 0.003, fine = 0.0014): Threads {
  const batch = stage.batch(name, new Paper().ink(RED).wire([[0, 0, 0], [0, 0, 1]], 1, 7).mesh(stage.gl), [], { room, act: ACT, rise: 'none', crooked: 0, boil: 0, cast: false, ...options });
  return {
    batch,
    show(lines, f, glow = 0.55, bold = 1, night) {
      const all: Inst[] = [], c = f.cam, high = 2 * Math.tan((c.fov * Math.PI) / 360), least = bold * Math.max(fine, (1.3 * high) / f.height); // never thinner than two and a half pixels, on any screen
      // the lens spreads what is out of focus: so that the line does not drown, it is as much brighter there as it is spread
      const melt = (p: Vec3): number => { const z = depth(p, c); if (z <= c.near || f.quality === 'low') return 1; const disc = c.lens * 0.068 * Math.min(1, Math.abs(1 - c.focus / z)), wide = (2 * Math.max(thin, z * least)) / (z * high); return clamp(0.5 * (disc / wide), 1, z < c.focus ? 1.6 : 4.5); };
      for (const line of lines) { const l = night ? finer(line, night) : line, way = l.map((_, i) => norm(sub(l[Math.min(i + 1, l.length - 1)], l[Math.max(i - 1, 0)]))); for (let i = 0; i + 1 < l.length && all.length < room; i++) { const d = sub(l[i + 1], l[i]); if (len(d) > 1e-6) { const k = night ? night(l[i]) : 0; if (k < 0.78) all.push({ pos: l[i], rot: [...way[i], least * (1 - 0.8 * k)], size: bent(way[i + 1]), own: [...d, thin * (1 - 0.8 * k)], seed: 0.4, tint: k ? mix3([1, 1, 1], DUSK, k) : undefined, glow: glow * melt(l[i]) * (1 - 0.8 * k) }); } } }
      batch.count = all.length; if (all.length) batch.set(all);
    },
  };
}
