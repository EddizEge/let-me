/**
 * The clock of the story. It knows which beat is told, whether its gate has been passed, how far the button is held and
 * which words stand on the screen. It draws nothing and knows nothing of the browser: src/ui turns fingers, pointers and keys into press,
 * near and pull. Everything else reads beat / since / done / ring / story from the Frame.
 */
import { glide } from './camera';
import { SPEAK, type Beat, type Bus, type Lang, type Line } from './contracts';
import { clamp } from './math';

/**
 * 'shout', in seconds. A touch shorter than TAP only asks for more ('Hold'). FREE after the finger has lifted, NEVER after the card has waited for nobody, it turns over; a new
 * attempt goes on where the last one ended, less BACK. TURN: when 'Let me.' stands alone after the card began to turn (slipped and never have something to say first), PRESS: then the button presses itself.
 */
const TAP = 0.3, FREE = 3.2, NEVER = 8, BACK = 1.2, PRESS = 2.1, CHASE = 0.45, LONG = 60;
export const TURN = { slipped: 3.4, thanks: 0.5, never: 2.8 };
/** See hurry(). */
const RUSH = 4;
/** Seconds after the button has been pressed: the offer has been accepted, its words leave with the card. */
const ACCEPTED = 0.36;
/** Seconds after ready at which a 'hover' gate goes on without you. */
const ALONE = 5;
export type Why = keyof typeof TURN;
/** The lamp has been put out in the end: so long nobody can light it again, seconds. */
const DARK = 2.6;

/** A line of words on the screen: which one, and for how many seconds it has been there. */
export interface Row { id: number; text: string; age: number }

export class Director {
  beat = 0; since = 0; done = -1; ring = 0; down = false;
  /** The lamp of 2026, 0 or 1 (that of 2076 is never lit any more); seconds since the last click. */
  first = 0; lamp = 0; lit = -1;
  /** 'keep': the thing the pointer rests on, the one that has been taken (-1 = none), and the one it takes by itself (film, ?auto). */
  aim = -1; picked = -1; wish = 2;
  /** Seconds since the viewer put the lamp out at the end, -1 = has not. */
  ended = -1;
  /** Presses by itself at the right moment (film, ?auto). film = it leaves the last lamp alone. */
  auto = false; film = false;
  /** Nobody is looking (hidden tab): the clock stands still. */
  paused = false;
  /** Less motion, please: the camera does not travel, it stands in the next picture (src/ui fades one into the other). */
  calm = false;
  text = '';
  /** Held too briefly: the button now says 'Hold'. */
  brief = false;
  /** Pressed before it may answer ('shout'): it dips, and answers a little later. */
  dip = false;
  /** Counts the jumps of go() and again(): nothing fades then. */
  cuts = 0;
  /** This press belongs to the open gate; how long it lasts, where the ring was when it began and where it goes once nobody holds it. */
  private mine = false; private held = 0;
  /** 'shout': seconds held so far, seconds since the finger lifted, seconds since the card began to turn over and why (-1 = not yet); how much the world stands still. */
  held2 = 0; free = -1; turn = -1; why: Why = 'never'; stop = 0;
  /** How often the turned card has jumped away from somebody who wanted to catch it: every time it needs a little longer to press itself. */
  dodges = 0;
  /** Where the ring slips back to once nobody holds it, and until when (seconds after ready) somebody may still begin. */
  private rest = 0; private until = NEVER;
  private quick = -1; private line = -1; private rush = -1;
  constructor(readonly beats: Beat[], private readonly bus: Bus, public lang: Lang) {}

  get now(): Beat { return this.beats[this.beat]; }
  /** Where the camera is. */
  get story(): number {
    const b = this.now; if (!this.beat) return 0;
    return this.beat - 1 + (!b.move ? 1 : this.calm ? (this.since > 0 ? 1 : 0) : glide(this.since / b.move)); // (move 0: a cut)
  }
  /** The gate is ready and waits. */
  get open(): boolean { return this.done < 0 && this.since >= this.now.ready && this.now.gesture !== 'none'; }
  /** Somebody holds the button, and it counts. */
  get holding(): boolean { return this.mine; }
  /** The year on the table. 2076: with every press of the button twice as many years go by. */
  get year(): number { const s = this.since; return this.now.id === 'room' ? 2075 + 2 ** (this.now.alone ?? []).filter((a) => s >= a).length : this.now.year; }

