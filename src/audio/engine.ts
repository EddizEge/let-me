/**
 * The mixer. Fed once a picture with where the story stands and what happened; plays, filters and places buffers. It never looks at the
 * clock of the page, only at the time it is given, so the same code runs live and offline.
 *
 *   bridge (strings and keys, mono) -> wood -> width -+------------\
 *         \-> open strings ---------------------------+-> all -> limiter -> out
 *   things, tones ------------------------------------+------------/
 *         and from wood, things, tones: -> kitchen, -> vast
 *
 * All of that is the world, and the world can be stopped like a tape (tape). What answers the viewer's hand stands outside: self, held.
 */
import { clamp, db, smooth } from './dsp';
import type { Library } from './library';
import { limiter } from './limiter';
import type { Job } from './make';
import { Score } from './score';

export interface State { beat: number; since: number; done: number; ring: number; story: number; year: number; hand: number; first: number; lamp: number; lit: number; pull: number; dt: number; talk: number; stop: number; held: number; turn: number; /** keep: what the pointer rests on, what has been taken; end: seconds since the lamp was put out; room: how far the cord has fled (below 0) */ aim: number; pick: number; ended: number; flee: number; lang: string }
export type Happening = [name: string, data: Record<string, number | string | boolean>];
/** dry: no room at all around it; afar: more room than thing. self: the lamp, in the kitchen but not of this world; held: the same without any room. */
export type Place = 'bridge' | 'things' | 'tones' | 'choir' | 'dry' | 'afar' | 'self' | 'held';
export interface Shot { gain?: number; pan?: number; rate?: number; /** used again: do not forget the buffer */ keep?: boolean; loop?: boolean; /** [seconds from the start, how loud]: lines between; after the last point it is over */ line?: Array<[number, number]>; /** along that line it gets faster, so many times */ slide?: number }
/** Something sounding. */
export interface Voice { s: AudioBufferSourceNode; g: GainNode; /** its own speed; stands outside the world */ rate?: number; free?: boolean }

/** The rooms, as loud as what goes into them, and everything together (dB -> gain). */
export const LEVEL = { kitchen: db(-4), vast: db(-3), strings: db(-27), all: db(4.5) };
/** The world's filter, wide open (Hz). */
const OPEN = 21000;
/** A telephone or a tablet: small loudspeakers, a small processor. */
export const SMALL = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

export class Engine {
  readonly out: GainNode;
  readonly score: Score;
  /** How much goes to the open strings (the pedal), into the kitchen and into the vast; how wide the piano is; and everything together. */
  readonly pedal: GainNode; readonly near: GainNode; readonly far: GainNode; readonly all: GainNode; readonly ring: GainNode; readonly depth: GainNode;
  /** All long tones together; how much of the vast is let in; the dampers on the open strings; how uneven the piano's turntable runs. */
  readonly choir: GainNode; readonly hall: GainNode; readonly felts: GainNode; readonly drift: GainNode;
  /** What lies over the long tones: closed they are a glow behind a curtain, open they are a sky (Hz). */
  readonly veil: BiquadFilterNode;
  readonly to: Record<Place, GainNode>;
  private readonly wide: [GainNode, GainNode];
  private readonly world: Array<[GainNode, BiquadFilterNode]> = []; private speed = 1;
  private readonly live = new Set<Voice>();
  /** Resolves when nothing is missing any more; before that the output is silent. */
  readonly ready: Promise<void>;
  now = 0;

