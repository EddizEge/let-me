/**
 * What is heard when. Everything hangs on the clocks of the story (since: seconds of the beat, done: seconds since its gate), so it stays
 * with the picture however long the viewer hesitates and however fast a film runs.
 *
 * One phrase in D major, seventy-two to the minute: two bars, then a bar of nothing, because the last note does not come. No D above
 * middle C is heard before it is 2026 again and the lamp is lit: not in the threads, not in what the lamp has learnt, not in the great chords.
 */
import type { Happening, Engine, Place, Shot, State, Voice } from './engine';
import { out, ROOMS } from '../scenes/house/plan';
import { CAN_DOWN, CLEAN, CUP, FOUND, GROWS, MARKS, OFFER, POUR, STROKES } from '../scenes/mother/times';
import { COSTS } from '../contracts';
import { RISES } from '../scenes/kitchen/places';
import { at, BEATS } from '../story';
import { clamp, db, lerp, Rng, smooth } from './dsp';
import type { Who } from './cups';
import type { Job } from './make';
import { FALLS, HARD, STRANDS } from './tones';
import type { Speech } from './voice';

/** 2038: what one hears stop, and how loud. First one has to smile. */
const HEARD: Record<Exclude<keyof typeof COSTS, 'slip'>, Array<[name: string, lufs: number]>> = { pizza: [['pizza', -23]], heat: [['pipes', -23]], trains: [['train', -18]], planes: [['planes', -23]], ward: [['ward', -27]], mother: [['hummed', -25], ['hers', -21]], kid: [['child', -23]] };
/** The world held still: what has to be there before anybody holds it. */
const HALTED: Job[] = [{ k: 'low', m: 31, bright: 0, s: 31 }, { k: 'low', m: 32, bright: 0, s: 32 }, { k: 'strings', m: 43, bright: 0, s: 43 }, ...[0, 1, 2, 3, 4].map((s): Job => ({ k: 'thing', n: 'strain', s })), ...[0, 1].map((s): Job => ({ k: 'thing', n: 'heart', s })), ...[...new Set(Object.values(HEARD).flat().map(([n]) => n)), 'torn'].map((n): Job => ({ k: 'thing', n, s: 0 })), ...[45, 52, 57, 61, 64, 69, 76].map((m): Job => ({ k: 'strings', m, bright: 0.4, s: m + 400 }))];
const TEMPO = 60 / 72, AHEAD = 0.09;
/** Every buffer is -20 LUFS loud: this is the gain that makes it v. */
const L = (v: number): number => db(v + 20);
/** beat, key, hardness, how long the finger stays (beats). [8, 62] would be next. */
type Notes = Array<[number, number, number, number]>;
/** One evening's hand: how hard it plays the five notes, and how many seconds off the beat. The fourth is always late. */
interface Hand { v: number[]; off: number[] }
const ALONE: Hand = { v: [0.63, 0.49, 0.65, 0.58, 0.5], off: [0, 0.052, -0.012, 0.135, 0.07] }, GLAD: Hand = { v: [0.68, 0.6, 0.72, 0.62, 0.52], off: [0, -0.024, -0.038, 0.058, -0.012] };
const ASKING: Hand = { v: [0.7, 0.55, 0.71, 0.63, 0.54], off: [0.02, 0.034, 0.022, 0.105, 0.05] }, WARM: Hand = { v: [0.7, 0.56, 0.74, 0.64, 0.55], off: [0, 0.042, 0.05, 0.15, 0.11] }, EVEN: Hand = { v: [0.68, 0.56, 0.68, 0.63, 0.56], off: [0, 0, 0, 0, 0] };
const tune = (h: Hand): Notes => [[0, 66, h.v[0], 1.5], [1.5, 69, h.v[1], 0.5], [2, 67, h.v[2], 2], [4, 64, h.v[3], 1.5], [5.5, 61, h.v[4], 2.5]];
const LEFT: Notes = [[0, 50, 0.47, 4], [1, 57, 0.36, 3], [3, 57, 0.31, 1], [4, 45, 0.47, 4], [5, 55, 0.36, 3]];
/** A third below, and a sixth where the third would be the note that must not come. */
const SECOND: Notes = [[0, 57, 0.46, 1.5], [1.5, 66, 0.42, 0.5], [2, 64, 0.5, 2], [4, 61, 0.45, 1.5], [5.5, 57, 0.4, 2.5]];
/** In mother: when she begins to hum, so that the note that is missing falls on the moment the shadow is found. In three (seconds after the press): the camera comes into our room, stays there, and draws back from the house; with that the phrase comes a second time, so fast. */
const HUMS = FOUND - 8 * 0.7, INTO = [5.2, 8.8], AWAY = [12.8, 17], SAME = AWAY[0] + 0.1, PACE = 0.62;

/** 2048: your mother's thread is cut, your child's, everybody's. 2060: from here on nobody is needed. */
const [ONE, TWO, ALL] = BEATS[at('call')].alone!, GONE = BEATS[at('planet')].lines[2].at;

/** How the lamp speaks: its coil hums and its glass sings, one breath to a sentence, and the pencil writes it; the bulbs of a whole house; from 2060 on nothing of it sings. In the end it is the lamp of the first evening again. */
const VOICE: Partial<Record<string, Omit<Speech, 'text' | 'lang'>>> = {
  lamp: { key: 45, pencil: 1 }, work: { key: 45, pencil: 1 }, kid: { key: 45, pencil: 0.9 }, mother: { key: 45, pencil: 0.8 }, three: { key: 45, many: 14 }, shout: { key: 45, pencil: 0.3 }, call: { key: 45 }, planet: { key: 45, still: true }, room: { key: 45, still: true }, keep: { key: 45, pencil: 1 }, end: { key: 45, pencil: 1 },
};
/** 'I can't let you do this.': nothing in it moves. 'Let me.': every coil round the square on the one note. */
const TURNED: Record<'slipped' | 'alone', Omit<Speech, 'text' | 'lang'>> = { slipped: { key: 45, still: true }, alone: { key: 45, still: true, many: 14 } };
/** How loud it does so, where it is not as usual. */
const SAYS: Record<string, number> = { three: -33, shout: -32, call: -34, planet: -42, room: -50 };


/** keep: what one hears of the thing one has taken. [seconds, what, how loud (the piano: dB on top of its touch), where]. The child finds its three notes on the piano, your mother is small in a paper cup; and what you answer is no hum in glass any more, but a hand on the keys, a little late. */
type Heard = [t: number, job: Job, loud: number, pan: number];
const keys = (t: number, notes: Array<[at: number, m: number, v: number, hold: number]>, seed: number): Heard[] => notes.map(([at, m, v, hold], i) => [t + at, { k: 'strike', o: { m, v, hand: 1, hold, seed: seed + i } }, 1, 0]);
const REPLY = keys(1.75, [...tune(WARM).map(([b, m, v, l], i): [number, number, number, number] => [b * 0.44 + 0.7 * WARM.off[i], m, v * 0.86, l * 0.5]), [0.03, 50, 0.3, 1.8], [1.8, 45, 0.3, 1.9]], 4100);
const KEPT: Heard[][] = [
  [[0.5, { k: 'thing', n: 'write', s: 2 }, -33, -0.2], [2.5, { k: 'thing', n: 'mark', s: 1 }, -34, -0.15]],
  [...keys(0.6, [[0, 69, 0.4, 0.3], [0.19, 76, 0.33, 0.22], [0.46, 73, 0.44, 0.5], [4.1, 69, 0.28, 0.2], [4.27, 76, 0.27, 0.2], [4.41, 73, 0.3, 0.25], [4.62, 78, 0.42, 0.9]], 4120), ...REPLY],
  [[0.5, { k: 'talk', who: 'mother', n: 0, s: 905 }, -28, 0.3], ...REPLY, [4.55, { k: 'talk', who: 'mother', n: 2, s: 906 }, -31, 0.3]],
  [[0.42, { k: 'thing', n: 'lay', s: 2 }, -31, 0], [0.46, { k: 'thing', n: 'box', s: 3 }, -29, 0]],
];
/** What the lamp hums when it leans over one of them. */
const AIMS: Job[] = [57, 61, 64, 69].map((m, i) => ({ k: 'pizz', m, v: 0.3, s: 720 + i }));
/** What is heard after the last cord hangs on a clock of its own (Frame.ended). */
const DAWN = BEATS.length, no = (beat: string): number => (beat === 'dawn' ? DAWN : at(beat));

/** Where on its way the cord creeps. */
const CREEP = [0.06, 0.5, 0.84];
/** What comes so many seconds after the button is there is only made if somebody really waits. */
const LATER = 3;
/** Seconds after the button pressed itself at which the world is back. */
const WORLD = 0.46;
/** The answer of the button (LUFS). */
const REWARD = -23;

/** at = seconds on a clock. do: not a sound but a movement of the machine. */
interface Cue { at: number; job?: Job; to?: Place; o?: Shot; got?: (v: Voice) => void; do?: (t: number) => void }
/** Clock 0 = since, 1 = done. */
type Part = [Cue[], Cue[]];

export class Score {
  private readonly parts: Part[] = Array.from({ length: DAWN + 1 }, () => [[], []]);
  private next: [number, number] = [0, 0];
  /** What the last beat has not finished yet: it goes on under the next one. past = its clock when the new one stood at zero. */
  private rest: { cues: Cue[]; i: number; past: number } | null = null;
  private beat = -1; private was = [0, -1]; private pace = 1; private ordered = -1;
  private readonly rng = new Rng(2026);
  private seed = 1;
  private strain: Voice | null = null; private pulled = 0; private slack = 0;
  private beds = new Map<string, Voice | 'coming'>();
  private cutAt = -1e9; private beats = 0; private stir = 0;

