/**
 * The lamp of both kitchens as it moves: a pure function of the frame, shared by the scene that draws it, the light
 * that comes from it (render/light.ts) and the finger that pulls it (ui/cord.ts). Room metres; world = HOME + p in 2026, big(p) in 2076.
 *
 * It is the one who speaks. It has no face, so it does everything with its shade: it turns to whomever it means, bows, leans down to a child, narrows its
 * light on what it wants to show. Like every good animated lamp it first draws back a little, is there quickly, and settles softly.
 */
import { BEAD, BULB, ROOM, type Frame } from '../../contracts';
import { add, clamp, lerp, mix3, qmul, quat, qrot, smooth, sub, type Quat, type Vec3 } from '../../math';
import { at as beatNo } from '../../story';
import { ASIDE, RISES, SLOTS } from './places';

export interface Lamp {
  bulb: Vec3; /** axis of the cone of light, unit */ down: Vec3; /** how wide that cone is: cosine of half its angle where the light is still whole, and where it ends */ cone: [number, number];
  /** 0 dark .. 1 lit, in three uneven steps; for a moment more than 1 when somebody has let it help */ on: number;
  /** the wooden bead at the end of the cord */ bead: Vec3;
  /** the end of the cable, where the shade turns; how the shade is turned; where the cord leaves it */ neck: Vec3; rot: Quat; eye: Vec3;
}
/** The shade: rim (radius, height) and top. */
export const SHADE = { r: 0.24, rim: 1.908, top: 2.13, neck: 0.055 };
export const PIVOT: Vec3 = [0, ROOM.height, 0], NECK: Vec3 = [0, 2.185, 0];
const EYE: Vec3 = [0, 1.87, BEAD[2]], LENGTH = EYE[1] - BEAD[1], CABLE = PIVOT[1] - NECK[1], WIDE = 60;

/** One thing it does: from at on, within take seconds, it turns to a point in the room (null = it just hangs there). */
interface Turn { at: number; take?: number; to: Vec3 | null; /** how much of the turn the cable follows */ lean?: number; /** or where the cable hangs itself, towards +x and +z (radians): in front of a thing, to look back at it */ hang?: [number, number]; /** how far it comes down (m) */ low?: number; /** half the angle of its light, degrees */ wide?: number }
/** [the shade towards +x, towards +z (radians from straight down), the cable the same, how low, how wide] */
type State = [number, number, number, number, number, number];
const REST: State = [0, 0, 0, 0, 0, WIDE];
const vec = (d: Vec3): [number, number] => { const h = Math.hypot(d[0], d[2]), a = Math.atan2(h, -d[1]); return h < 1e-6 ? [0, 0] : [(d[0] / h) * a, (d[2] / h) * a]; };
const spin = (x: number, z: number): Quat => { const a = Math.hypot(x, z); return a < 1e-6 ? [0, 0, 0, 1] : quat([-z / a, 0, x / a], a); };
function state(t: Turn): State {
  const low = t.low ?? 0, wide = t.wide ?? WIDE; if (!t.to) return [0, 0, 0, 0, low, wide];
  const c = t.hang ?? vec(sub(t.to, PIVOT)).map((v) => v * (t.lean ?? 0.4)), n = add(PIVOT, qrot(spin(c[0], c[1]), [0, -CABLE - low, 0])); return [...vec(sub(t.to, n)), c[0], c[1], low, wide];
}
/** Draws back, goes, and swings a little past it. */
const go = (x: number): number => { if (x >= 1) return 1; const a = 0.2; if (x < a) return -0.07 * smooth(0, a, x); const y = (x - a) / (1 - a); return -0.07 + 1.07 * (1 - (1 - y) ** 3 * Math.cos(y * 4)); };
function turns(from: State, list: Turn[], s: number): State {
  let now = from; for (const t of list) { if (s < t.at) break; const e = go((s - t.at) / (t.take ?? 0.6)), to = state(t); now = now.map((v, i) => (i === 5 ? lerp(v, to[i], clamp(e, 0, 1)) : lerp(v, to[i], e))) as State; } return now;
}

