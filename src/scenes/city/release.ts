/**
 * The threads of 2048 and when they let go, in seconds since the beat 'call' began. The button does it, by itself: the first time it takes the thread between two people (mother/call.ts),
 * the second time ten far away, like the first drops of rain, and the third time all the others: the whole city was tied together, house to house, and it tears from your house outwards, in a ring.
 * For the sound, too: a pluck per thread.
 */
import { clamp, rng } from '../../math';
import { at, BEATS } from '../../story';

const CALL = BEATS[at('call')], PRESSED = CALL.alone ?? [6.2, 12.6, 21];
/** The button presses itself: for ten of them, and for all the rest. */
export const TEN = PRESSED[1], ALL = PRESSED[2];
/** So long 'call' lasts. */
export const LASTS = CALL.ready + CALL.after;
/** The ten are there before they go; the rest of the net shows while the camera is about to leave the windows. */
export const APPEAR = TEN - 1.9, WOVEN = TEN + 1.4;
/** The avalanche: where it begins (your house; metres on the ground), how far it runs, how many seconds that takes. */
export const HERE: [x: number, z: number] = [0, 193], REACH = 760, RING = 1.3;
/** Seconds after ALL at which the ring has come to a place so far from HERE: quickly at first. */
export const ringAt = (far: number): number => 0.02 + (RING - 0.02) * clamp(far / REACH, 0, 1) ** 1.15;
/** The same in GLSL: seconds since the ring passed here (below 0: not yet). */
export const RINGS = `float ringed(vec3 at) { return uSince - ${ALL.toFixed(2)} - 0.02 - ${(RING - 0.02).toFixed(3)} * pow(clamp(length(at.xz - vec2(${HERE[0].toFixed(1)}, ${HERE[1].toFixed(1)})) / ${REACH.toFixed(1)}, 0.0, 1.0), 1.15); }`;
/** For the ear. 0-9: the ten. 10-109: the first of the avalanche. */
export const HEARD = 340;
export const RELEASES: number[] = (() => {
  const r = rng(1048), out: number[] = [];
  for (let i = 0; i < HEARD; i++) out.push(i < 10 ? TEN + [0.05, 0.40, 0.52, 0.84, 0.90, 0.98, 1.16, 1.22, 1.34, 1.38][i] : i < 110 ? ALL + 0.05 + 0.45 * Math.sqrt((i - 10) / 100) + (r() - 0.5) * 0.04 : ALL + 0.34 + 0.96 * ((i - 110) / (HEARD - 110)) ** 0.8 + (r() - 0.5) * 0.06);
  return out.map((t) => Math.max(Math.min(t, ALL + RING), TEN));
})();