  constructor(private readonly e: Engine) { this.write(); }

  /* ---------- writing it down ---------- */
  private put(beat: string, clock: 0 | 1, t: number, job: Job, to: Place, o: Shot = {}, got?: (v: Voice) => void): void { this.parts[no(beat)][clock].push({ at: t, job, to, o, got }); }
  private thing(beat: string, clock: 0 | 1, t: number, n: string, s: number, lufs: number, pan = 0, rate = 1): void { this.put(beat, clock, t, { k: 'thing', n, s }, 'things', { gain: L(lufs), pan, rate, keep: true }); }
  /** The same on the other side of a street. */
  private away(beat: string, clock: 0 | 1, t: number, n: string, s: number, lufs: number, pan = 0, rate = 1): void { this.put(beat, clock, t, { k: 'thing', n, s }, 'afar', { gain: L(lufs), pan, rate, keep: true }); }
  private pedal(beat: string, clock: 0 | 1, t: number, down: number): void { this.parts[no(beat)][clock].push({ at: t, do: (when) => this.e.foot(down, when) }); }
  /**
   * Play these notes at t. hand: how human. lift: when the pedal lets go (beats); without it every finger holds for itself. late: another
   * hand, seconds behind. grid: exactly in time. feet: false = another line already moves the pedal. beat: seconds to a beat. wild: so many times as uneven as usual. more: dB on top of what the touch gives.
   */
  private hum(beat: string, clock: 0 | 1, t: number, notes: Notes, hand: number, o: { off?: number[]; lift?: number[]; thump?: number; late?: number; grid?: boolean; keep?: boolean; feet?: boolean; more?: number; long?: number; beat?: number; wild?: number; mute?: number } = {}): void {
    const BEAT = o.beat ?? TEMPO, r = this.rng, loose = o.grid ? 0 : hand, more = db(o.more ?? 0);
    notes.forEach(([b, m, v, len], i) => {
      const on = t + b * BEAT + ((o.off?.[i] ?? 0) + clamp(r.gauss(), -1.6, 1.6) * 0.009 * (o.wild ?? 1) + (o.late ?? 0)) * loose, hard = clamp(v * (1 + 0.08 * (o.wild ?? 1) * loose * clamp(r.gauss(), -1.5, 1.5)), 0.05, 1), lift = o.lift?.find((x) => x > b);
      // under the pedal the dampers fall one after the other, the long strings last
      const off = lift !== undefined ? Math.max(t + lift * BEAT + 0.05 + r.range(0, 0.05) * hand, on + 0.2) : t + (b + len) * BEAT + lerp(0, 0.075, loose);
      this.put(beat, clock, on, { k: 'strike', o: { m, v: hard, hand, hold: off - on, seed: this.seed++, long: o.long, mute: o.mute } }, 'bridge', { keep: o.keep, gain: more });
      const n = hand * (o.thump ?? 1) * more; if (n < 0.03) return;
      this.put(beat, clock, Math.max(0, on - 0.045), { k: 'down', s: this.seed++ % 24 }, 'bridge', { keep: true, gain: L(-66 + 20 * hard + 2 * r.gauss()) * n });
      if (lift === undefined) this.put(beat, clock, off - 0.03, { k: 'up', s: this.seed++ % 24 }, 'bridge', { keep: true, gain: L(-58) * n });
    });
    if (!o.lift || o.feet === false) return;
    let down = Math.max(0, t - 0.1);
    for (const x of o.lift) { this.pedal(beat, clock, down, 1); this.put(beat, clock, down, { k: 'foot', s: this.seed++ }, 'bridge', { gain: L(-52) * hand }); const up = t + x * BEAT; this.pedal(beat, clock, up, 0); this.put(beat, clock, up, { k: 'rest', s: this.seed++ }, 'bridge', { gain: L(-57) * hand }); down = up + 0.13; }
  }
  /** A loop that comes, stays and goes along a line; from t on, whatever the beat does. */
  private long(beat: string, clock: 0 | 1, t: number, k: 'strings' | 'glass' | 'low', m: number, bright: number, lufs: number, line: Array<[number, number]>, rate = 1): void { this.put(beat, clock, t, { k, m, bright, s: m + Math.round(bright * 10) * 100 }, 'choir', { gain: L(lufs), loop: true, keep: true, line, rate }); }
  private write(): void {
    const r = this.rng, gaus = (s: number): number => clamp(r.gauss(), -2, 2) * s;
    /* lamp: it speaks, the piano keeps out of its way: two chords like a nod, then the phrase, once, as it is */
    this.hum('lamp', 1, 3.15, [[0, 50, 0.3, 3], [0.05, 57, 0.28, 3], [0.11, 66, 0.4, 3]], 1, { lift: [3.6] }); this.hum('lamp', 1, 7.2, [[0, 55, 0.3, 2], [0.06, 59, 0.26, 2], [0.12, 66, 0.36, 1], [1.2, 69, 0.34, 1.4]], 1, { lift: [3] });
    this.hum('lamp', 1, 10.2, tune(ALONE), 1, { off: ALONE.off, more: -2, lift: [4, 8.6] }); this.hum('lamp', 1, 10.2, [[0, 50, 0.32, 4], [2, 57, 0.26, 2], [4, 45, 0.32, 4]], 1, { late: 0.03, thump: 0.4, lift: [4, 8.6], feet: false, more: -2 });
    this.thing('lamp', 1, 0.6, 'circle', 1, -45, 0.18); this.thing('lamp', 1, 0.62, 'write', 1, -49, -0.35); this.thing('lamp', 1, 1.05, 'tag', 1, -35); this.thing('lamp', 1, 5.95, 'write', 2, -50, -0.35);
    for (const [t, s] of [[4.2, 3], [13.6, 1]]) this.thing('lamp', 1, t, 'page', s, -41); this.thing('lamp', 1, 14.2, 'car', 1, -46); this.thing('lamp', 1, 17, 'write', 1, -47, -0.35);

    /* work. The same phrase an octave deeper, by somebody who is tired: it gets as far as the third note and stays there. Pressed: the sheets are birds, the child is in the air, and for once the phrase finds an end (not the end) */
    this.hum('work', 0, 1, [[0, 54, 0.42, 1.5], [1.5, 57, 0.33, 0.5], [2, 55, 0.4, 4], [2.04, 45, 0.33, 4], [2.1, 52, 0.26, 4]], 1, { lift: [2, 6.4] });
    for (const [n, t] of [8.4, 16.8, 26, 37, 50, 66, 84].entries()) this.hum('work', 0, t, n % 2 ? [[0, 55, 0.3, 3], [0.06, 45, 0.26, 3]] : [[0, 54, 0.32, 1.5], [1.5, 57, 0.27, 0.5], [2, 55, 0.3, 4], [2.05, 52, 0.22, 4]], 1, { lift: [n % 2 ? 4 : 6.5], more: -2 });
    this.thing('work', 0, 3.1, 'page', 2, -43, -0.2);
    this.hum('work', 1, 0.95, [...tune(GLAD), [8, 66, 0.58, 3], [8.5, 69, 0.42, 3]], 0.96, { off: GLAD.off, beat: 0.62, lift: [4, 8, 11.5], more: -3 });
    this.hum('work', 1, 0.95, [[0, 50, 0.46, 2], [1, 57, 0.36, 1], [2, 57, 0.32, 1.9], [3, 61, 0.3, 1], [4, 45, 0.46, 1.4], [5, 55, 0.36, 1], [6, 57, 0.34, 1], [7, 61, 0.36, 1], [8, 50, 0.5, 3], [8.06, 57, 0.4, 3]], 0.96, { late: 0.026, thump: 0.6, beat: 0.62, lift: [4, 8, 11.5], feet: false, more: -4 });
    for (let i = 0; i < 40; i++) {
      const t = 0.3 + 3.05 * (i / 39) ** 0.62, near = i % 5 === 2; // every fifth one comes close enough to be a bird of its own; of the others one hears some, from the ceiling
      if (near) this.thing('work', 1, t + 1.1 + gaus(0.02), 'wing', (i / 5) | 0, -39 + gaus(2), 0, r.log(0.62, 1.4)); else if (i % 5 !== 4) this.thing('work', 1, t + 0.7 + gaus(0.1), 'wing', 8 + (i % 4), -56 + gaus(3), 0, r.range(0.7, 0.95));
      if (i % 5 === 0) this.thing('work', 1, t, 'page', 10 + (i % 4), -40 - (i % 3), 0.35, 1.2);
    }

    /* kid. It cannot find the next note: G, G again, and the one that does not fit. Pressed: a circle rises, falls into two, four, eight slices, and the phrase goes round with them, six light notes to a bar */
    const trip = (clock: 0 | 1, t: number, notes: Notes, more = 0, mute?: number): void => this.hum('kid', clock, t, notes, 0.9, { beat: 1, more, thump: 0.5, wild: 2, mute });
    trip(0, 0.9, [[0, 66, 0.4, 0.3], [0.62, 69, 0.36, 0.2], [0.93, 67, 0.44, 0.25], [1.7, 67, 0.34, 0.2], [2.6, 67, 0.3, 0.3], [2.63, 61, 0.26, 0.3], [4.1, 61, 0.3, 1.6], [4.16, 67, 0.36, 1.6]]);
    for (const [n, t] of [9.2, 17.5, 27, 38, 51, 67, 85].entries()) trip(0, t, n % 2 ? [[0, 67, 0.32, 0.25], [0.8, 67, 0.28, 0.25]] : [[0, 66, 0.32, 0.3], [0.62, 69, 0.28, 0.2], [0.93, 67, 0.34, 0.4], [2.2, 61, 0.24, 1], [2.25, 67, 0.28, 1]], -2);
    this.thing('kid', 0, 0.1, 'busy', 1, -46, 0.18); this.thing('kid', 0, 3.1, 'mark', 1, -38, 0.2); this.thing('kid', 0, 3.4, 'mark', 2, -39, 0.2);
    trip(1, 1.22, [[0, 57, 0.34, 0.5], [0.03, 66, 0.42, 0.3]]); trip(1, 1.62, [[0, 69, 0.42, 0.16], [0.17, 76, 0.36, 0.14], [0.39, 73, 0.46, 0.4]], -1, 0.9); // three notes: this is how it asks
    // the questions it throws up into the light, one by one, then by the handful: a flick of paper each
    for (const [i, t] of [0.2, 1, 1.4, 1.75, 2.1, 2.45, 2.8, 4.85, 4.98, 5.4, 5.53, 5.95, 6.08, 6.5, 6.63, 7, 7.13].entries()) this.thing('kid', 1, t, 'wing', i % 12, -44 + gaus(1.5), i % 2 ? 0.35 : -0.35, r.range(1.15, 1.5));
    // a bar to every wonder, and a bar is two or three notes: a low string, and the phrase, skipping. It waits before each new thing, gets bolder towards the whale and shy again on the way home
    const bars: Array<[at: number, bass: number, bold: number, tune: Notes]> = [[2.44, 50, 0.34, [[0, 66, 0.5, 1], [0.76, 69, 0.27, 1]]], [3.42, 45, 0.3, [[0.06, 67, 0.42, 1], [0.6, 64, 0.2, 1]]], [4.47, 52, 0.32, [[-0.02, 67, 0.36, 1], [0.85, 69, 0.34, 1]]], [5.47, 47, 0.46, [[0.07, 73, 0.54, 1], [0.46, 69, 0.22, 1], [0.95, 71, 0.35, 1]]], [6.52, 45, 0.28, [[0.04, 69, 0.34, 1], [0.66, 64, 0.19, 1]]]];
    for (const [t, bass, bold, song] of bars) { this.hum('kid', 1, t, song, 0.9, { beat: 1, wild: 2, thump: 0.5, lift: [0.88] }); this.put('kid', 1, t - 0.012, { k: 'pizz', m: bass, v: bold, s: this.seed++ }, 'tones', { gain: db(-4) }); }
    for (const [t, chord] of [[3.8, [57, 64]], [5.86, [59, 66]]] as const) this.hum('kid', 1, t, chord.map((m, i): Notes[0] => [0.03 * i, m, 0.17, 0.4]), 0.9, { beat: 1, wild: 2, thump: 0.3, more: -3 });
    this.hum('kid', 1, 7.46, [[0, 50, 0.42, 1.2], [0.03, 57, 0.36, 1.2], [0.07, 66, 0.44, 1.2], [0.12, 69, 0.4, 1.2], [0.2, 78, 0.5, 1.4]], 0.9, { beat: 1, lift: [1.9] });

    /* mother. She waters her flowers and hums it to herself, and exactly where the last note should be the lamp finds the shadow. Pressed: both hands, a second voice, and strings under them as warm as a coat */
    this.hum('mother', 0, HUMS, tune(ASKING), 0.88, { off: ASKING.off, lift: [4, 8], beat: 0.7, more: -5 }); this.hum('mother', 0, HUMS, LEFT, 0.88, { late: 0.034, thump: 0.5, lift: [4, 8], feet: false, beat: 0.7, more: -7 });
    for (const t of POUR) this.thing('mother', 0, t, 'page', 4, -52, 0.3, 0.6); this.thing('mother', 0, CAN_DOWN, 'cup', 1, -34, 0.2); this.thing('mother', 0, OFFER, 'tense', 1, -45, -0.1);
    // the shadow: one dark chord, so soft that one is not sure, and it does not go away
    this.hum('mother', 0, FOUND + 0.1, [[0, 46, 0.3, 5], [0.1, 55, 0.24, 5], [0.2, 61, 0.26, 5], [0.3, 64, 0.28, 5]], 0.88, { lift: [6] }); this.long('mother', 0, FOUND, 'low', 34, 0, -40, [[2.5, 1], [20, 0.8], [60, 0]]);
    for (const [n, t] of [15.5, 25, 37, 52, 70].entries()) this.hum('mother', 0, t, n % 2 ? [[0, 61, 0.24, 3], [0.1, 64, 0.26, 3]] : [[0, 46, 0.26, 4], [0.1, 55, 0.22, 4], [0.2, 61, 0.24, 4]], 0.88, { lift: [5] });
    for (const [i, t] of STROKES.from.entries()) this.thing('mother', 1, Math.max(0, t - 0.06), 'wipe', i, -35, -0.12); this.thing('mother', 1, 1.62, 'crumbs', 1, -38, -0.12); this.thing('mother', 1, CUP, 'cup', 1, -31, 0.2);
    this.hum('mother', 1, CLEAN, [...tune(WARM), [8, 66, 0.6, 3]], 0.82, { off: WARM.off, lift: [4, 8, 11], beat: 0.64, more: -3.5 }); this.hum('mother', 1, CLEAN, [...SECOND, [8, 57, 0.44, 3]], 0.82, { off: WARM.off, late: 0.04, thump: 0.4, lift: [4, 8, 11], feet: false, beat: 0.64, more: -5 }); this.hum('mother', 1, CLEAN, [...LEFT, [8, 50, 0.48, 3]], 0.82, { late: -0.03, thump: 0.5, lift: [4, 8, 11], feet: false, beat: 0.64, more: -4 });
    for (const [m, g] of [[50, -37], [57, -38], [61, -40], [66, -39]]) this.long('mother', 1, CLEAN + 0.2, 'strings', m, 0.3, g, [[2, 0.7], [4.4, 1], [5.4, 0.9], [8, 0]]);
    // the third time the answer has a floor and somebody who holds it
    this.long('mother', 1, 0.12, 'low', 33, 0, -33, [[0.1, 1], [1.3, 0.6], [2.6, 0]]); for (const [m, g] of [[57, -38], [64, -39]]) this.long('mother', 1, 0.12, 'strings', m, 0.3, g, [[0.1, 1], [1.4, 0.6], [2.8, 0]]);
    // the child has grown; the pencil draws the next line, and each time the piano goes one step up the stairs, too
    for (const [i, t] of MARKS.entries()) { this.thing('mother', 1, t, 'mark', i, -31, -0.3 + i * 0.2); this.hum('mother', 1, GROWS[i], [[[0, 73, 0.34, 0.3], [0.12, 76, 0.38, 1]], [[0, 76, 0.36, 0.3], [0.12, 78, 0.4, 1]], [[0, 78, 0.38, 0.3], [0.12, 81, 0.44, 1.4]]][i] as Notes, 0.82, { beat: 1, feet: false, lift: [2], thump: 0.2, more: -3 }); }

    /* three. First our own table and the neighbour's, then the wall falls away and there are fifty of them: the phrase comes in splinters, each from another room, and nobody gets to the end of it. Pressed: the day opens, fifty doors, and everything together, exactly in time. Then our room again, boxes on every knee, and hardly a sound */
    for (const [i, [t, m, v]] of [[0.8, 66, 0.36], [1.9, 69, 0.3], [2.5, 67, 0.36], [3.4, 66, 0.3], [3.9, 67, 0.32], [5, 64, 0.34], [5.7, 67, 0.28], [9.5, 66, 0.3], [10.6, 69, 0.26], [15, 67, 0.3], [16.3, 64, 0.28], [23, 66, 0.3], [24.2, 67, 0.28], [33, 69, 0.28], [45, 64, 0.28], [58, 67, 0.28], [73, 66, 0.28]].entries()) this.put('three', 0, t, { k: 'strike', o: { m, v, hand: 0.7, hold: 1.4, seed: 8800 + i } }, 'afar', { gain: db(4), pan: ((i * 0.618) % 1) * 1.6 - 0.8 });
    for (const [m, g] of [[45, -40], [52, -42], [55, -42], [59, -43]]) this.long('three', 0, 0.3, 'strings', m, 0.2, g, [[2.5, 1], [60, 0.8], [90, 0]]);
    for (const [t, n, k, g, p] of [[0.1, 'write', 2, -43, -0.35], [1.1, 'page', 2, -40, 0.4], [1.7, 'write', 5, -45, 0.5], [2.9, 'page', 4, -42, -0.45], [9, 'write', 1, -48, 0.4], [12, 'page', 3, -44, -0.3]] as const) this.thing('three', 0, t, n, k, g, p);
    for (let i = 0; i < 16; i++) { const t = 0.15 + 1.5 * (i / 15) ** 0.7; this.thing('three', 1, t + gaus(0.03), i % 4 ? 'wing' : 'page', i % 4 ? i % 12 : 10 + (i % 4), -40 - 5 * (i / 15) + gaus(2), r.range(-0.8, 0.8), r.range(0.85, 1.2)); }
    // the fourth time a whole house answers
    this.long('three', 1, 0.12, 'low', 33, 0, -27, [[0.09, 1], [1.6, 0.6], [3.4, 0]]); for (const [m, g] of [[57, -33], [64, -34], [73, -36], [81, -40]]) this.long('three', 1, 0.12, 'strings', m, 0.4, g, [[0.09, 1], [1.5, 0.6], [3.4, 0]]);
    for (let i = 0; i < 9; i++) this.away('three', 0, 2.8 + i * 0.5 + r.range(0, 0.4), i % 3 ? 'write' : 'page', 1 + (i % 4), -47 + gaus(2), r.range(-0.8, 0.8), r.range(0.8, 1.1));
    for (const [i, x] of ROOMS.entries()) { const pan = (x.col - 2) * 0.4, t = x.opens; if (i % 3 === 0) this.away('three', 1, t - 0.15, 'door', i % 8, -42 + gaus(3), pan, r.range(0.72, 1.05)); }
    this.hum('three', 1, 1.65, [...tune(EVEN), [8, 66, 0.62, 2]], 0.6, { grid: true, thump: 0.4, lift: [4, 8, 10.4], beat: 0.6, more: -3 }); this.hum('three', 1, 1.65, [...LEFT, [8, 50, 0.5, 2]], 0.6, { grid: true, thump: 0.3, lift: [4, 8, 10.4], feet: false, beat: 0.6, more: -3.5 }); this.hum('three', 1, 1.65, [...SECOND, [8, 57, 0.46, 2]], 0.6, { grid: true, thump: 0.2, lift: [4, 8, 10.4], feet: false, beat: 0.6, more: -5 });
    for (const [m, g, b] of [[38, -37, 0.2], [50, -36, 0.3], [57, -36, 0.4], [61, -37, 0.4], [66, -36, 0.5], [69, -38, 0.5], [76, -41, 0.6]]) this.long('three', 1, 0.15, 'strings', m, b, g, [[1.5, 0.8], [5, 1], [6.2, 0.85], [8, 0.3], [8.9, 0]]);
    // lamp by lamp it gets dark, and no switch is heard: the warmth is drawn out of the house, and when the last window is dark a door falls shut, far away
    const NIGHT = Math.max(...ROOMS.filter((x) => x.night).map(out)); this.put('three', 1, NIGHT - 2.1, { k: 'thing', n: 'drain', s: 0 }, 'dry', { gain: L(-29), keep: true }); this.away('three', 1, NIGHT + 0.12, 'door', 3, -37, 0.3, 0.62);
    // and then there is nothing to do any more: the stove ticks as it gets cold
    for (const [t, n, k, g, p] of [[10.3, 'iron', 1, -52, 0.25], [11.9, 'iron', 2, -54, 0.25]] as const) this.away('three', 1, t, n, k, g, p, 0.86);
    this.put('three', 1, AWAY[0] - 0.5, { k: 'thing', n: 'wind', s: 1 }, 'afar', { gain: L(-34), keep: true });
    this.hum('three', 1, SAME, tune(EVEN), 0.5, { grid: true, thump: 0.3, lift: [4, 7.2], beat: PACE, more: -5 }); // no work, no pay: the same notes, and nothing under them any more

    /* shout: paper that shouts; then one chord */
    for (const [n, s] of [['crowd', 0], ['front', 1]] as const) this.put('shout', 0, 0, { k: 'roar', s }, 'dry', { gain: 0, loop: true, keep: true }, (v) => { this.beds.set(n, v); });
    for (const [m, g] of [[45, -40], [52, -39], [57, -37], [64, -37], [70, -39]]) this.put('shout', 0, 0.2, { k: 'strings', m, bright: 0.3, s: m + 300 }, 'choir', { gain: L(g), loop: true, keep: true, line: [[3, 0.8], [6, 1], [600, 1]] });
    // the button has pressed itself, into nothing. A third of a second later the whole world is there at once, brighter than it ever was, and nobody shouts any more
    this.parts[at('shout')][1].push({ at: WORLD, do: (when) => this.e.open(when, true) });
    this.put('shout', 1, WORLD, { k: 'thing', n: 'shut', s: 1 }, 'dry', { gain: L(-19), keep: true });
    // first the piano, every finger at the same instant, and a floor under it; the strings only come up behind
    this.pedal('shout', 1, WORLD - 0.02, 1); for (const [m, v] of [[33, 0.62], [45, 0.58], [52, 0.5], [57, 0.56], [61, 0.52], [64, 0.54], [69, 0.62], [73, 0.5], [76, 0.44]]) this.put('shout', 1, WORLD, { k: 'strike', o: { m, v, hand: 0.03, hold: 8, seed: this.seed++, long: 1.2 } }, 'bridge', { gain: db(-1) }); this.pedal('shout', 1, 9, 0); this.put('shout', 1, WORLD, { k: 'thing', n: 'thump', s: 0 }, 'dry', { gain: L(-20), keep: true });
    const back = (k: 'strings' | 'glass' | 'low', m: number, bright: number, lufs: number, rise = 0.9): void => this.long('shout', 1, WORLD, k, m, bright, lufs, [[rise, 1], [2.6, 0.7], [8.6, 0.5], [9.8, 0]]);
    back('low', 33, 0, -25, 0.24); back('low', 45, 0, -30); for (const [m, g] of [[33, -29], [40, -31], [45, -29], [52, -32], [57, -34], [61, -37], [64, -39]]) back('strings', m, 0, g);
    STRANDS.forEach((n, i) => n < 9 && this.put('shout', 1, WORLD + 0.05 + 2.3 * (i / 23) ** 0.85, { k: 'strand', n: i, s: i }, 'choir', { gain: L(-49), pan: clamp(gaus(0.4), -0.85, 0.85), keep: true }));
    this.thing('shout', 1, 3.4, 'fold', 1, -36); this.thing('shout', 1, 4.2, 'lay', 2, -39, 0, 1.25);
    for (const [t, n, g] of [[6.2, 'lay', -35], [7.1, 'sign', -31], [9.6, 'white', -30]] as const) this.put('shout', 1, t, { k: 'thing', n, s: 1 }, 'dry', { gain: L(g), keep: true });

    /* call: three people and two threads. You hum your phrase, your mother comes to rest under it, you once more, your child asks; nobody into what another one says, and no music. Then your mother calls, twice, you
       draw breath, the thread is cut, and it is the lamp that says it: your notes, to the last one, in glass and in time; and your mother is happy with it. The same with your child. What you say after that nobody hears */
    const here = { mother: -0.55, you: 0, kid: 0.55 }, C = 'call', [, RINGS, , TOO] = BEATS[at(C)].lines.map((l) => l.at), LETGO = BEATS[at('shout')].after;
    const talk = (t: number, who: Who, n: number, lufs: number): void => { const early = t < 0; this.put(early ? 'shout' : C, early ? 1 : 0, (early ? LETGO : 0) + t, { k: 'talk', who, n, s: this.seed++ }, 'things', { gain: L(lufs), pan: here[who], keep: true }); };
    talk(-0.85, 'you', 0, -24); talk(0.62, 'mother', 0, -23); talk(1.72, 'you', 0, -23); talk(3.08, 'kid', 0, -25);
    for (const [cut, call, who] of [[ONE, RINGS, 'mother'], [TWO, TOO, 'kid']] as const) {
      const n = who === 'mother' ? 1 : 0; talk(call + 0.35, who, n, -25); talk(lerp(call + 0.35, cut, 0.55), who, n, -22.5);
      this.put(C, 0, cut - 0.36, { k: 'thing', n: 'gasp', s: 2 }, 'things', { gain: L(-38), keep: true }); this.put(C, 0, cut + 0.03, { k: 'snaps', when: [0], s: who === 'kid' ? 2 : 1 }, 'things', { gain: L(-19), pan: here[who] * 0.4 });
      this.put(C, 0, cut + 0.72, { k: 'learnt', n: 0 }, 'self', { gain: L(-23), keep: true }); talk(cut + 2.25, who, who === 'mother' ? 2 : 1, -22.5);
    }
    talk(TWO + 3.35, 'you', 1, -31);
    // the city: thousands of threads, and everybody hums to somebody
    this.put(C, 0, ALL - 5.1, { k: 'weave' }, 'things', { gain: L(-19), keep: true, line: [[1.6, 0.5], [4.6, 1], [5.09, 1], [5.12, 0]] });
    for (const [m, g] of [[45, -35], [52, -35], [57, -36], [61, -37], [64, -37]]) this.long(C, 0, ALL - 4, 'strings', m, 0.3, g, [[2.6, 0.7], [3.9, 1], [4.02, 0]]);
    for (const [i, t] of [ALL - 1.9, ALL - 1.15, ALL - 0.5].entries()) this.put(C, 0, t, { k: 'thing', n: 'heart', s: i & 1 }, 'things', { gain: L(-27 + 2 * i), keep: true });
    // all of them, from our house outwards, up and up; then there is no air; then one blow; and one clear note that needs nobody
    const HUSH = ALL + 0.02 + FALLS, BLOW = HUSH + 0.12; this.put(C, 0, ALL + 0.02, { k: 'avalanche' }, 'dry', { gain: L(-15.5), keep: true });
    this.parts[at(C)][0].push({ at: HUSH, do: (when) => { this.e.cut(when, 0.004, this.voice); this.cutAt = when; this.beds.clear(); } }, { at: BLOW - 0.01, do: (when) => this.e.open(when, false) }, { at: BLOW + 0.5, do: (when) => this.e.open(when, true) });
    this.put(C, 0, BLOW, { k: 'thing', n: 'thump', s: 0 }, 'dry', { gain: L(-15), keep: true, rate: 0.9 }); this.put(C, 0, BLOW, { k: 'thing', n: 'shut', s: 1 }, 'dry', { gain: L(-19), keep: true, rate: 0.8 });
    this.long(C, 0, ALL + 1.9, 'glass', 69, 0, -31, [[0.6, 1], [2.6, 0.9], [3.5, 0]]); this.long(C, 0, ALL + 2.3, 'glass', 76, 0, -40, [[0.8, 1], [2.3, 0.8], [3.1, 0]]);
    // nobody presses it any more. In 2060 it comes from everywhere, and every time heavier
    for (const b of ['call', 'planet']) for (const [i, t] of BEATS[at(b)].alone!.entries()) this.put(b, 0, t, { k: 'reward', s: b === 'planet' ? 3 + Math.min(i, 5) : 6, cold: true }, 'self', { gain: L(REWARD - (b === 'planet' ? 0.6 * i - 5 * (HARD[i] - 0.65) : 4)), keep: true, ...(b === 'planet' ? { pan: (i % 2 ? 1 : -1) * (0.35 + 0.4 * HARD[(i + 3) % 10]), rate: 2 ** (-i / 14 + 0.16 * (HARD[i] - 0.65)) } : {}) });

    /* planet: the world hangs on a lamp by thousands of ropes. Ten blows, each sooner than the last: something runs down the ropes, they take the weight, and the mass of basses under everything sinks by a stair;
       over it only the coil of the lamp, as large as a sky. Then rope after rope lets go, from the outside inwards, further and further apart; the basses with them. One is left. Then not even that */
    const P = 'planet', blows = BEATS[at(P)].alone!, DARK = GONE, LAST = GONE + 2.8;
    const chords: Array<[low: number, chord: number[]]> = [[33, [33, 40, 45, 52, 57]], [30, [30, 42, 45, 49, 57]], [31, [31, 43, 50, 55, 57]], [28, [28, 40, 47, 52, 55]], [28, [28, 40, 46, 52, 55]], [27, [27, 39, 45, 51, 54]], [26, [26, 38, 45, 49, 56]], [25, [25, 37, 44, 49, 55]], [25, [25, 37, 43, 49, 55]], [24, [24, 36, 43, 48, 54]]];
    blows.forEach((t, i) => {
      const [low, chord] = chords[i], last = i === blows.length - 1, long = (last ? DARK : blows[i + 1]) - t, up = 0.9 * i;
      this.put(P, 0, t, { k: 'thing', n: 'thump', s: 0 }, 'dry', { gain: L(-16.5 + 0.6 * i + 2.5 * (HARD[i] - 0.65)), keep: true, rate: (1.06 - 0.018 * i) * (0.92 + 0.13 * HARD[i]) });
      this.put(P, 0, Math.max(0, t - 0.1), { k: 'thing', n: 'wire', s: i }, 'dry', { gain: L(-19 + 0.5 * i), pan: i % 2 ? 0.35 : -0.35, rate: 2 ** ((low - 33) / 24), keep: true });
      this.put(P, 0, t, { k: 'low', m: low, bright: 0, s: low }, 'dry', { gain: L(-24.5 + up), loop: true, keep: true, line: last ? [[0.05, 1], [DARK - t + 0.2, 0.8], [DARK - t + 1.2, 0.25], [LAST - t, 0]] : [[0.05, 1], [long, 0.75], [long + 0.15, 0]] });
      // double basses and cellos, bows on the string all the way: the lowest go last
      chord.forEach((m, k) => { const out = last ? DARK - t + 0.25 + 0.4 * (chord.length - 1 - k) : long; for (const d of [-1, 1]) this.put(P, 0, t + 0.01 * k, { k: 'strings', m, bright: 0, s: m + 900 }, 'choir', { gain: L(-29 + up - 0.7 * k), pan: d * (0.2 + 0.14 * k), loop: true, keep: true, line: [[0.09, 1], [0.5, 0.7], [Math.max(0.55, out - 0.04), last ? 0.4 : 0.75], [out + 0.2, 0]], rate: 2 ** ((d * 6) / 1200) }); });
    });
    this.put(P, 0, blows[0], { k: 'thing', n: 'floor', s: 0 }, 'dry', { gain: L(-16), loop: true, keep: true, line: [[1, 0.35], [blows[9] - blows[0], 1], [DARK - blows[0], 0.8], [DARK - blows[0] + 1.3, 0.22], [LAST - blows[0], 0.1], [LAST - blows[0] + 0.05, 0]] });
    this.put(P, 0, 0.1, { k: 'thing', n: 'buzz', s: 1 }, 'dry', { gain: L(-27), rate: 0.55, loop: true, keep: true, line: [[1.2, 0.3], [blows[9], 1], [DARK, 0.9], [LAST - 0.1, 0.25], [LAST, 0]] });
    // what the ropes say to it, all the way: they grate and climb, and nothing in them glides
    this.put(P, 0, blows[0], { k: 'thing', n: 'climb', s: 0 }, 'dry', { gain: L(-22.5), keep: true, line: [[0.1, 0.5], [blows[9] - blows[0], 1], [DARK - blows[0], 0.9], [DARK - blows[0] + 0.4, 0]] });
    // the ropes let go: from the edge of the world inwards, fewer and fewer, each at another distance
    for (let k = 0; k < 12; k++) { const u = k / 11, t = DARK + 0.3 + (LAST - DARK - 0.62) * u ** 1.4, away = k > 9 ? 0 : [2, 1, 2, 0, 1][k % 5], o = { pan: (k % 2 ? 1 : -1) * 0.95 * (1 - u), rate: r.range(0.88, 1.08), keep: true }; for (const [to, g] of [['dry', [-17, -19, -20.5][away]], ['afar', -36]] as const) this.put(P, 0, t, { k: 'thing', n: 'part', s: 3 * k + away }, to, { ...o, gain: L(g - 1.5 * u + r.range(-1.5, 1)) }); }
    // continent after continent (the clock of the picture: DUSK in scenes/city/dawn.ts): far away a switch falls; the capital last
    for (const [k, t] of [0.35, 0.62, 0.89, 1.16, 1.43, 1.7, 2.15].entries()) this.put(P, 0, GONE + t + 0.03, { k: 'thing', n: 'breaker', s: k }, 'dry', { gain: L(-24 + 0.5 * k), pan: [-0.7, 0.6, -0.4, 0.75, -0.55, 0.3, 0][k], rate: r.range(0.94, 1.06), keep: true });
    // one of them holds, and goes on trembling when there is nothing left to hold
    this.put(P, 0, LAST + 0.05, { k: 'thing', n: 'thread', s: 0 }, 'held', { gain: L(-35), keep: true });
    // your child's window, your mother's, yours: each a little nearer
    for (const [t, to, g, pan] of [[GONE + 0.3, 'afar', -29, 0.6], [GONE + 1.6, 'things', -28, -0.5], [LAST, 'held', -25, 0]] as const) this.put(P, 0, t, { k: 'thing', n: 'off', s: 2 }, to, { gain: L(g), pan, keep: true });

    /* room: the globe stands on the table, and there is nobody. The button goes on by itself, dry, sooner and sooner. No music. Then not even that */
    const presses = BEATS[at('room')].alone!, STOPS = presses[presses.length - 1] + 0.16;
    this.parts[at('room')][0].push({ at: 0.02, do: (when) => this.e.open(when, false) }); for (const [n, g] of [['shut', -26], ['tok', -23]] as const) this.put('room', 0, 0.02, { k: 'thing', n, s: 1 }, 'held', { gain: L(g), keep: true });
    presses.forEach((t, i) => this.put('room', 0, t + [0, 0.008, -0.007, 0.01, -0.004, 0][Math.max(0, i - 5)], { k: 'thing', n: 'press', s: i }, 'held', { gain: L(-27 + r.range(-3.2, 1.8)), keep: true }));
    this.parts[at('room')][0].push({ at: STOPS, do: (when) => { this.e.cut(when, 0.004); this.cutAt = when; } });

    /* keep: it was a model. The note that was missing for fifty years is simply there, and under it the whole chord of the first evening, breathing out */
    const K = 'keep', [, , , ASKS] = BEATS[at(K)].lines.map((l) => l.at);
    this.pedal(K, 0, 0.05, 1); this.hum(K, 0, 0.2, [[0, 62, 0.56, 7], [0.02, 38, 0.44, 7], [0.06, 50, 0.4, 7], [0.13, 57, 0.36, 7], [0.55, 66, 0.4, 6], [1.05, 69, 0.36, 5], [1.75, 74, 0.34, 5]], 1, { more: 2.5, long: 1.1, lift: [4.1, 8.4], keep: true });
    for (const [m, g] of [[50, -38], [57, -37], [62, -38], [66, -38], [69, -40]]) this.long(K, 0, 0.25, 'strings', m, 0.1, g, [[2, 1], [4.6, 0.9], [7, 0.3], [9.5, 0]]);
    this.hum(K, 0, 3.65, [[0, 55, 0.32, 3], [0.07, 59, 0.28, 3], [0.15, 62, 0.32, 3], [1.1, 66, 0.34, 2], [1.62, 64, 0.3, 2]], 1, { lift: [4], feet: false, keep: true });
    // four things rise into the light: work, a question, a cup on its string, a piece of cardboard
    for (const [i, [n, seed, g]] of ([['page', 3, -36], ['gasp', 1, -40], ['slip', 0, 0], ['lay', 1, -34]] as const).entries()) { const t = RISES[i] + 0.08; if (n === 'slip') { this.put(K, 0, t, { k: 'pizz', m: 57, v: 0.42, s: 71 }, 'tones', { keep: true }); this.thing(K, 0, t + 0.04, 'tense', 2, -44, 0.15); } else this.thing(K, 0, t, n, seed, g, -0.45 + 0.3 * i); }
    this.thing(K, 0, ASKS - 1.7, 'write', 4, -45, -0.45); this.thing(K, 0, ASKS - 1.3, 'wing', 5, -44, -0.15, 1.3);
    // which one? The phrase asks it, as it always has, and waits
    this.hum(K, 0, ASKS + 0.15, tune(ASKING).map(([b, m, v, l]): Notes[0] => [b, m, v * 0.8, l]), 1, { off: ASKING.off, more: -2, lift: [4, 9], keep: true }); this.hum(K, 0, ASKS + 0.15, [[0, 50, 0.3, 4], [2, 57, 0.24, 2], [4, 45, 0.3, 5]], 1, { late: 0.03, thump: 0.4, lift: [4, 9], feet: false, more: -2, keep: true });
    for (const [n, t] of [19.5, 29, 41, 55, 72, 92].entries()) this.hum(K, 0, t, n % 2 ? [[0, 55, 0.27, 3], [0.06, 61, 0.24, 3]] : [[0, 66, 0.3, 1.5], [1.5, 69, 0.25, 0.5], [2, 67, 0.28, 3]], 1, { lift: [4.5], more: -2, keep: true });

    /* end: it comes to rest, and leaves room */
    const E = 'end', CORD = BEATS[at(E)].lines[1].at; this.hum(E, 0, 0.35, [[0, 55, 0.32, 2], [0.07, 59, 0.28, 2], [0.14, 64, 0.34, 2]], 1, { lift: [2.3], keep: true });
    this.hum(E, 0, CORD - 0.05, [[0, 38, 0.36, 8], [0.05, 50, 0.32, 8], [0.12, 57, 0.28, 8], [0.22, 62, 0.42, 8]], 1, { lift: [9], long: 1.1, keep: true });
    for (const t of [15, 27, 41, 58, 78]) this.hum(E, 0, t, [[0, 50, 0.26, 6], [0.1, 57, 0.22, 6]], 1, { lift: [6.5], keep: true });

    /* dawn: the lamp is out, and now that it does not one hears that it has hummed all the time. The wire shrinks. Then nothing; and then it gets light by itself: the air of a town, wide and far away, and the phrase, by
       hand, not quite even. Your mother, far off, takes up the note it has always stopped at and comes down with it. And there it is, for as long as the strings will have it */
    const D = 'dawn', SLOW = 0.54, PLAYS = 3; this.parts[DAWN][0].push({ at: 1.9, do: (when) => this.e.open(when, true) });
    this.put(D, 0, 0.23, { k: 'thing', n: 'filament', s: 1 }, 'held', { gain: L(-38), keep: true }); for (const [t, s, g, rate] of [[1.5, 3, -41, 0.62], [7.4, 4, -44, 0.5]]) this.put(D, 0, t, { k: 'thing', n: 'wind', s }, 'dry', { gain: L(g), rate, keep: true });
    this.hum(D, 0, PLAYS, tune(ALONE), 1, { off: ALONE.off, beat: SLOW, wild: 1.6, lift: [4, 7.4] }); this.hum(D, 0, PLAYS, [[0, 50, 0.3, 4], [2, 57, 0.24, 2], [4, 45, 0.3, 3.4]], 1, { late: 0.035, thump: 0.4, beat: SLOW, feet: false, lift: [4, 7.4], more: -2 });
    this.put(D, 0, PLAYS + 5.5 * SLOW + 0.12, { k: 'talk', who: 'mother', n: 0, s: 910 }, 'afar', { gain: L(-30), pan: 0.45, keep: true });
    this.hum(D, 0, PLAYS + 7.7 * SLOW, [[0, 38, 0.38, 9], [0.03, 50, 0.32, 9], [0.07, 57, 0.28, 9], [0.13, 62, 0.44, 9]], 1, { beat: 1, lift: [8.6], long: 1.45 });
    for (const [b, p] of this.parts.entries()) for (const c of p) { c.sort((x, y) => x.at - y.at); for (const { job } of c) if (job) this.last.set(JSON.stringify(job), [b, job]); }
  }
  /** The beat in which a buffer is heard for the last time. */
  private readonly last = new Map<string, [number, Job]>();