  /** Which words stand on the screen now. */
  get rows(): Row[] {
    let rows: Row[] = [];
    if (this.now.resist && this.done < 0 && this.open) { const w = this.world(); if (w !== undefined) return w; }
    for (const [i, l] of this.now.lines.entries()) {
      const s = l.after ? this.done : this.since, id = this.beat * 100 + i, at = l.at, stay = l.stay ?? 1e4;
      if ((l.after && this.done < 0) || s < at || s >= at + stay || (!l.after && this.done >= (this.now.resist ? 0 : ACCEPTED))) continue;
      const row: Row = { id, text: l.text[this.lang], age: id === this.quick ? 1e3 : s - at };
      rows = l.keep ? [...rows, row] : [row];
    }
    const own = this.now.keeps?.[this.picked]?.reply; if (own && this.done >= own.at && this.done < own.at + (own.stay ?? 1e4)) { const id = this.beat * 100 + 4 + this.picked; rows = [{ id, text: own.text[this.lang], age: id === this.quick ? 1e3 : this.done - own.at }]; }
    return rows.filter((r) => r.text);
  }

  /** 'shout', once the card is there: what the world says while it is held, let go, or turns over. undefined = the offer still stands. */
  private world(): Row[] | undefined {
    const x = this.now.resist!, say = (l: Line, age: number, id: number): Row[] => (age < l.at ? [] : [{ id: this.beat * 100 + id, text: l.text[this.lang], age: id === this.quick ? 1e3 : age - l.at }]);
    if (this.turn >= 0) { const T = TURN[this.why]; return this.turn >= T ? say(x.alone, this.turn - T, 9) : this.why === 'thanks' ? [] : this.turn > T - 0.5 ? [] : say(this.why === 'slipped' ? x.slipped : x.never, this.turn, 8); }
    if (this.mine) { let i = -1; while (i + 1 < x.costs.length && x.costs[i + 1].at <= this.held2) i++; const n = x.costs[i + 1]; return i < 0 || (n && this.rest > x.costs[i].at && n.at - this.rest < 0.9) ? [] : say(x.costs[i], this.held2, 10 + i); }
    return this.free >= 0 ? (this.free > FREE - 0.4 ? [] : say(x.thanks, this.free, 3)) : undefined;
  }
  /**
   * The voice of the lamp, 0..1: a small swell for every syllable of the words that are just being said (SPEAK letters a second), nothing in between. A pure function of the row.
   */
  get talk(): number {
    const r = this.rows, l = r[r.length - 1]; if (!l || l.age >= 900) return 0;
    const at = (t: number): number => { const c = l.text[Math.floor(t * SPEAK)]; return t < 0 || !c ? 0 : /[aeıioöuüáéíóúâîû]/i.test(c) ? 1 : /[\s.,:;?!¿¡’]/.test(c) ? 0 : 0.35; };
    return (at(l.age - 0.05) + 2 * at(l.age) + at(l.age + 0.05)) / 4;
  }