/** Whom and what it looks at. */
const YOU: Vec3 = [0, 1.02, 1.9], PARENT: Vec3 = [-0.29, 1.12, -0.45], KID: Vec3 = [0.59, 0.98, -0.06], MODEL: Vec3 = [0.05, 0.83, 0.06], TASKS: Vec3 = [0.05, 0.95, 0.09];
const LAMP: Turn[] = [
  { at: 0.62, take: 0.7, to: YOU, lean: 0.12, low: 0.3, wide: 58 }, // Hi.
  { at: 2.3, take: 0.5, to: [0, 0.74, 0.62], lean: 0.5, low: 0.34, wide: 58 }, { at: 3.0, take: 0.7, to: YOU, lean: 0.12, low: 0.3, wide: 58 }, // In here, I'm the lamp: a bow
  { at: 4.7, take: 0.62, to: PARENT, lean: 0.45, low: 0.04, wide: 36 }, // That's you.
  { at: 7.35, take: 0.62, to: KID, lean: 0.45, low: 0.08, wide: 37 }, // And that's your kid.
  { at: 10.3, take: 0.75, to: [0, 0.74, 0.3], lean: 0.2, wide: 56 }, // You asked me ...
  { at: 13.5, take: 0.7, to: MODEL, lean: 0.6, low: 0.2, wide: 25 }, { at: 14.65, take: 0.8, to: [0, 1.02, 0], hang: [0.02, 0.4], low: 0.04, wide: 30 }, // I built you a model: at the drawing; then it bends over what gets up from it
];
/** 'work': it looks at the parent, at the tower, and bends down to the one it offers its help. Then at the paper that flies away, and at the two. */
const WORK: Turn[] = [{ at: 0.05, take: 0.3, to: [-0.36, 1.0, -0.3], lean: 0.75, wide: 52 }, { at: 3.5, take: 0.55, to: [0.02, 1.3, -0.12], lean: 0.6, wide: 46 }, { at: 5.0, take: 0.65, to: [-0.4, 1.04, -0.36], lean: 0.82, low: 0.17, wide: 50 }];
const DONE = (f: Frame): Turn[] => [{ at: 0.05, take: 0.5, to: [0.05, 0.9, 0], lean: 0.3, low: -0.12, wide: 62 }, { at: 1.3, take: 0.6, to: [0.62, 1.35, -0.45], lean: f.width < f.height * 0.7 ? -0.42 : -0.22, low: -0.12, wide: 60 }]; // out of the way of the child, who needs the room on a telephone
/** 'kid': bent over the sheet, to the one, to the other, down to whom it asks; then over the circle, up to make room for what comes out of it, and in the end down to the child: the two of them are friends. */
const KIDS: Turn[] = [{ at: 0.05, take: 0.3, to: TASKS, hang: [0.04, 0.6], low: 0.16, wide: 47 }, { at: 3.1, take: 0.6, to: [-0.3, 1.0, -0.3], lean: 0.3, wide: 52 }, { at: 4.9, take: 0.65, to: [-0.4, 1.06, -0.36], hang: [-0.2, 0.2], low: 0.17, wide: 50 }];
const SHOWS: Turn[] = [{ at: 0, take: 0.45, to: [-0.055, 0.95, 0.09], hang: [-0.05, 0.62], low: 0.2, wide: 20 }, { at: 0.5, take: 0.6, to: [0.04, 0.9, 0], lean: 0, low: -0.1, wide: 57 }, { at: 7.55, take: 0.75, to: [0.54, 0.96, -0.06], lean: 0.75, low: 0.32, wide: 31 }];

/** Seen through the window as we leave, it stays with the child; only when the window is a small bright spot across the street does it light the whole room. */
const STAYS: Turn[] = [{ at: 0.3, take: 1.1, to: [0.42, 0.94, -0.04], lean: 0.55, low: 0.2, wide: 41 }, { at: 1.35, take: 0.9, to: [0.2, 0.9, 0], lean: 0.3, wide: 58 }];