  /* ---------- playing it ---------- */
  private readonly fixed: Job[] = [{ k: 'thing', n: 'click', s: 1 }, ...[0, 1, 2].map((s): Job => ({ k: 'thing', n: 'tense', s })), ...['back', 'buzz', 'fridge', 'street', 'hiss'].map((n): Job => ({ k: 'thing', n, s: 1 }))];
  /** Buffers for this beat and the next one, in the order they will be needed. */
  order(beat: number, on = 2, lang = 'en'): void {
    if (beat < 0) for (const j of this.fixed) this.e.lib.ask(j, -1);
    for (let b = Math.max(beat, 0); b <= Math.min(beat + on, BEATS.length - 1); b++) { if (b <= this.ordered) continue; this.ordered = b; this.words(b, lang); if (BEATS[b].gesture === 'click' || BEATS[b].gesture === 'stop') this.e.lib.ask(this.reward(b), b * 1000 - 1); for (const [k, cues] of this.parts[b].entries()) for (const c of cues) if (c.job && (k || c.at < BEATS[b].ready + LATER)) this.e.lib.ask(c.job, b * 1000 + k * 100 + c.at); }
    if (this.ordered >= at('mother')) for (const s of [0, 1]) this.e.lib.ask({ k: 'thing', n: 'heart', s }, 3006);
    if (this.ordered >= at('shout')) for (const j of HALTED) this.e.lib.ask(j, 4990);
    if (this.ordered >= at('room')) for (let i = 0; i < 3; i++) this.e.lib.ask({ k: 'thing', n: 'nail', s: i }, 9000);
    if (this.ordered >= at('keep')) { for (const j of [...KEPT.flat().map(([, job]) => job), ...AIMS]) this.e.lib.ask(j, at('keep') * 1000 + 50); for (const { job, at: t } of this.parts[DAWN][0]) if (job) this.e.lib.ask(job, DAWN * 1000 + t); }
  }
  /** What the lamp is going to say in this beat. */
  private words(beat: number, lang: string): void {
    const b = BEATS[beat], x = b.resist, l = lang as keyof (typeof b.lines)[0]['text']; this.spoken = lang;
    for (const line of [...b.lines, ...(x ? [x.thanks] : []), ...(b.keeps ?? []).map((k) => k.reply)]) if (line.text[l] && VOICE[b.id] && (b.id !== 'call' || line.at > ALL)) this.e.lib.ask(this.say(line.text[l], lang, b.id), beat * 1000 + (line.after ? 100 : 0) + line.at - 1);
    if (x) for (const [line, how] of [[x.slipped, TURNED.slipped], [x.never, TURNED.slipped], [x.alone, TURNED.alone]] as const) this.e.lib.ask({ k: 'speech', o: { text: line.text[l], lang, ...how } }, beat * 1000 + 12);
  }
  private say(text: string, lang: string, id: string): Job { return { k: 'speech', o: { text, lang, ...VOICE[id]! } }; }
  private spoken = 'en';
  private one(n: string, s: number, t: number, lufs: number, pan = 0, rate = 1): void { this.e.play({ k: 'thing', n, s }, t, 'things', { gain: L(lufs), pan, rate, keep: true }); }

