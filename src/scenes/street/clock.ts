/** The clock of the square. It travels in the boil of the batches, so the scene needs no uniform of its own. */
import { COSTS, type Frame } from '../../contracts';
import { clamp, smooth } from '../../math';
import { at } from '../../story';
import { COST } from './times';

const SHOUT = at('shout'), F = 12, G = 20, H = 15, HUSH = 0.9; // HUSH: seconds after the card has begun to turn over nobody moves any more
let last = 0, back = false;
/** Is the light on its way back? The dark spreads from the middle to the edge, and so does the light when the finger lifts: which of the two it is, is the only thing remembered from one picture to the next. */
export function coming(f: Frame): boolean { const s = f.beat !== SHOUT || f.done >= 0 ? 0 : f.stop; back = s < last - 1e-4 ? true : s > last + 1e-4 ? false : back; last = s; return back; }
const turned = (f: Frame): number => Math.max(0, f.turn - HUSH);
/** Seconds they have been here, without those in which everything holds its breath. */
export const awake = (f: Frame): number => (f.beat > SHOUT ? 20 : clamp(f.since - Math.max(f.done, 0) - turned(f), f.done >= 0 ? 5 : 0, 80));
/** Twelve pictures a second while they shout; twenty once the button has pressed itself, and from then on nothing trembles any more. */
export function boil(f: Frame): number {
  if (f.beat < SHOUT) return 0; const over = f.beat > SHOUT || f.done >= 0, stop = over ? 0 : clamp(f.stop, 0, 1);
  const rest = over ? Math.floor(Math.min(f.beat > SHOUT ? 20 : f.done, 60) * G + 0.01) + (f.beat === SHOUT && f.held >= COSTS.slip - 1e-3 ? 8192 : 0) : Math.round(stop * 15) * 1024 + (coming(f) && stop > 0 ? 512 : 0) + Math.min(511, Math.floor(f.held * H + 0.01)), a = Math.floor(awake(f) * F + 0.01);
  return (over ? 0 : 1) + ((a > 511 ? 256 + (a % 256) : a) * 16384 + rest) / 8388608; // whoever waits longer than 42 s sees them shout the same twenty seconds again
}
/** 1 = a lamp burns, 0 = the finger has put it out. r = how far from the middle it is, 0..1. */
export function burns(f: Frame, r: number): number { if (f.beat !== SHOUT || f.done >= 0) return 1; const back = coming(f), k = back ? 1 - f.stop : f.stop, w = clamp((k - 0.72 * r - 0.04) / 0.16, 0, 1), e = w * w * (3 - 2 * w); return back ? e : 1 - e; }
/** The child hangs on to the cord of the lamp and pulls, three times, hard. 0..1 */
const TUG = [0.7, 1.25, 1.8].map((t) => COST.child + t);
export function tug(held: number): number { const h = Math.floor(held * H + 0.01) / H; return Math.max(...TUG.map((t) => smooth(0, 0.13, h - t) * (1 - smooth(0.24, 0.45, h - t)))); }
/** What the lamp does (radians, to the side): it is dragged along, swings back and hangs still again. It does not go on. */
export const sway = (held: number): number => -0.34 * tug(held) + TUG.reduce((a, t) => { const u = held - t - 0.34; return a + (u > 0 ? 0.26 * Math.sin(u * 8.5) * Math.exp(-2.4 * u) : 0); }, 0);
const D = (t: number): string => t.toFixed(2);
/** since() stops where everything froze; done() = -1 before. shake: how somebody pushes, jumps and leans while shouting: sideways, up, tilt. */
export const CLOCK = `
int ticks() { return int(fract(uBatch.x) * 8388608.0 + 0.5); }
bool over() { return uBatch.x < 1.0; }                                                    // the button has pressed itself
float since() { return float(ticks() / 16384) / ${F}.0; }
float done() { return over() ? float(ticks() % 8192) / ${G}.0 : -1.0; }
float stop() { return over() ? 0.0 : float((ticks() / 1024) % 16) / 15.0; }
bool slipped() { return over() ? (ticks() / 8192) % 2 == 1 : ticks() % 512 >= ${COSTS.slip * H}; }                 // the card has been taken out of the hand
float held() { return over() ? (slipped() ? ${COSTS.slip.toFixed(1)} : 0.0) : float(ticks() % 512) / ${H}.0; }
float h1(float n) { return fract(sin(n * 127.1 + 3.7) * 43758.5453); }
/** How much they still stand there as the dark has left them. When the card has slipped the light comes back, but nobody goes on as if nothing had been: their signs stay down until the lamp wants them, and then they come up slowly and not all the way. */
float pose(float seed) { if (!slipped()) return stop(); if (!over()) return 1.0; float d = done(), k = clamp((d - 0.12 - 0.45 * h1(seed * 1.3)) / 0.85, 0.0, 1.0); return (1.0 - 0.70 * k * k * (3.0 - 2.0 * k)) * (1.0 - smoothstep(4.2, 5.6, d)); }
/** The light is back and hurts: they look up at the lamp, a hand over their eyes. */
float awe(float seed) { return slipped() ? (over() ? 1.0 - smoothstep(0.1, 0.7, done() - 0.45 * h1(seed * 1.3)) : 1.0 - smoothstep(0.15, 0.75, stop() + 0.3 * h1(seed * 2.9) - 0.15)) : 0.0; }
/** How far from the middle (0..1) it is dark already: a step further with everything that stops, until with the planes there is no lamp left. */
float dark() { float h = held(); return 0.38 + 0.24 * smoothstep(${D(COST.heat)}, ${D(COST.heat + 0.5)}, h) + 0.24 * smoothstep(${D(COST.brake)}, ${D(COST.brake + 0.5)}, h) + 0.32 * smoothstep(${D(COST.planes - 0.2)}, ${D(COST.planes + 0.4)}, h); }
/** 1 = a lamp burns, 0 = the finger has put it out: from the middle (r = 0) to the edge (1); the light comes back the same way. */
float burns(float r) { bool b = !over() && (ticks() / 512) % 2 == 1; float s = stop(), k = b ? 1.0 - s : s, w = smoothstep(0.72 * r + 0.04, 0.72 * r + 0.20, k); return 1.0 - (b ? 1.0 - w : w) * smoothstep(r, r + 0.14, dark()); }
float aside(vec2 at) { return clamp(abs(at.x) / (95.6 - at.y) * 2.2, 0.0, 1.0); }
// What the finger does to people; all of it runs backwards when it lifts. They fall silent, their signs sink a little; glad: for one moment; then low: the signs go down; lost: they look around; to the child.
float glad(float seed) { float h = held() - 0.25 * h1(seed * 3.3); return pose(seed) * smoothstep(0.35, 0.60, h) * (1.0 - smoothstep(1.15, 1.60, h)); }
float low(float seed) { float h = held() - 0.25 * h1(seed * 3.3); return pose(seed) * max(0.22 * smoothstep(0.0, 0.3, h) * (1.0 - glad(seed)), smoothstep(1.15, 1.75, h)); }
float fold(float down) { return sin(3.1416 * clamp(down, 0.0, 1.0)); } // on their way down the hands come past the chest, not out at the sides
float lost(float seed) { return pose(seed) * smoothstep(1.6, 2.4, held()); }
/** The heating has stopped: they draw in their heads, fold their arms and move closer together. */
float freeze(float seed) { return stop() * smoothstep(${D(COST.heat + 0.15)}, ${D(COST.heat + 1.0)}, held() - 0.5 * h1(seed * 6.7)); }
float child(float seed) { return (slipped() ? (over() ? 1.0 - smoothstep(0.15, 1.0, done()) : 1.0) : stop()) * smoothstep(${COST.child.toFixed(2)}, ${(COST.child + 0.55).toFixed(2)}, held() - 0.4 * h1(seed * 5.1)); }
float tug() { vec3 h = held() - vec3(${TUG.map((t) => t.toFixed(2)).join(', ')}), k = smoothstep(0.0, 0.13, h) * (1.0 - smoothstep(0.24, 0.45, h)); return max(k.x, max(k.y, k.z)); }
vec3 shake(float seed, float s) { float a = s * (6.0 + 3.4 * h1(seed * 7.3)) + seed * 40.0, b = s * 2.1 + seed * 19.0, g = glad(seed); return vec3(0.07 * sin(a * 0.5) + 0.05 * sin(b), 0.075 * abs(sin(a)), 0.13 * sin(a * 0.5 + 0.8) + 0.06 * sin(b * 1.7)) * (1.0 - pose(seed)) + vec3(0.03 * sin(a), 0.17 * abs(sin(held() * 9.0 + seed * 20.0)), 0.07 * sin(a * 0.7)) * g; }
/** They all come out of one door: where somebody who will stand at spot is now; z = how far along, 0 = still inside. */
vec3 comes(vec2 spot, float seed, float s) { spot.x += 0.34 * freeze(seed) * ((floor(spot.x / 1.9) + 0.5) * 1.9 - spot.x); float far = length(spot - vec2(0.0, 20.5)), u = clamp((s - 0.05 - 0.5 * h1(seed * 3.1)) / (0.40 + far * 0.0185), 0.0, 1.0), e = 1.0 - pow(1.0 - u, 2.4); return vec3(mix(vec2((h1(seed * 5.7) - 0.5) * 2.2, 20.3), spot, e), u); }
float ease(float k) { k = clamp(k, 0.0, 1.0); return k < 0.5 ? 8.0 * k * k * k * k : 1.0 - 8.0 * pow(1.0 - k, 4.0); }`;
