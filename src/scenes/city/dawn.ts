/**
 * The clocks of 2060: how the planet turns, the one lamp that hangs over it, the order by which everything moves, and how the lights go out. All of them hang on the times
 * in story.ts. Pure functions of the frame: the city turns with turnOf, the light plan (render/light.ts) takes the direction of its big lamp from planetSun and its strength from lampOver.
 */
import { type Frame } from '../../contracts';
import { clamp, lerp, norm, smooth, type Vec3 } from '../../math';
import { at, BEATS } from '../../story';

export const PLANET = at('planet');
const BEAT = BEATS[PLANET], WORDS = BEAT.lines[BEAT.lines.length - 1]?.at ?? 8.6;
/** So long the planet is alone; then the room comes. */
export const HOLD = BEAT.ready + BEAT.after;
/** "Nobody is needed." is written: from DUSK[0] on the cities go out, continent after continent, from the far side of the world towards your house; at DUSK[1] all of them are dark. Last of all, at OUT, your window. From STILL on nothing moves any more. */
export const OUT = HOLD - 1.8, DUSK: [number, number] = [WORDS + 0.35, OUT - 0.3], STILL = HOLD - 1.0;
/** The three windows on top of the world go out: your child's with its line, your mother's, and at last yours. */
export const WINDOWS: [number, number, number] = [WORDS + 0.3, (WORDS + 0.3 + OUT) / 2 + 0.05, OUT];
/** Seconds since the camera left the city for the planet; in the room nothing here moves any more. */
export const flight = (f: Pick<Frame, 'beat' | 'since'>): number => (f.beat < PLANET ? 0 : f.beat === PLANET ? Math.min(f.since, HOLD) : HOLD);
/** Integral of smooth(a, b, x) from far left to x. */
const swept = (a: number, b: number, x: number): number => { const s = clamp((x - a) / (b - a), 0, 1); return (b - a) * (s * s * s - s * s * s * s * 0.5) + Math.max(0, x - b); };

/** Radians the planet has turned about its axis (the line through the house and the lamp) in the end: this side of it is the one that was made to be looked at. */
const TURNED = 0.4224;
/** And as it stands in the middle of the long look at it: for this moment the map was drawn. */
export const REST = 0.2574;
/** It begins to turn as the camera leaves, slows down as a globe does, and stops while the last lights go out. */
const turning = (s: number): number => swept(1.2, 5, s) - swept(WORDS, STILL - 0.2, s);
export const turnAt = (s: number): number => (TURNED * turning(s)) / turning(STILL);
/** A puppet: with every press something runs down the strings, and when it arrives the whole world gives a little jerk, once to the left and once to the right. */
const jerk = (s: number): number => { let k = 0; (BEAT.alone ?? []).forEach((p, i) => { const x = s - p - 0.2; if (x > 0 && x < 1.1) k += (i % 2 ? -1 : 1) * 0.05 * Math.sin(x * 13) * Math.exp(-x * 5.5) * (1 - smooth(0.8, 1.1, x)); }); return k * smooth(1.5, 4.2, s); };
export const turnOf = (f: Pick<Frame, 'beat' | 'since'>): number => turnAt(flight(f)) + (f.beat === PLANET ? jerk(f.since) : 0);

/**
 * There is no sun and no moon in 2060. Over the world hangs a lamp, as large as the sky: the lamp of your kitchen, in the size of the one of 2076. Metres of the world: its rim (height, radius), its top, its bulb.
 * It is hung so low that both, lamp and planet, are in one picture; when the camera comes nearer in the end it leaves the picture at the top, and only its cord stays.
 */