  frame(now: number, x: State, ev: Happening[]): void {
    const e = this.e, id = BEATS[x.beat].id;
    if (this.beat < 0) this.order(-1, 2, x.lang);
    if (x.lang !== this.spoken) for (let b = Math.max(0, x.beat); b <= this.ordered; b++) this.words(b, x.lang);
    for (const [name, d] of ev) {
      if (name === 'again') this.reset(now);
      if (name === 'lamp') {
        // whatever the cord does in this moment belongs to the click
        if (this.strain) e.hush(this.strain, now, 0.004); this.strain = null; const soon = this.sun ? 0.02 : 0; if (soon) { e.cut(now, soon); this.beds.clear(); this.sun = 0; } // out of the morning, back into the first evening
        e.open(now + soon, soon > 0 || now - this.cutAt > 4); this.one('click', 1, now + soon, -18); this.pulled = 1; this.slack = -1e9;
        if (!d.on) this.night(now);
      }
      if (name === 'touch') this.touch(now, Number(d.x) * 2 - 1);
      if (name === 'line') this.speak(now, x, String(d.text), Number(d.index));
      if (name === 'gate' && (BEATS[Number(d.index)].gesture === 'click' || d.by === 'self' && BEATS[Number(d.index)].gesture === 'stop')) this.answer(now, Number(d.index));
      if (name === 'stop') { if (d.on) { this.grip = true; this.before = x.held; for (const v of this.thanked) e.hush(v, now, 0.05); this.thanked = []; } else this.release(now, !ev.some(([n]) => n === 'turn')); }
      if (name === 'turn') this.breathless(now, d.why === 'slipped');
      if (name === 'pick') this.kept(now, Number(d.index));
    }
    if (x.beat !== this.beat) {
      const on = this.beat >= 0 && x.beat === this.beat + 1; this.rest = null;
      if (x.beat < this.beat) this.ordered = -1; // from the end to the beginning: everything once more
      if (id === 'work' || id === 'call') e.open(now, true); // whoever began again and was quick
      if (on && id === 'room') { e.cut(now); this.cutAt = now; this.beds.clear(); }
      else if (on && this.was[1] >= 0) this.rest = { cues: this.parts[this.beat][1], i: this.next[1], past: this.was[1] + x.dt * this.pace - x.since };
      if (x.ended < 0 && (!on || id === 'call' || id === 'keep')) e.foot(id === 'call' || id === 'keep' ? 1 : 0, now);
      this.beat = x.beat; this.next = [0, 0]; this.was = [0, -1]; this.order(x.beat, 2, x.lang);
      for (const [b, job] of this.last.values()) if (b < x.beat - 1) e.lib.drop(job); // a telephone has little room; whoever begins again orders again
    }
    // both clocks of the beat; how fast they run against the real one
    const clocks = [x.since, x.done], run = (clocks[0] - this.was[0]) / Math.max(x.dt, 1e-3); if (run > 0.3 && run < 5) this.pace += (run - this.pace) * 0.2;
    for (const k of [0, 1] as const) if (clocks[k] >= 0) this.next[k] = this.due(this.parts[x.beat][k], this.next[k], clocks[k], now);
    if (clocks[1] < 0) for (let i = this.next[0]; i < this.parts[x.beat][0].length; i++) { const c = this.parts[x.beat][0][i]; if (c.at > x.since + LATER) break; if (c.job && c.at > BEATS[x.beat].ready + LATER) this.e.lib.ask(c.job, x.beat * 1000 + c.at); }
    if (x.ended >= 0) this.sun = this.due(this.parts[DAWN][0], this.sun, x.ended, now);
    if (this.rest) this.rest.i = this.due(this.rest.cues, this.rest.i, this.rest.past + x.since, now);
    this.was = clocks;
    this.hands(now, x, id); this.mix(x, id); this.life(now, x, id); this.hush(now, x); this.halt(now, x, id);
  }
  /** Everything whose time has come (t = the clock it hangs on); returns the first that still waits. */
  private due(cues: Cue[], i: number, t: number, now: number): number {
    for (; i < cues.length && cues[i].at <= t + AHEAD * this.pace; i++) {
      const c = cues[i], when = now + (c.at - t) / this.pace; if (c.at < t - 0.35) continue;
      if (c.do) c.do(when); else if (c.job && c.to) this.e.play(c.job, when, c.to, c.o, c.got);
    }
    return i;
  }

