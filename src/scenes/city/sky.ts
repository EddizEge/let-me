/**
 * What hangs over the world of 2060 instead of a sun: a lamp as large as the sky. It is the shade of the kitchen (the same one, eight thousand times as large: kitchen/lamp.ts), so low that lamp
 * and planet are in one picture. One sees a rim in the dark, then all of it; its light falls on the world as on a table, and the last red thread hangs out of it like its cord. With every press of the
 * button it flares; "Nobody is needed.", and it goes down with the cities until there is nothing but black.
 */
import { Stuff, type Batch, type Frame, type Stage } from '../../contracts';
import { type Vec3 } from '../../math';
import { lamps } from '../../render/lamps';
import { HOLD, LAMP, lampOver, PLANET } from './dawn';
import { type Work } from './later';
import { Net } from './net';

const TAU = Math.PI * 2, { rim, r: WIDE, top, neck, bulb } = LAMP;
/** It bends a little towards us, or one would not see into it (radians, about the hook of its shade). */
const BOWS = 0.13;
const BOW = `vec3 bow(vec3 p) { p.y -= ${(top + 300).toFixed(1)}; float s = ${Math.sin(BOWS).toFixed(5)}, c = ${Math.cos(BOWS).toFixed(5)}; return vec3(p.x, p.y * c + p.z * s + ${(top + 300).toFixed(1)}, p.z * c - p.y * s - ${(300 * Math.sin(BOWS)).toFixed(1)}); }
vec3 turnb(vec3 n) { float s = ${Math.sin(BOWS).toFixed(5)}, c = ${Math.cos(BOWS).toFixed(5)}; return vec3(n.x, n.y * c + n.z * s, n.z * c - n.y * s); }`;

function shade(gl: WebGL2RenderingContext): ReturnType<Net['mesh']> {
  const net = new Net(), SIDES = 72, turn = (l: [number, number][], part: number, flip = 1): void => { // a profile (radius, height), turned round the axis
    let last: number[] = []; for (const [k, [a, h]] of l.entries()) {
      const [p, q] = [l[Math.max(0, k - 1)], l[Math.min(l.length - 1, k + 1)]], dx = q[0] - p[0], dy = q[1] - p[1], m = Math.hypot(dx, dy) || 1, row = Array.from({ length: SIDES + 1 }, (_, i) => { const w = (i / SIDES) * TAU, c = Math.cos(w), s = Math.sin(w), o = (dy / m) * flip, u = (-dx / m) * flip; return net.at([c * a, h, s * a], [c * o, u, s * o], [i * 0.2, k * 0.2, 0, 0], part); });
      if (k) for (let i = 0; i < SIDES; i++) net.quad(last[i], last[i + 1], row[i + 1], row[i]); last = row;
    }
  };
  net.paint('#4a524f', Stuff.Card); turn([[WIDE, rim], [WIDE * 0.62 + neck * 0.38, rim + (top - rim) * 0.38], [neck, top]], 0);
  net.paint('#2d3230', Stuff.Card); turn([[neck + 16, top - 16], [neck * 0.62, top + 240], [144, top + 290], [128, top + 600], [44, top + 640], [40, top + 5200]], 0);
  net.paint('#ffb566', Stuff.Light); turn(Array.from({ length: 33 }, (_, k): [number, number] => { const x = k / 32; return [(neck - 16) * x + (WIDE - 30) * (1 - x), rim + 8 + (top - rim - 40) * x]; }), 1, -1); // inside
  net.paint('#ffd9a0', Stuff.Light); turn([[WIDE - 30, rim + 8], [WIDE - 10, rim - 16], [WIDE + 12, rim - 6], [WIDE + 14, rim + 22]], 2); // its lip
  net.paint('#fff0d4', Stuff.Light); turn(Array.from({ length: 9 }, (_, k): [number, number] => { const a = (k / 8) * Math.PI; return [Math.sin(a) * 330, bulb - Math.cos(a) * 330]; }), 3);
  return net.mesh(gl, [-WIDE, rim, -WIDE], [WIDE, top + 5200, WIDE]);
}
export interface Sky { batches: Batch[]; update(f: Frame): void }
export function* createSky(stage: Stage): Work<Sky> {
  const when = (f: Frame): boolean => f.beat === PLANET && f.since > 0.5 && f.since < HOLD, options = { rise: 'none', crooked: 0, cast: false } as const, zero: Vec3 = [0, 0, 0];
  const body = stage.batch('sky.lamp', shade(stage.gl), [{ pos: zero, glow: 1, seed: 0.3 }], { ...options, when, act: `${BOW}
void act(inout vec3 p, inout vec3 n, inout One i) { // uBatch.x: how much it burns
  float view = inversesqrt(dot(vec3(uVP[0][1], uVP[1][1], uVP[2][1]), vec3(uVP[0][1], uVP[1][1], uVP[2][1]))), upright = clamp((view - 0.315) / 0.111, 0.0, 1.0); // a telephone has the words up there: while the lamp comes down behind them it only glows
  float on = uBatch.x * mix(1.0, 0.30 + 0.70 * smoothstep(3.9, 5.0, uSince), upright), h = clamp((a_pos.y - ${rim.toFixed(1)}) / ${(top - rim).toFixed(1)}, 0.0, 1.0); p = bow(a_pos); n = turnb(a_nor.xyz);
  if (a_part < 0.5) i.glow = 0.0; else i.glow = max(1e-4, on * (a_part < 1.5 ? mix(0.13, 0.80, h * h) : a_part < 2.5 ? 0.42 : 1.0)); if (uBatch.x < 0.004 && uSince > 4.0) p = vec3(0.0); // black on black, but it would hide its cord
}` });
  yield;
  // a cold line of light along its back, so that the dark has an edge
  const edge = lamps(stage, 'sky.edge', [{ pos: [-5200, 4700, -3600], size: [9000, 3650, 9000], tint: [0.72, 0.82, 1], glow: 0.55, seed: 0.1 }, { pos: [5600, 4700, -3000], size: [9000, 3650, 9000], tint: [0.72, 0.82, 1], glow: 0.3, seed: 0.2 }], { when, act: `void act(inout vec3 p, inout vec3 n, inout One i) { i.glow *= uBatch.x * smoothstep(2.0, 4.0, uSince); }` });
  const batches = [body, edge]; return { batches, update(f) { const on = lampOver(f); for (const b of batches) b.boil = on; } };
}