  /** stems: for films. No long convolvers, no limiter; seven channels out: the sum L R, what goes to the open strings, to the vast L R, and how far the two may be heard. */
  constructor(readonly ctx: BaseAudioContext, readonly lib: Library, stems = false) {
    const G = (v = 1): GainNode => { const g = ctx.createGain(); g.gain.value = v; return g; };
    this.out = G(); this.all = G(LEVEL.all); this.pedal = G(0); this.near = G(0); this.far = G(0); this.ring = G(); this.depth = G(); this.hall = G(); this.felts = G(0); this.drift = G(0);
    this.to = { bridge: G(), things: G(), tones: G(), choir: G(), dry: G(), afar: G(), self: G(), held: G() };
    const { bridge, things, tones, choir, dry, afar, self, held } = this.to, board = G(), piano = G(), close = G(0.6), stands = G(1.4);
    // everything of this world passes through here on its way out, so that it can be slowed down and muffled as one
    const world = (to: AudioNode): GainNode => { const g = G(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = OPEN; f.Q.value = 0.2; g.connect(f).connect(to); this.world.push([g, f]); return g; }, air = world(this.all), here = world(this.near), there = world(this.far);
    self.connect(this.all); self.connect(G(0.7)).connect(this.near); held.connect(this.all);
    bridge.channelCount = 1; bridge.channelCountMode = 'explicit';
    // middle and side of the piano, so that it can be as narrow as a memory and as wide as a hall
    const cut = ctx.createChannelSplitter(2), join = ctx.createChannelMerger(2), mid = G(0.5), side = G(0), flip = G(-1), anti = G(-1); board.channelCount = 2; board.channelCountMode = 'explicit'; board.connect(cut);
    cut.connect(mid, 0); cut.connect(mid, 1); cut.connect(side, 0); cut.connect(flip, 1); flip.connect(side); mid.connect(join, 0, 0); mid.connect(join, 0, 1); side.connect(join, 0, 0); side.connect(anti); anti.connect(join, 0, 1); this.wide = [mid, side];
    // wood and wire are never quite at rest: the pitch wanders by two or three cents, as it does on everything that was ever recorded by hand
    const tape = ctx.createDelay(0.03); tape.delayTime.value = 0.006; join.connect(tape).connect(piano); this.drift.connect(tape.delayTime);
    // and whoever plays moves: a faint reflection from the body wanders the other way, so that no two seconds of a long note are alike
    const body = ctx.createDelay(0.05), away = G(-1.7), faint = G(0.17); body.delayTime.value = 0.0135; join.connect(body).connect(faint).connect(piano); this.drift.connect(away).connect(body.delayTime);
    { const sr = 8000, n = sr * 16, b = ctx.createBuffer(1, n, sr), x = b.getChannelData(0), s = ctx.createBufferSource(); for (const [k, cents, p] of [[3, 1.5, 0.4], [5, 1.8, 2.1], [9, 1.7, 5.2], [15, 1.1, 3.3], [69, 0.5, 1.2], [82, 0.45, 4.4]]) { const w = (2 * Math.PI * k) / 16, a = (cents * Math.LN2) / 1200 / w; for (let i = 0; i < n; i++) x[i] += a * Math.sin((w * i) / sr + p); } s.buffer = b; s.loop = true; s.connect(this.drift); s.start(); }
    for (const n of [piano, things, tones]) { n.connect(air); n.connect(n === things ? close : n === piano ? stands : here); n.connect(there); } // what lies on the table is nearer to us than the walls are
    close.connect(here); stands.connect(here); // the piano stands at the wall: more of the kitchen is in it than in anything else
    dry.connect(air); for (const [n, g] of [[air, 0.32], [here, 2.4], [there, 0.7]] as const) afar.connect(G(g)).connect(n); bridge.connect(this.pedal); this.veil = ctx.createBiquadFilter(); this.veil.type = 'lowpass'; this.veil.frequency.value = OPEN; this.veil.Q.value = 0.3; choir.connect(this.veil).connect(tones); this.choir = choir;
    const room = (job: Job, from: AudioNode, to: AudioNode, g: number): Promise<void> => new Promise((ok) => lib.when(job, (b) => {
      const v = ctx.createConvolver(), k = G(g); v.normalize = false; v.buffer = fit(b, ctx.sampleRate); from.connect(v).connect(k).connect(to); ok();
    }, -10));
    const need = [room({ k: 'wood' }, bridge, board, 1), room({ k: 'kitchen' }, this.near, this.all, LEVEL.kitchen)];
    if (stems) {
      const m = ctx.createChannelMerger(7), one = ctx.createConstantSource(), split = (n: AudioNode, at: number): void => { const s = ctx.createChannelSplitter(2), two = G(); two.channelCount = 2; two.channelCountMode = 'explicit'; n.connect(two).connect(s); s.connect(m, 0, at); s.connect(m, 1, at + 1); };
      split(this.all, 0); split(this.far, 3); this.pedal.connect(m, 0, 2); one.connect(this.hall).connect(this.depth).connect(m, 0, 5); one.connect(this.felts).connect(this.ring).connect(m, 0, 6); one.start();
      m.connect(this.out); this.out.channelCount = 7; this.out.channelCountMode = 'explicit'; this.out.channelInterpretation = 'discrete';
      this.ready = Promise.all(need).then(() => {});
    } else {
      this.hall.connect(this.depth).connect(this.all); this.felts.connect(this.ring).connect(this.all);
      void room({ k: 'vast', short: SMALL }, this.far, this.hall, LEVEL.vast); void room({ k: 'open', short: SMALL }, this.pedal, this.felts, LEVEL.strings);
      this.ready = Promise.all([limiter(ctx).then((l) => { this.all.connect(l.in); l.out.connect(this.out); }), ...need]).then(() => {});
    }
    this.score = new Score(this);
  }

  /** Play a buffer at a time. If it is still being made it is heard from where it would be by now, or not at all. */
  play(job: Job, t: number, to: Place | AudioNode, o: Shot = {}, got?: (v: Voice) => void): void {
    this.lib.when(job, (b) => {
      if (!o.keep) this.lib.drop(job);
      const c = this.ctx, at = Math.max(t, c.currentTime), late = at - t; if (late > 0.3 && !o.loop) return;
      // a panner halves the power of a single channel
      const v: Voice = { s: c.createBufferSource(), g: c.createGain(), rate: o.rate ?? 1, free: to === 'self' || to === 'held' }, { s, g } = v, loud = (o.gain ?? 1) * (o.pan !== undefined && b.numberOfChannels === 1 ? Math.SQRT2 : 1);
      s.buffer = b; s.loop = !!o.loop; s.playbackRate.value = (o.rate ?? 1) * (v.free ? 1 : this.speed);
      if (o.line && o.slide) { s.playbackRate.setValueAtTime(o.rate ?? 1, at); s.playbackRate.exponentialRampToValueAtTime((o.rate ?? 1) * o.slide, t + o.line[o.line.length - 1][0]); }
      if (o.line) { g.gain.setValueAtTime(0, at); for (const [x, y] of o.line) if (x > late) g.gain.linearRampToValueAtTime(loud * y, t + x); } else g.gain.value = loud;
      const end = typeof to === 'string' ? this.to[to] : to;
      if (o.pan !== undefined) { const p = c.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); s.connect(g).connect(p).connect(end); } else s.connect(g).connect(end);
      s.start(at, o.loop ? 0 : late * (o.rate ?? 1)); if (o.line) s.stop(Math.max(at, t + o.line[o.line.length - 1][0]) + 0.01); this.live.add(v); s.onended = () => { this.live.delete(v); g.disconnect(); };
      got?.(v);
    }, t);
  }
  /** Let something die away: tau = seconds to a third. */
  hush(v: Voice, t: number, tau: number): void { const now = Math.max(t, this.ctx.currentTime); hold(v.g.gain, now); v.g.gain.setTargetAtTime(0, now, tau); try { v.s.stop(now + tau * 9); } catch { /* has ended */ } }
  /** Every sound ends here and now, echoes included. */
  cut(t: number, secs = 0.007, spare?: Voice | null): void {
    const now = Math.max(t, this.ctx.currentTime);
    // the value is written down first: a ramp starts at the last thing that was planned, and that may be minutes ago
    for (const [p, v] of [[this.all.gain, this.shut ? 0 : LEVEL.all], [this.depth.gain, this.echo ? 1 : 0], [this.ring.gain, this.echo ? 1 : 0]] as const) { p.cancelScheduledValues(now); p.setValueAtTime(v, now); p.linearRampToValueAtTime(0, now + secs); }
    for (const v of this.live) if (v !== spare) try { v.s.stop(now + secs + 0.002); } catch { /* has ended */ }
    this.live.clear(); if (spare) this.live.add(spare); this.shut = true; this.echo = false;
  }
  /** Sound is allowed again. echoes: the open strings and the vast too; until then what they still hold stays outside. */
  open(t: number, echoes: boolean): void {
    const now = Math.max(t, this.ctx.currentTime);
    if (this.shut) { this.shut = false; this.all.gain.cancelScheduledValues(now); this.all.gain.setValueAtTime(LEVEL.all, now); }
    if (echoes && !this.echo) { this.echo = true; for (const p of [this.depth.gain, this.ring.gain]) { p.cancelScheduledValues(now); p.setValueAtTime(1, now); } }
  }
  /** The echoes draw in, down to v of what they were, or come out again. */
  echoes(t: number, v: number, secs: number): void { if (this.echo) for (const p of [this.depth.gain, this.ring.gain]) { const now = Math.max(t, this.ctx.currentTime); hold(p, now); p.setTargetAtTime(v, now, secs); } }
  shut = false; private echo = true;
  /** A hand lies on the reel of the world: 0 = it runs, 1 = deep and dull, hardly turning, 1.3 = it stands. Every pitch sinks together, as on a tape. */
  tape(reel: number): void {
    if (Math.abs(reel - this.reel) < 1e-4) return; this.reel = reel; this.speed = reel < 1 ? 1 - 0.65 * reel ** 0.9 : 0.35 * Math.max(0, 1 - (reel - 1) / 0.3);
    const t = Math.max(this.now, this.ctx.currentTime);
    for (const v of this.live) if (!v.free) v.s.playbackRate.setTargetAtTime(Math.max(0.004, (v.rate ?? 1) * this.speed), t, 0.02);
    for (const [g, f] of this.world) { g.gain.setTargetAtTime(reel > 1.29 ? 0 : 1 - smooth(0.75, 1.3, reel), t, 0.02); f.frequency.setTargetAtTime(reel < 1e-3 ? OPEN : 8500 * (350 / 8500) ** Math.min(1, reel), t, 0.03); }
  }
  private reel = 0;
  /** The right foot: 1 = all dampers off, 0 = down again (they do not quite silence what they fall on), or something between. */
  foot(down: number, t = this.now): void {
    const now = Math.max(t, this.ctx.currentTime);
    hold(this.pedal.gain, now); this.pedal.gain.setTargetAtTime(down, now, 0.012); hold(this.felts.gain, now); this.felts.gain.setTargetAtTime(Math.max(0.025, down), now, down ? 0.012 : 0.09);
  }
  /** A knob, turned smoothly; only when it has to move. */
  turn(p: AudioParam, v: number, tau = 0.1): void { const was = this.knobs.get(p) ?? NaN; if (Math.abs(was - v) < 1e-4 + Math.abs(v) * 0.01) return; this.knobs.set(p, v); p.setTargetAtTime(v, Math.max(this.now, this.ctx.currentTime), tau); }
  private readonly knobs = new Map<AudioParam, number>();
  width(w: number): void { this.turn(this.wide[1].gain, 0.5 * w, 0.4); }

  frame(now: number, x: State, ev: Happening[]): void { this.now = now; this.score.frame(now, x, ev); }
}

/** Stay where you are and forget what was planned. */
function hold(p: AudioParam, t: number): void { if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t); else { const v = p.value; p.cancelScheduledValues(t); p.setValueAtTime(v, t); } }
/** Convolvers insist on the context's own sample rate. */
export function fit(b: AudioBuffer, sr: number): AudioBuffer {
  if (b.sampleRate === sr) return b;
  const k = b.sampleRate / sr, n = Math.floor(b.length / k), o = new AudioBuffer({ numberOfChannels: b.numberOfChannels, length: n, sampleRate: sr });
  for (let c = 0; c < b.numberOfChannels; c++) { const a = b.getChannelData(c), d = o.getChannelData(c); for (let i = 0; i < n; i++) { const x = i * k, j = Math.floor(x); d[i] = (a[j] + ((a[j + 1] ?? 0) - a[j]) * (x - j)) * k; } }
  return o;
}