  /* ---------- the lamp ---------- */
  private voice: Voice | null = null; private since = 0; private still = 0; private lasts = 0;
  /** A line begins to be written: it is hummed at the same speed. While the world is held the lamp has no light to say anything with; once the card has turned over there is only the coil, and it does not move. */
  private speak(now: number, x: State, text: string, index: number): void {
    const e = this.e, id = BEATS[x.beat].id, row = text.split('\n').pop() ?? '', turned = id === 'shout' && x.turn >= 0 && x.done < 0, alone = turned && index === 9;
    if (this.voice) e.hush(this.voice, now, 0.05); this.voice = null; if (!row || !VOICE[id] || this.pace > 2 || (id === 'shout' && this.grip) || (id === 'call' && x.since < ALL)) return;
    if ((id === 'room' && now - this.cutAt > 0.5) || turned) e.open(now, false);
    this.since = now; this.still = 0; this.lasts = row.length / 20;
    e.play(turned ? { k: 'speech', o: { text: row, lang: x.lang, ...TURNED[alone ? 'alone' : 'slipped'] } } : this.say(row, x.lang, id), id === 'call' ? now + 0.8 : now, turned || id === 'room' ? 'held' : 'self', { gain: L(turned ? (alone ? -49 : -53) : SAYS[id] ?? -31), keep: true }, (v) => { this.voice = v; });
  }
  /** Somebody is in a hurry and the line is there at once: then it need not be said to the end. */
  private hush(now: number, x: State): void {
    if (!this.voice) return; if (now - this.since > this.lasts) { this.voice = null; return; }
    this.still = x.talk < 0.01 ? this.still + x.dt : 0; if (this.still > 0.32 || this.pace > 2) { this.e.hush(this.voice, now, 0.03); this.voice = null; }
  }
  /** The button has been pressed: always the same answer, a little richer every time; in 2038 into absolute silence. */
  private reward(beat: number): Job { const bare = BEATS[beat].id === 'shout'; return { k: 'reward', s: bare ? 3 : clamp(beat - 1, 0, 3), cold: bare }; }
  private answer(now: number, beat: number): void { const bare = BEATS[beat].id === 'shout'; if (bare) this.e.open(now, false); this.e.play(this.reward(beat), now, bare ? 'held' : 'self', { gain: L(bare ? REWARD + 3 : REWARD), keep: true }); }

