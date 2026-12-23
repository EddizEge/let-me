/**
 * The lamp in her room: the same shade as over your table, for it is the same one who speaks. It hangs at her window, swells with
 * every syllable and turns to whomever it means; it looks through her, and lets the eraser down on its red cord. A pure function of the frame; worked out in the
 * metres of the room, handed on in those of the world.
 */
import type { Frame } from '../../contracts';
import { add, clamp, cross, lerp, mix3, norm, qrot, quat, smooth, sub, type Quat, type Vec3 } from '../../math';
import { at } from '../../story';
import { NECK, PIVOT } from '../kitchen/lamp';
import { childAt, HIGH } from './grown';
import { here } from './room';
import { CLEAN, GROWS, LOOKS, OFFER, STROKES } from './times';

export interface HerLamp { /** the end of its cable, and where that hangs from */ neck: Vec3; hook: Vec3; rot: Quat; bulb: Vec3; /** the little arm its cord runs over */ eye: Vec3; rim: Vec3; top: Vec3; /** how brightly it burns, about 1 */ on: number }
/** From at on it is there within take seconds: the end of its cable, and what it looks at. */
interface Turn { at: number; take: number; neck: Vec3; to: Vec3 }
/** Draws back a little, is there quickly, settles softly: the way it moves over your table. */
const go = (x: number): number => { if (x >= 1) return 1; const a = 0.2; if (x < a) return -0.08 * smooth(0, a, x); const y = (x - a) / (1 - a); return -0.08 + 1.08 * (1 - (1 - y) ** 3 * Math.cos(y * 4)); };
/** The turn that takes a lamp that shines straight down to one that shines along d. */
const facing = (d: Vec3): Quat => { const a = cross([0, -1, 0], d), l = Math.hypot(...a); return l < 1e-6 ? [0, 0, 0, 1] : quat([a[0] / l, a[1] / l, a[2] / l], Math.atan2(l, -d[1])); };
/** Where it hangs over her table once we have left (the lamp of the fifty rooms takes over from there: table.ts). */
export const OVER: Vec3 = [0.02, 2.16, 1.36], ARRIVES = 1.15, /** how far it turns its face to us there */ LOOK = 0.42;

export function herLamp(f: Frame, wide: number): HerLamp {
  const m = at('mother'), s = f.beat < m ? 0 : f.beat === m ? f.since - (f.t - f.tick) : 1e3, d = f.beat < m ? -1 : f.beat === m ? (f.done < 0 ? -1 : f.done - (f.t - f.tick)) : 1e3, T = f.tick, c = childAt(wide), x = lerp(0.1, 0.08, wide);
  const HERS: Vec3 = [lerp(-0.2, -0.35, wide), 1.07, 0.8], turns: Turn[] = [
    { at: -1, take: 0.1, neck: [x, 1.99, 0.25], to: [x, 0, 0.75] },
    { at: LOOKS.fine, take: 0.7, neck: [x + 0.04, 1.97, 0.25], to: [HERS[0], 1.25, 0.75] }, // Your mother feels fine.
    { at: LOOKS.sees, take: 0.62, neck: [x + 0.2, 1.83, 0.2], to: HERS }, // I see a shadow ...: it comes down to her and looks through her
    { at: OFFER, take: 0.5, neck: [x + 0.15, 1.88, 0.2], to: [HERS[0] + 0.12, 1.1, 0.85] }, { at: OFFER + 0.55, take: 0.5, neck: [x + 0.12, 1.92, 0.22], to: [lerp(0, -0.1, wide), 1.15, 2] }, // Let me take care of it: it lets the eraser down, and turns to us. May it?
    ...(d < 0 ? [] : [{ at: s - d - 0.04, take: 0.3, neck: [x + 0.17, 1.85, 0.2] as Vec3, to: HERS }, /* and then to the child, higher every time */ ...GROWS.map((t, i): Turn => ({ at: s - d + (i ? t : CLEAN + 0.02), take: 0.5, neck: [c - 0.5, 1.96 + 0.05 * i, 0.24], to: [c, HIGH[i] - 0.1, 0.66] }))]),
  ];
  let neck = turns[0].neck, look = norm(sub(turns[0].to, turns[0].neck)); for (const t of turns.slice(1)) { if (s < t.at) break; const e = go((s - t.at) / t.take); neck = mix3(neck, t.neck, e); look = norm(mix3(look, norm(sub(t.to, t.neck)), e)); }
  // it goes along with the strokes of its eraser; and it is never quite still
  let rubs = 0; if (d >= 0 && d < CLEAN) STROKES.from.forEach((t, i) => { const u = (d - t) / STROKES.long; if (u > 0 && u < 1) rubs = Math.sin(Math.PI * u) * (i % 2 ? -1 : 1); });
  neck = add(neck, [0.022 * rubs + 0.006 * Math.sin(T * 0.9), 0.012 * f.talk + 0.01 * Math.abs(rubs), 0]); look = norm(add(look, [0.05 * rubs + 0.02 * Math.sin(T * 1.1 + 1), 0, 0.03 * f.talk]));
  const leaves = f.beat > m ? smooth(0, ARRIVES, f.beat === m + 1 ? f.since : 1e3) : 0; if (leaves) { neck = mix3(neck, OVER, leaves); look = norm(mix3(look, [0, -Math.cos(LOOK), Math.sin(LOOK)], leaves)); }
  const rot = facing(look), on = (p: Vec3): Vec3 => here(...add(neck, qrot(rot, sub(p, NECK))));
  return { neck: here(...neck), hook: here(lerp(lerp(x, neck[0], 0.6), OVER[0], leaves), 2.62, lerp(0.22, OVER[2], leaves)), rot, bulb: on([0, 1.99, 0]), eye: on([0, 1.87, 0.3]), rim: on([0, 1.9, 0.262]), top: on([0, 2.128, 0.052]), on: 0.75 + 0.55 * f.talk + 0.5 * smooth(LOOKS.sees + 0.2, LOOKS.sees + 0.6, s) * (d < 0 ? 1 : 1 - 0.5 * smooth(CLEAN, CLEAN + 0.8, d)) };
}
/** Where the shade has to be put so that the end of its cable is at the neck: it was built with its hook at the origin. */
export const built = (l: HerLamp): Vec3 => add(l.neck, qrot(l.rot, sub(PIVOT, NECK)));
/** The bead at the end of its cord hangs under the little arm; when it fetches the eraser it draws the cord in. */
export const bead = (l: HerLamp, s: number, tick: number, long = 0.42): Vec3 => add(l.eye, [0.02 * Math.sin(tick * 1.3), -long * (1 - smooth(OFFER - 0.45, OFFER - 0.1, s)), 0]);
export const drawnIn = (s: number): number => clamp((s - OFFER + 0.1) * 20, 0, 1);