  /** 'shout': seconds until the turned card presses itself. */
  get left(): number { return this.turn < 0 ? 1e3 : TURN[this.why] + PRESS + this.dodges * CHASE - this.turn; }
  /** Seconds since the button last came and pressed itself in this beat (Beat.alone), -1 = not yet. */
  get pressed(): number { let p = -1; for (const a of this.now.alone ?? []) if (this.since >= a) p = this.since - a; return p; }
  /** A word lies on the button and waits for the viewer (Beat.asks): which one, -1 = none. */
  get asked(): number { const { asks, alone } = this.now; return asks && alone ? asks.findIndex((a, i) => this.since >= a.from && this.since < alone[i]) : -1; }
  /** The viewer reaches for it: the cord is quicker. */
  reach(): boolean { const i = this.asked; if (i < 0 || this.now.alone![i] - this.since < 0.35) return false; if (this.rush < 0) this.bus.say('late', { n: i }); this.rush = this.now.alone![i] - 0.02; return true; }
  /** One of the things of the last scene is taken. */
  pick(i: number): boolean { if (this.now.gesture !== 'choose' || !this.open || !this.now.keeps?.[i]) return false; this.picked = i; this.aim = -1; this.bus.say('pick', { index: i }); this.pass('viewer'); return true; }
  /** The finger, the pointer or the key on the button. over = it is still there when it comes up. */
  press(down: boolean, over = true): void {
    if (down === this.down) return;
    this.down = down;
    const g = this.now.gesture;
    if (down) {
      if (this.reach()) return;
      if (!this.open) { this.hurry(); return; }
      if (g === 'stop' && (this.turn >= 0 || (this.free >= 0 && this.since - this.now.ready > LONG))) return;
      this.mine = true; this.held = 0;
      if (g === 'hover') this.pass('viewer');
      if (g === 'stop') { this.rest = this.held2; this.free = -1; this.brief = false; this.bus.say('stop', { on: true }); } // rest: no older line flashes when the ring has not slipped back yet
      return;
    }
    if (!this.mine) return;
    this.mine = false;
    if (g === 'click') { if (over) this.pass('viewer'); return; }
    if (g !== 'stop') return;
    this.bus.say('letgo', { k: this.ring }); this.bus.say('stop', { on: false });
    this.rest = Math.max(0, this.held2 - BACK);
    if (this.held < TAP && this.held2 < 1) { this.brief = true; this.until = Math.min(LONG, Math.max(NEVER, this.since - this.now.ready + 3.5)); } else this.free = 0;
  }
  /** Something came near and rested on it for a moment. */
  near(): void { if (this.open && this.now.gesture === 'hover') this.pass('viewer'); }
  /**
   * A press that comes too early finishes the line that is being written. Once it can be read, the next press makes the story run (RUSH times as fast) to its next line or button:
   * whoever is here for the second time need not wait. Not in 2076, there nobody can do anything any more, and not at the last cord.
   */
  hurry(): void {
    const l = this.rows[this.rows.length - 1], b = this.now, on = this.done >= 0, c = on ? this.done : this.since;
    if (l && l.id !== this.quick && l.age < l.text.length / SPEAK + 0.6) { this.quick = l.id; return; }
    if (b.id === 'room' || b.id === 'end' || (b.id === 'lamp' && !on)) return;
    const next = Math.min(...[...b.lines.filter((x) => !!x.after === on).map((x) => x.at), on ? b.keeps?.[this.picked]?.reply.at ?? 1e4 : 1e4, on ? b.after : b.ready].filter((x) => x > c)); this.rush = next < 1e4 && next > c + 0.3 ? next - 0.1 : -1;
  }

  /** The cord has been pulled: in the beginning the lamp goes on, in the end it goes off, and everything stands as it stood before the first pull. */
  pull(): boolean {
    const b = this.now; if (b.gesture !== 'lamp' || !this.open || (this.ended >= 0 && this.ended < DARK)) return false;
    const on = b.id !== 'end'; this.lit = 0; this.first = on ? 1 : 0; this.bus.say('lamp', { on, year: 2026 });
    if (on) { this.ended = -1; this.pass('viewer'); } else { this.bus.say('gate', { index: this.beat, by: 'viewer' }); this.begin(0); this.ended = 0; }
    return true;
  }
  /** From the beginning: the dark cord with its tag. */
  again(): void { this.go(0, 0); this.bus.say('again', {}); this.bus.say('beat', { index: 0 }); }

  /** Tests and stills: stand in a beat. since / done as in the Frame. */
  go(beat: number, since = 1e3, done = -1): void {
    this.beat = clamp(beat, 0, this.beats.length - 1); this.since = since; this.done = done; this.ring = done >= 0 ? 1 : 0;
    const id = this.now.id; this.first = this.beat > 0 || done >= 0 ? 1 : 0; this.lamp = 0; this.lit = id === 'keep' ? since : this.beat === 0 ? done : -1; this.ended = this.aim = -1; this.picked = id === 'end' || (id === 'keep' && done >= 0) ? this.wish : -1;
    this.down = this.mine = this.brief = this.dip = false; this.quick = this.line = this.rush = -1; this.held = 0; this.calmWorld(); this.cuts++;
  }