  /** One of the four things has been taken: the answer everybody knows, warm, and what it was about. What is yours sounds like you again. */
  private kept(now: number, i: number): void { this.e.play({ k: 'reward', s: 2, cold: false }, now, 'self', { gain: L(REWARD), keep: true }); for (const [t, job, loud, pan] of KEPT[i] ?? []) this.e.play(job, now + t, job.k === 'talk' ? 'tones' : job.k === 'strike' ? 'bridge' : 'things', { gain: job.k === 'strike' ? db(loud) : L(loud), pan, keep: true }); }
  /** The last cord: the lamp goes out, and with it everything. */
  private night(now: number): void {
    const e = this.e; e.cut(now + 0.16, 0.04); this.cutAt = now; this.beds.clear(); this.voice = null; e.open(now + 0.22, false); e.foot(0, now + 0.24);
  }

  /* ---------- 2038: the viewer holds the world ---------- */
  private grip = false; private reel = 0; private load = new Map<string, Voice | 'coming'>(); private pulse = 0; private groan = 0; private hears = 0; private thanked: Voice[] = []; private before = 0; private told: Voice[] = [];
  /** Something under load, for as long as it is held. */
  private under(n: string, job: Job, gain: number, rate: number): void {
    const v = this.load.get(n); if (!v) { this.load.set(n, 'coming'); this.e.play(job, this.e.now, 'held', { loop: true, keep: true, gain: 0 }, (w) => { if (this.grip) this.load.set(n, w); else w.s.stop(); }); return; }
    if (v !== 'coming') { v.g.gain.setTargetAtTime(gain, this.e.now, 0.08); v.s.playbackRate.setTargetAtTime(rate, this.e.now, 0.35); }
  }
  private halt(now: number, x: State, id: string): void {
    const e = this.e, r = this.rng; this.reel = id !== 'shout' || x.turn >= 0 || x.done >= 0 ? 0 : clamp(this.reel + (this.grip ? x.dt / 2.5 : -x.dt / 0.55), 0, 1.3); e.tape(this.reel);
    if (!this.grip) return; if (id !== 'shout' || x.done >= 0) { this.release(now, false); return; }
    // first it is funny. k = 0 .. 1 until the hand has to give in; steps = how much has stopped: with everything that does, the ground gives way by a stair, and there is less left to be heard
    const k = clamp(x.held / COSTS.slip, 0, 1), here = smooth(0.2, 1, x.stop), stops = Object.entries(HEARD) as Array<[keyof typeof HEARD, Array<[string, number]>]>, steps = stops.filter(([n]) => x.held > COSTS[n]).length, sunk = 2 ** ((-steps * 1.1) / 12);
    // when something is to be heard, everything else makes room for it
    const room = here * (now < this.hears ? db(-5) : 1);
    this.under('low', HALTED[0], room * L(lerp(-36, -15, k ** 0.75)), 1.12 * sunk); this.under('lower', HALTED[1], room * L(lerp(-48, -16.5, k)), 1.12 * sunk); this.under('mid', HALTED[2], room * L(lerp(-50, -24, k ** 1.1)), 1.12 * sunk);
    if (now >= this.pulse && x.stop > 0.5) { e.play({ k: 'thing', n: 'heart', s: r.int(2) }, now, 'held', { gain: L(lerp(-32, -18, k ** 0.8)), rate: r.range(0.97, 1.03) * lerp(0.94, 1.08, k), keep: true }, (v) => this.told.push(v)); this.pulse = now + lerp(1.2, 0.52, k ** 1.1); }
    if (now >= this.groan && x.held > 0.4) { e.play({ k: 'thing', n: 'strain', s: r.int(5) }, now, 'held', { gain: L(-37 - 6 * Math.sin(Math.PI * k) + 9 * smooth(0.8, 1, k) + r.range(-3, 1) - (now < this.hears ? 6 : 0)), pan: r.range(-0.5, 0.5), rate: lerp(0.72, 1.3, k) * r.range(0.9, 1.12), keep: true }, (v) => this.told.push(v)); this.groan = now + (lerp(1.7, 2.6, smooth(0, 0.6, k)) - 2.2 * smooth(0.8, 1, k)) * r.range(0.6, 1.3); }
    for (const [n, things] of stops) if (this.before < COSTS[n] && x.held >= COSTS[n]) for (const [t, lufs] of things) { e.play({ k: 'thing', n: t, s: 0 }, now, 'held', { gain: L(lufs), keep: true, ...(t === 'planes' ? { line: [[0.4, 1], [2.5, 1], [3.6, 0.3], [9, 0.2], [9.4, 0]] as Array<[number, number]> } : {}) }, (v) => this.told.push(v)); this.hears = now + 2.6; }
    this.before = x.held;
  }
  /** The hand has let go. warm: and the world is allowed to go on. */
  private release(now: number, warm: boolean): void {
    const e = this.e; this.grip = false; this.pulse = this.groan = this.hears = 0;
    for (const v of [...this.load.values(), ...this.told]) if (v !== 'coming') e.hush(v, now, 0.05); this.load.clear(); this.told = [];
    if (warm) for (const [m, g] of [[45, -29], [52, -30], [57, -28], [61, -27], [64, -29], [69, -29], [76, -34]]) e.play({ k: 'strings', m, bright: 0.4, s: m + 400 }, now, 'self', { gain: L(g), keep: true, loop: true, line: [[0.55, 1], [1.2, 0.8], [3.4, 0]] }, (v) => this.thanked.push(v));
  }
  /** The card turns over: somebody has taken the air out of the world. */
  private breathless(now: number, slipped: boolean): void {
    const e = this.e; e.cut(now, slipped ? 0.005 : 0.09); this.cutAt = now; this.beds.clear(); this.load.clear(); this.told = []; this.thanked = []; this.voice = null;
    if (slipped) { e.open(now + 0.012, false); e.play({ k: 'thing', n: 'torn', s: 0 }, now + 0.012, 'held', { gain: L(-23), keep: true }); }
  }