/** 'keep', the same evening: over the model, at the two who breathe out, along the four things, and up to the one who has to choose. */
const KEEP = beatNo('keep'), KEEPS: Turn[] = [{ at: 1.3, take: 0.75, to: [ASIDE, 1.04, 0], hang: [0.02, 0.32], low: 0.04, wide: 45 }, { at: 3.6, take: 0.8, to: [0.02, 1.02, -0.2], lean: 0.2, wide: 57 }, ...RISES.map((at, i): Turn => ({ at: at - 0.25, take: i ? 0.36 : 0.5, to: [SLOTS[i][0] * 0.5, 0.8, 0.28], lean: 0.6, low: 0.05, wide: 53 })), { at: 9.1, take: 0.7, to: [-0.12, 1.0, 0], lean: 0.3, wide: 58 }], LISTENS = KEEPS[KEEPS.length - 1];
/** Over one of the four. */
const AIMS = SLOTS.map(([x, y, z], i): Turn => ({ at: 0, take: 0.35, to: [x, y + (i % 2 ? 0 : 0.05), z], lean: 0.62, low: 0.2, wide: 25 }));
const TOGETHER: Vec3 = [0.42, 1.07, 0];
/** It has been taken: the light goes with it, to where the two are now. */
const TAKEN = (i: number): Turn[] => [{ ...AIMS[i], take: 0.2 }, { at: 0.35, take: 0.7, to: i === 1 ? TOGETHER : [-0.27, 1.0, -0.1], lean: 0.3, wide: 52 }, { at: 3.1, take: 0.8, to: TOGETHER, lean: 0.3, wide: 54 }];
/** 'end': it comes down a little and to the front, and its cord with it, under the hand of the one who sits there. */
const YOURS: Turn[] = [{ at: 0.15, take: 1.0, to: [0, 0.98, 0.35], hang: [0, 0.27], low: 0.13, wide: 72 }];
/** How much it heeds each of the four, 0..1: the only thing here that is remembered from picture to picture, for a pointer may change its mind at any time. */
const heed = { tick: -1, w: [0, 0, 0, 0] };
export function heeds(f: Frame): number[] {
  if (f.beat !== KEEP) heed.w = [0, 0, 0, 0];
  else if (f.tick !== heed.tick) { const e = 1 - Math.exp(-clamp(f.tick - heed.tick, 0, 0.2) * 12); heed.w = heed.w.map((w, i) => w + ((f.aim === i ? 1 : 0) - w) * e); }
  heed.tick = f.tick; return heed.w;
}

/** The child takes the lamp by the bead of its cord, as one takes a hand (2029, seconds after the press), and lets go when we leave (seconds of the next beat). */
export const HAND = { at: [0.38, 1.14, 0.13] as Vec3, takes: 8.15, leaves: 0.25 };
/** When the pencil of the parent leaves for the light, and how long it is on its way. */
export const PULLS = 7.95, GONE = 1.2;
const taken = (f: Frame): number => { const b = f.beat - beatNo('kid'); return b === 0 && f.done > 0 ? smooth(HAND.takes - 0.1, HAND.takes + 0.1, steps(f.done)) : b === 1 ? 1 - smooth(HAND.leaves, HAND.leaves + 0.25, steps(f.since)) : 0; };

/** twelve pictures a second: it was made by hand, both times */
const steps = (s: number): number => Math.floor(s * 12 + 1e-3) / 12;
/** Seconds since the last click of this lamp; long ago when nobody touched it. */
const since = (f: Frame, year: 2026 | 2076): number => { const s = year === 2076 ? -1 : f.beat === 0 ? (f.done < 0 ? f.ended : f.done) : f.beat === KEEP ? f.since : -1; return s < 0 ? 1e3 : steps(s); };
/** The swing the click leaves behind: about seven seconds, sideways and a little towards us. The last pull was the harder one. */
const swing = (s: number, big: number, long = 2.2): [number, number] => { if (s <= 0 || s > 30) return [0, 0]; const w = (Math.PI * 2) / 1.86, d = Math.exp(-s / long) * big; return [d * Math.sin(s * w), -0.42 * d * Math.sin(s * w * 1.07 + 0.5) + 0.2 * d]; };
/** 2076: the cord is a hand's breadth shorter, so that what hangs on it is clear of the globe. */
const SHORT = 0.08;
/** The viewer has put it out: the wire still glows for so long. It stays dark, but not for long: the morning comes, from the window (render/light.ts). Much later the tag goes back to the cord. */
export const EMBER = 0.3, DAWN = 1.4, TAG = 9;
/** Forty sheets fly past it (work): the lamp sways in their wind, and its light goes through the whole room. */
const wind = (f: Frame, year: number, late: number, more = 1): [number, number] => { if (year !== 2026 || f.beat !== beatNo('work') || f.done < 0) return [0, 0]; const s = steps(f.done + 0.15 - late), k = smooth(0.7, 1.8, s) * (1 - smooth(3.4, 5.2, s)) * more, w = (Math.PI * 2) / 1.86; return [k * 0.1 * Math.sin(s * w), k * (0.17 * Math.sin(s * w + 1.3) - 0.07)]; };
const add2 = (a: [number, number], b: [number, number]): [number, number] => [a[0] + b[0], a[1] + b[1]];