export const LAMP = { rim: 1500, r: 1920, top: 3276, neck: 440, bulb: 2236 };
/** How much it burns, 0..1.3: it comes up as the city sinks away, it answers to every press of the button, and it goes down with the cities. (GLSL: over.) */
export function lampOver(f: Pick<Frame, 'beat' | 'since'>): number {
  if (f.beat !== PLANET) return 0; const s = f.since; let k = 0; for (const p of BEAT.alone ?? []) { const x = s - p; if (x > 0 && x < 1.2) k = Math.max(k, smooth(0, 0.07, x) * Math.exp(-x * 3.2)); }
  return smooth(0.3, 2.4, s) * (1 + 0.35 * k) * lerp(1, 0.16, smooth(WORDS, DUSK[1], s)) * (1 - smooth(OUT - 0.1, OUT + 0.5, s));
}
/** Towards that lamp, as the big light of the picture: the evening of 2048 climbs until it stands over the pole, a little behind it: its light lies on the top of the world as on a table, and the side we see is a night with all its cities. */
const SUNS = { az: [-1.75, -2.60], el: [0.40, 1.22], from: 0.2, to: 3.6 };
export function planetSun(f: Pick<Frame, 'beat' | 'since'>): Vec3 {
  const x = smooth(SUNS.from, SUNS.to, flight(f)), a = lerp(SUNS.az[0], SUNS.az[1], x), e = lerp(SUNS.el[0], SUNS.el[1], x); return norm([Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]);
}
const n = (x: number): string => x.toFixed(3);
/** The same in GLSL: sun(c), c = seconds of the flight. */
export const SUN = `vec3 sun(float c) { float x = smoothstep(${n(SUNS.from)}, ${n(SUNS.to)}, c), a = mix(${n(SUNS.az[0])}, ${n(SUNS.az[1])}, x), e = mix(${n(SUNS.el[0])}, ${n(SUNS.el[1])}, x); return vec3(sin(a) * cos(e), sin(e), cos(a) * cos(e)); }`;
/** The clock of everything small that moves in 2060 (GLSL): from STILL on it stands. */
export const TICKS = `float ticks() { return uT - max(uSince - ${n(STILL)}, 0.0); }`;

/**
 * The order of 2060: one clock for every wheel in the world. Each time the button presses itself everything moves on by one place and stands. By turns: rails, then ring streets, as if one traffic light
 * hung over the whole planet. Nobody starts a little later than the others: that is what is wrong with it. (The words speak of the trains at the fifth press: it is theirs.) "Nobody is needed.": it has moved for the last time.
 */
export const TACTS: number[] = [...(BEAT.alone ?? [])];
const N = TACTS.length, floats = (l: number[]): string => `float[${N}](${l.map(n).join(', ')})`;
/** tact(0): ring streets, tact(1): rails. x: moves made (whole while they stand), y: 1 while the light is theirs, z: how fast they are just now. */
export const TACT = `const float TACTS[${N}] = ${floats(TACTS)}, MOVES[${N}] = ${floats(TACTS.map((t, i) => Math.min(0.6, (TACTS[i + 1] ?? HOLD) - t - 0.06)))};
vec3 tact(int g) {
  vec3 o = vec3(0.0); for (int k = 0; k < ${N}; k++) { float t = uSince - TACTS[k]; if (t <= 0.0) break; if ((k & 1) == g) { o.y *= 1.0 - smoothstep(0.0, 0.09, t); continue; }
    float x = clamp(t / MOVES[k], 0.0, 1.0), y = 1.0 - x; o.x += x < 0.5 ? 8.0 * x * x * x * x : 1.0 - 8.0 * y * y * y * y; o.z = x < 1.0 ? sin(3.14159 * x) : 0.0; o.y = smoothstep(0.0, 0.09, t); }
  return o;
}`;
/** The last thread and its bead over the house: metres to the side. It has just been pulled up, so it swings; when the window goes out it hangs still. (The bead the kitchen draws hangs in the middle of this one: no wider than this one hides it.) */
export const SWAY = `float sway() { return uStory <= ${PLANET - 1}.0 || uStory > ${PLANET}.0 || uSince <= 0.0 ? 0.0 : 19.0 * smoothstep(3.7, 4.3, uSince) * (0.4 + 0.6 * exp(-max(uSince - 4.3, 0.0) / 1.6)) * (1.0 - smoothstep(${n(OUT - 0.9)}, ${n(STILL)}, uSince)) * sin((uSince - 3.9) * 3.1); }`;