  /** What answers the viewer's own hand. */
  private hands(now: number, x: State, id: string): void {
    const e = this.e;
    // the cord: it creeps a few times before it gives, never evenly; the longer pull of the last evening has one more to tell
    if (x.pull > this.pulled + 0.02) {
      const k = CREEP.findIndex((c) => x.pull >= c && this.pulled < c);
      if (k >= 0) { if (now - this.cutAt > 0.9) e.open(now, false); e.play({ k: 'thing', n: 'tense', s: k }, now, 'things', { gain: L(-42 + 2 * k), keep: true }, (v) => { this.strain = v; }); }
      this.pulled = x.pull; this.slack = now;
    } else if (x.pull < this.pulled - 0.25) { if (now - this.slack < 6) this.one('back', 1, now, -31); this.pulled = x.pull; } else if (x.pull < this.pulled && this.slack < 0) this.pulled = x.pull;
    // 2076: it draws back from every hand
    if (id === 'room') { if (x.flee < this.fled - 0.3 && now - this.cutAt > 0.9) { e.open(now, false); this.one('tense', this.rng.int(3), now, -39, 0, this.rng.range(1.25, 1.5)); this.fled = x.flee; } else if (x.flee > this.fled) this.fled = x.flee; }
    // the last evening: the lamp leans over what you might keep
    if (id === 'keep' && x.aim !== this.aimed) { if (x.aim >= 0 && x.done < 0) e.play(AIMS[x.aim], now, 'tones', { gain: db(-3), pan: -0.45 + 0.3 * x.aim, keep: true }); this.aimed = x.aim; }
  }
  private fled = 0; private aimed = -1; private sun = 0;