/** What the lamp of 2026 is doing, late seconds ago. */
function acts(f: Frame, late = 0): State {
  const b = f.beat, d = steps(f.done - late), s = steps(f.since - late), before = steps(f.done < 0 ? f.since - late : f.since - f.done);
  if (b === 0) { // awake: it shakes itself, once
    if (f.done < 0) return f.ended < 0 || f.ended > 3 ? REST : turns(turns(state(LISTENS), YOURS, 99), [{ at: 0, take: 1.5, to: null }], steps(f.ended - late)); const n = turns(REST, LAMP, d), x = d - 0.4, k = x > 0 ? Math.exp(-x * 5.5) : 0; return [n[0] + 0.24 * k * Math.sin(x * 27), n[1], n[2], n[3], n[4] - 0.045 * k * Math.sin(Math.min(x * 6, Math.PI)), n[5]];
  }
  const work = beatNo('work'), kid = beatNo('kid');
  if (b === work) { const n = turns(state(LAMP[LAMP.length - 1]), WORK, before); return f.done < 0 ? n : turns(n, DONE(f), d); }
  if (b === kid) { const n = turns(state(DONE(f)[1]), KIDS, before); return f.done < 0 ? n : turns(n, SHOWS, d); }
  if (b < KEEP) return turns(state(SHOWS[SHOWS.length - 1]), STAYS, b === kid + 1 ? s : 99);
  const n = turns(REST, KEEPS, b > KEEP ? 99 : before), picked = b > KEEP ? 99 : d, i = f.pick < 0 ? 2 : f.pick;
  const bent = heeds(f).reduce((m, w, k) => (w < 0.004 ? m : (m.map((v, j) => lerp(v, state(AIMS[k])[j], w)) as State)), n), m = picked < 0 ? bent : turns(bent, TAKEN(i), picked); return b > KEEP ? turns(m, YOURS, s) : m;
}
/** Between two of its good deeds it blinks once, and it is another year. When somebody has let it help, it swells with joy. */
const blink = (f: Frame): number => { if (f.beat !== beatNo('work') && f.beat !== beatNo('kid')) return 1; const s = steps(f.since), d = f.done; return (s < 0.3 ? 0.012 : s < 0.38 ? 0.5 : 1) * (d >= 0 && d < 0.5 ? 1 + 0.5 * Math.sin(Math.PI * clamp(d / 0.45, 0, 1)) : 1) * (f.beat === beatNo('kid') && d > PULLS ? 1 + 0.22 * Math.sin(Math.PI * clamp((d - PULLS - GONE + 0.1) / 0.4, 0, 1)) : 1); };

