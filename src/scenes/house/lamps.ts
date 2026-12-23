/** What the whole house shares, in JS and in GLSL: how it has settled, its clock, and which of its fifty lamps burn. */
import { HOUSE, type Frame } from '../../contracts';
import { clamp } from '../../math';
import { COST } from '../street/times';
import { out, ROOMS } from './plan';

/** Nobody built this house straight: how far a point of it has settled, metres. Her own room, in the middle, stands true. */
export function settle(x: number, y: number): [number, number] {
  const k = 1 - Math.exp(-(x * x / 5 + (y - 12.6) ** 2 / 7));
  return [k * (0.085 * Math.sin(0.19 * y + 0.8) + 0.03 * Math.sin(0.83 * y + 0.4 * x)), k * (0.062 * Math.sin(0.47 * x + 0.71 * y) + 0.036 * Math.sin(1.05 * x - 0.53 * y + 2))];
}
const SETTLE_GL = `
vec2 settle(vec2 q) { float k = 1.0 - exp(-(q.x * q.x / 5.0 + (q.y - 12.6) * (q.y - 12.6) / 7.0));
  return k * vec2(0.085 * sin(0.19 * q.y + 0.8) + 0.03 * sin(0.83 * q.y + 0.4 * q.x), 0.062 * sin(0.47 * q.x + 0.71 * q.y) + 0.036 * sin(1.05 * q.x - 0.53 * q.y + 2.0)); }`;

const by = (s: number): number => Math.floor(s * 15 + 0.01) / 15;
/**
 * 2038, once everybody has left: the clock tells what the finger does to the lamps. 104 nothing; from 171 on it is on the card: how many floors have gone cold, from the roof down (11 = hers too: her window has come out),
 * and how much of that is there (it lifts: all of them come back together); 150 the button has pressed itself.
 */
const cold = (f: Frame): number => (f.held < COST.heat ? 0 : f.held >= COST.her ? HOUSE.high + 1 : Math.min(HOUSE.high, 1 + Math.floor((f.held - COST.heat) / COST.chill)));
const finger = (f: Frame): number => (f.done >= 0 ? 150.2 + Math.min(by(f.done), 9) : f.stop <= 0 ? 104 : 171 + (cold(f) * 16 + Math.round(clamp(f.stop, 0, 1) * 15)) / 2);
/** The whole night before the gate is less than this on the clock of the house: in its first moments the last lamps are switched on, then it stands. */
export const EVE = 0.4;
/** Seconds the house goes by, in fifteen pictures a second: 'three' after its gate (before it 0 to EVE), later always the same evening (100 and more). */
export const houseClock = (f: Frame): number => (f.beat < 4 ? 0 : f.beat === 4 ? (f.done < EVE ? Math.min(by(f.since) / 2, EVE) : Math.min(by(f.done), 90)) : f.beat === 5 ? (f.since < 3 && f.stop <= 0 && f.done < 0 ? 100 + by(f.since) : finger(f)) : 104);
/** So close to your room that the picture ends within the floor above and the floor below: the others, and whatever stands behind the house, need not be drawn. */
export const close = (f: Frame): boolean => { if (f.beat !== 4) return false; const { eye, fwd, fov, shift } = f.cam, D = eye[2] - HOUSE.open, t = Math.tan((fov * Math.PI) / 360) * D, y = eye[1] - (fwd[1] / fwd[2]) * D - shift[1] * t; return y - t > 3 * HOUSE.h + 0.1 && y + t < 6 * HOUSE.h - 0.26; };
/** Everybody leaves, from the top floor down (shout, 0 to 2 s). */
export const leave = (i: number): number => 100 + (HOUSE.high - 1 - Math.floor(i / HOUSE.wide)) * 0.17 + ((i * 0.618) % 1) * 0.12;
const OUT = Array.from({ length: 50 }, (_, i) => { const r = ROOMS.find((q) => q.i === i); return r ? out(r) : 1e4; });
/** clock() = houseClock, carried by the batch. lampOf: a lamp flickers out in its night. dusk: what is left of the colours in a room. */
export const HOUSE_GL = `
float clock() { return mod(fract(uBatch.x), 0.03125) * 1e4; } // the clock of a batch travels in its boil: 1.0001 = one second, 0.0001 = the same, but nothing trembles
float swell() { return floor(fract(uBatch.x) * 32.0) / 31.0; } // and so does the voice of its lamps, in thirty-seconds
const float OUT[50] = float[](${OUT.map((t) => t.toFixed(2)).join(',')});
/** What the finger leaves of the lamps on a floor: they go out from the roof down, hers last of all. */
float spared(bool hers, int floor_) { float c = clock(); if (c < 170.9) return 1.0; int k = int((c - 171.0) * 2.0 + 0.5); return (hers ? k / 16 > ${HOUSE.high} : ${HOUSE.high - 1} - floor_ < k / 16) ? 1.0 - smoothstep(0.0, 0.8, float(k % 16) / 15.0) : 1.0; }
float lampOf(int i) { float c = clock(), s = c - OUT[i]; if (c > 149.9 && c < 159.9) return 1.0; return (s < 0.0 ? 1.0 : s < 0.05 ? 0.25 : s < 0.1 ? 0.7 : 0.0) * spared(i == 22, i / 5); }
/** While we are close to your room the lamps next door burn low: the brightest place is where you sit. */
float hush(int r) { float c = clock(); return r == 22 || c > 90.0 ? 1.0 : 1.0 - 0.42 * smoothstep(7.0, 8.8, c) * (1.0 - smoothstep(12.8, 15.5, c)); }
int roomOf(vec2 q) { return clamp(int(floor(q.y / ${HOUSE.h.toFixed(2)} + 0.004)), 0, 9) * 5 + clamp(int(floor(q.x / ${HOUSE.w.toFixed(2)} + 2.5)), 0, 4); }
vec3 dusk(int i) { return mix(vec3(0.33, 0.30, 0.29), vec3(1.0), lampOf(i)); }
${SETTLE_GL}
vec2 settled(vec2 q) { return settle(q) * (1.0 - 0.85 * smoothstep(6.4, 8.7, clock())); }`;
export const boil = (c: number, still = false, swell = 0): number => (still ? 0 : 1) + Math.round(clamp(swell, 0, 1) * 31) / 32 + c * 1e-4;
/** The lamps speak: a little brighter with every syllable, and once, warmly, when somebody has let them (0 to 1). */
export const swellOf = (f: Frame): number => clamp(0.55 * f.talk + (f.done >= 0 && f.done < 0.35 ? Math.sin(Math.PI * (f.done / 0.35) ** 0.6) : 0), 0, 1);