  /** Loops that are always there, or not at all. */
  private bed(n: string, gain: number, tau = 0.4): void {
    const v = this.beds.get(n);
    if (!v) { if (gain < 1e-4 || this.e.shut) return; this.beds.set(n, 'coming'); this.e.play({ k: 'thing', n, s: 1 }, this.e.now, 'dry', { loop: true, keep: true, gain: 0 }, (w) => this.beds.set(n, w)); return; }
    if (v !== 'coming') this.e.turn(v.g.gain, gain, tau);
  }
  private mix(x: State, id: string): void {
    const e = this.e, s = x.since, d = x.done, lit = id === 'keep' ? s : id === 'end' ? 60 : -1, home = x.beat > 0 || d >= 0;
    // in 2035 we are in our own room, then before the house, in our room again, and far away
    const three = (a: number, b: number, c: number, z: number): number => (d < 0 ? lerp(a, b, smooth(3.6, 7.2, s)) : lerp(lerp(b, c, smooth(INTO[0], INTO[1], d)), z, smooth(AWAY[0], AWAY[1], d)));
    // the room: pencil, street and refrigerator leave one after the other and come back only under the lamp
    const bar = (id === 'lamp' && d > 7.6) || (id === 'work' && d < 0 && x.ring === 0) ? 0.6 : id === 'mother' && d < 0 && s > 6.9 ? 0.45 : 1, back = lit < 0 ? 0 : smooth(0.4, 3, lit);
    const air = id === 'shout' && x.turn >= 0 && d < 0 ? 0 : 1; // the card turns: no air
    const far = { lamp: 1, work: 1, kid: 0.9, mother: 0.62, three: 0.4, shout: 0.25, call: 0.42, planet: 0, room: 0, keep: 0.85, end: 0.85 }[id] ?? 0;
    this.bed('fridge', home && x.beat < at('planet') ? L(-43) * air * far * bar * (id === 'call' ? 1 - smooth(2.78, 2.84, s) : 1) : L(-44) * back * far, id === 'call' ? 0.03 : 0.4);
    this.bed('street', home && (x.beat < at('shout') || (id === 'shout' && d < 0)) ? L(-44) * (id === 'mother' && d < 0 ? 1 + 1.2 * Math.exp(-(((s - 1.1) / 0.6) ** 2)) : id === 'three' ? three(0.6, 1.2, 0.45, 1.8) : id === 'shout' ? 0.6 : 1) * bar * air : x.ended >= 0 ? L(-43) * smooth(1.6, 4.5, x.ended) * lerp(1, 0.4, smooth(10, 15, x.ended)) : L(-45) * back, 0.25);
    this.bed('hiss', home && x.beat < at('planet') ? L(-58) * air * Math.min(1, x.hand * 1.15) : L(-59) * back, 0.3);
    // it hums from the first click to the last one: one only notices when it does not
    const t = id === 'lamp' ? d : lit, step = t < 0 ? 0 : t < 0.09 ? 0.9 : t < 0.2 ? 0.25 : t < 0.33 ? 0.8 : lerp(0.3, 1, Math.exp(-(t - 0.33) / 1.4)); this.bed('buzz', id === 'end' ? L(-39) * smooth(-0.5, 3, s) : lit >= 0 ? L(-46) * step : (id === 'lamp' ? step : ({ work: 0.55, kid: 0.55, mother: 0.35, three: three(0.5, 0.15, 0.5, 0) } as Record<string, number>)[id] ?? 0) * L(-45), id === 'end' ? 0.3 : 0.012);
    // the square is heard from afar before one stands in it
    for (const [n, g] of [['crowd', L(-23) * smooth(-0.3, 1.1, s) * lerp(0.4, 1, smooth(0.3, 2.4, s))], ['front', L(-20) * smooth(0.2, 3.2, s) ** 1.4]] as const) { const v = this.beds.get(n); if (!v || v === 'coming') continue; if (id === 'shout' && d < 0) e.turn(v.g.gain, g * (this.voice && x.stop < 0.1 ? 0.6 : 1), 0.06); else { e.hush(v, e.now, 0.0025); this.beds.delete(n); } }
    // the chord makes itself small for the signature and is not there any more when she calls
    e.turn(e.choir.gain, id === 'shout' && d >= 0 ? lerp(1, 0.16, smooth(5.6, 7, d)) * lerp(1, 0, smooth(9.3, 10.4, d)) : id === 'call' ? smooth(0, 0.6, s) : 1, 0.12);
    e.turn(e.veil.frequency, id === 'planet' ? (s < GONE ? 420 * 5 ** (s / GONE) : 2100 * 0.4 ** clamp((s - GONE) / 2.8, 0, 1)) : 20000, 0.08);
    // where we are: a small kitchen, a square, and in the end no walls at all
    e.turn(e.near.gain, x.ended >= 0 ? 0.78 : x.beat <= at('mother') || lit >= 0 ? 0.78 : id === 'three' ? three(0.76, 0.6, 0.76, 0.3) : id === 'shout' ? 0.1 * air : 0, 0.3);
    e.turn(e.far.gain, { lamp: x.ended >= 0 ? 0.14 : 0.05, work: 0.05, kid: 0.08, mother: 0.13, three: three(0.1, 0.26, 0.08, 0.46), shout: 0.55, call: lerp(0.16, 0.5, smooth(ALL - 5, ALL, s)), planet: 0.5, room: 0, keep: 0.1, end: 0.1 }[id] ?? 0, 0.3);
    e.turn(e.drift.gain, x.hand, 0.5);
    e.width(id === 'lamp' || id === 'work' || id === 'keep' || id === 'end' ? 0.18 : id === 'kid' ? 0.35 : id === 'mother' ? 0.6 : 1);
  }

  /** What goes on by itself, however long somebody waits. The lamp has seen through her: one hears her heart, not quite even. */
  private life(now: number, x: State, id: string): void {
    if (id === 'mother' && x.done < 0 && x.since > FOUND + 0.5 && now >= this.beats) { const r = this.rng; this.e.play({ k: 'thing', n: 'heart', s: r.int(2) }, now, 'afar', { gain: L(-37 + r.range(-2, 0.5)), rate: r.range(1.08, 1.16), keep: true }); this.beats = now + r.range(0.96, 1.3); }
    if ((id === 'work' || id === 'kid' || id === 'mother') && x.done < 0 && now > this.stir) { if (this.stir && x.since > BEATS[x.beat].ready + 6) { const k = this.rng.next(); if (k < 0.3) this.one('car', 1, now, -46, this.rng.range(-0.3, 0.3), this.rng.range(0.85, 1.15)); else this.one(k < 0.7 ? 'settle' : 'page', 1 + this.rng.int(4), now, -41); } this.stir = now + this.rng.range(7, 16); }
  }

  /** Somebody touched what is not the lamp (x: -1 left .. 1 right): a nail on porcelain. */
  private touch(now: number, x: number): void { if (BEATS[this.beat]?.id !== 'room' || now - this.cutAt < 1.8) return; this.e.open(now, false); this.one('nail', this.rng.int(3), now, -31, x * 0.7, this.rng.range(0.94, 1.06)); }
  private reset(now: number): void { this.e.cut(now, 0.25); this.cutAt = now; this.beds.clear(); this.rest = null; this.ordered = -1; }
}