export function lampAt(f: Frame, year: 2026 | 2076): Lamp {
  const s = since(f, year), mine = year === 2026 ? f.beat <= 2 || f.beat >= 9 : f.beat === 8, cord = mine ? f.cord : { pull: 0, swing: [0, 0] as [number, number] }, size = year === 2026 ? 0.1 : 0.15, tug = Math.max(cord.pull, 0) ** 2, voice = mine ? f.talk ?? 0 : 0, t = f.tick;
  const hang = (late: number): { neck: Vec3; rot: Quat; eye: Vec3 } => {
    const p = year === 2026 ? acts(f, late) : REST, [a, b] = add2(swing(s - late, size), wind(f, year, late)), x = a + cord.swing[0] * 0.05, z = -(b - tug * 0.022), alive = year === 2026 && !(f.beat === 0 && f.done < 0) ? 1 : 0;
    const neck = add(PIVOT, qrot(spin(p[2] + x, p[3] + z), [0, -CABLE - p[4] + 0.01 * voice, 0])), rot = spin(p[0] + x + alive * 0.012 * Math.sin(t * 0.9), p[1] + z + alive * 0.01 * Math.sin(t * 1.3 + 1) + 0.04 * voice); return { neck, rot, eye: add(neck, qrot(rot, sub(EYE, NECK))) };
  };
  const out = f.beat === 0 && f.done < 0 && f.ended >= 0; // after the last pull the cord springs up a little, so that the tag that comes back later hangs clear of the small house
  const { neck, rot, eye } = hang(0), then = hang(0.17).eye, [c, d] = year === 2026 ? add2(swing(s - 0.24, size * 1.7), wind(f, year, 0.24, 1.7)) : swing(s - 0.24, 0.46, 3.4), long = LENGTH - SHORT * (year === 2076 ? 1 : out ? smooth(0, 0.6, f.ended) : 0); // the cord comes after the lamp, and further
  const hangs: Vec3 = [then[0] + long * Math.sin(c) + cord.swing[0], eye[1] - long * Math.cos(c) - cord.pull * 0.1, then[2] - long * Math.sin(d) * 0.6 + cord.swing[1]], bead = year === 2026 ? mix3(hangs, HAND.at, taken(f)) : hangs;
  const now = year === 2076 ? 0 : out ? 0.05 * clamp(1 - f.ended / EMBER, 0, 1) ** 2 : f.first * blink(f), wide = ((year === 2026 ? acts(f)[5] : WIDE) * Math.PI) / 180;
  return { bulb: add(neck, qrot(rot, sub(BULB, NECK))), down: qrot(rot, [0, -1, 0]), cone: [Math.cos(wide * 0.76), Math.cos(wide)], on: now * (out ? 1 : s < 0.09 ? 0.45 : s < 0.2 ? 0.16 : s < 0.33 ? 0.72 : 1), bead, neck, rot, eye };
}

/** The torn paper tag tied to the cord ('Pull.'; printed by src/ui). Its writing faces its own +z. hangs: 1 = on the cord, 0 = it lies on the table. */
export interface Tag { at: Vec3; rot: Quat; size: [number, number]; hangs: number }
const DOWN = 0.118, LIES: Vec3 = [-0.17, 0.7455, 0.33], FALL = 1.05;
export function tagAt(f: Frame): Tag {
  const lit = f.beat === 0 && f.ended < 0 ? (f.done < 0 ? -1 : Math.floor(f.done * 12 + 1e-3) / 12) : 1e3, size: [number, number] = [0.17, 0.092], lamp = lampAt(f, 2026), top = add(lamp.bead, [0, -0.03, 0.004]);
  if (f.beat === 0 && lit < 0) { // waits. After six seconds it turns once on its thread: the only nudge there is
    const k = clamp((f.since - 6) / 2.6, 0, 1), turn = smooth(0, 1, k) * Math.PI * 2 + Math.sin(f.t * 0.7) * 0.05, tilt = f.cord.swing[0] * 0.9 - 0.055;
    const rot = qmul(quat([0, 0, 1], tilt), quat([0, 1, 0], turn)); return { at: add(top, qrot(rot, [0, -DOWN + 0.03, 0])), rot, size, hangs: 1 };
  }
  const k = f.beat === 0 && f.ended >= TAG && f.done < 0 ? 1 - clamp((Math.floor((f.ended - TAG) * 12) / 12) / FALL, 0, 1) : clamp(lit / FALL, 0, 1), flat = qmul(quat([0, 1, 0], 0.34), quat([1, 0, 0], -Math.PI / 2)), sway = Math.sin(k * Math.PI * 2.5) * (1 - k); // it does not drop, it slides from side to side on the air
  const from: Vec3 = [lamp.bead[0], lamp.bead[1] - DOWN, lamp.bead[2]], at = mix3(from, LIES, smooth(0, 1, k)); at[1] = lerp(from[1], LIES[1], k * k * 0.55 + k * 0.45); at[0] += sway * 0.13;
  return { at, rot: k >= 1 ? flat : qmul(quat([0, 0, 1], sway * 0.9), qmul(quat([0, 1, 0], 0.34 * k), quat([1, 0, 0], -Math.PI / 2 * smooth(0, 0.45, k) + sway * 0.35))), size, hangs: k > 0 ? 0 : 1 };
}