  private calmWorld(): void { this.held2 = this.stop = this.rest = this.dodges = 0; this.free = this.turn = -1; this.why = 'never'; this.until = NEVER; }
  /** Tests and stills: 'shout' with the card held for so many seconds, or so many seconds after it began to turn over. */
  resist(held: number, turn = -1, why: Why = 'slipped'): void { this.calmWorld(); this.held2 = held; this.ring = Math.min(1, held / this.now.resist!.slip); this.mine = turn < 0; this.held = held; this.turn = turn; this.why = why; this.stop = turn < 0 ? Math.min(1, held) : 0; }

  update(dt: number): void {
    if (this.paused) return;
    const b = this.now;
    if (this.rush >= 0) { const left = this.rush - (this.done >= 0 ? this.done : this.since); if (left <= 0) this.rush = -1; else dt = Math.min(dt * RUSH, left + 1e-3); }
    this.since += dt; if (this.done >= 0) this.done += dt; if (this.lit >= 0) this.lit += dt; if (this.ended >= 0) this.ended += dt;
    const rows = this.rows, last = rows[rows.length - 1], text = rows.map((r) => r.text).join('\n');
    if (text !== this.text || (last?.id ?? -1) !== this.line) { this.text = text; this.line = last?.id ?? -1; this.bus.say('line', { text, beat: this.beat, index: last ? last.id % 100 : 0 }); }
    if (this.done >= 0) { if (this.done >= b.after && this.beat < this.beats.length - 1) this.begin(this.beat + 1); return; }
    const over = this.since - b.ready;
    if (over < 0) return;
    if (b.gesture === 'none') { if (this.beat < this.beats.length - 1) this.pass('self'); return; }
    if (b.gesture === 'lamp') { if (this.auto && this.ended < 0 && over > (this.beat ? (this.film ? 1.4 : 2.4) : this.film ? 0.6 : 1)) this.pull(); return; }
    if (b.gesture === 'choose') { if (this.auto && over > (this.film ? 1 : 2)) this.pick(this.wish); return; }
    if (b.gesture === 'stop') { this.struggle(dt, over); return; }
    if (b.gesture === 'hover') { if (this.auto && over > (this.film ? 0.35 : 1.1)) this.pass('viewer'); else if (over >= ALONE) this.pass('self'); return; }
    if (this.auto && !this.down && over > 0.6) this.press(true); // a click
    if (this.auto && this.mine && this.held > 0.12) this.press(false);
    this.held += dt;
  }
  /** 'shout': the finger holds the world, and cannot hold it. */
  private struggle(dt: number, over: number): void {
    const slip = this.now.resist!.slip, turnOver = (why: Why): void => { this.why = why; this.turn = 0; this.mine = false; this.free = this.quick = -1; this.bus.say('turn', { why }); };
    if (this.turn >= 0) { this.stop = Math.max(0, this.stop - dt / 0.7); this.turn += dt; if (this.left <= 0) this.pass('self'); return; }
    if (this.auto && !this.down && this.free < 0 && over > 1.2) this.press(true);
    if (this.mine) {
      this.held += dt; this.held2 += dt; this.ring = Math.min(1, this.held2 / slip); this.stop = Math.min(1, this.stop + dt / 0.9); this.bus.say('hold', { k: this.ring });
      if (this.held2 >= slip) { this.bus.say('stop', { on: false }); turnOver('slipped'); }
      return;
    }
    this.stop = Math.max(0, this.stop - dt / 0.7);
    if (this.held2 > this.rest) { this.held2 = Math.max(this.rest, this.held2 - (dt * BACK) / 0.6); this.ring = Math.min(1, this.held2 / slip); } // what was held is slipping back
    if (this.free >= 0) { this.free += dt; if (this.free >= FREE) turnOver('thanks'); } else if (over >= this.until) turnOver('never');
  }
  private pass(by: 'viewer' | 'self'): void {
    this.done = 0; this.rush = -1; this.ring = 1; this.mine = false; if (this.auto) this.down = false;
    this.bus.say('gate', { index: this.beat, by });
  }
  private begin(beat: number, since = 0): void {
    this.beat = beat; this.since = since; this.done = -1; this.ring = this.held = 0; this.mine = this.dip = this.brief = false; this.quick = this.rush = -1; this.calmWorld();
    if (this.now.id === 'keep') { this.picked = this.aim = -1; this.lit = 0; this.bus.say('lamp', { on: true, year: 2026 }); }
    this.bus.say('beat', { index: beat });
  }
}
