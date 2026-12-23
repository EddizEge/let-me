/** Everything that is heard: turns the story into numbers for the engine, runs it live, or keeps a log for films. */
import type { Bus, Events, Frame } from '../contracts';
import type { Director } from '../director';
import { overlap } from './dsp';
import { Engine, type Happening, LEVEL, SMALL, type State } from './engine';
import { Library } from './library';
import { LATE, limiter } from './limiter';
import { Score } from './score';

export interface Sound {
  update(f: Frame): void;
  /** first touch: the browser allows sound from here on */
  begin(): void;
  mute(on: boolean): void;
  readonly muted: boolean;
  /** What goes to the loudspeakers, once begun: for measuring. */
  readonly out: AudioNode | null;
  /** Films: keep what is heard instead of playing it, and turn such a log into samples (48 kHz, left and right in turn). */
  record(): void; takes(): Take[]; /** only: for listening to one family of sounds alone */ render(log: Take[], seconds: number, only?: string[]): Promise<Float32Array>;
}
export interface Take { t: number; x: State; ev: Happening[] }

/** Page time -> sound card time: the card's clock moves in steps, the pictures' in jerks; a slow average of their distance keeps the notes even. */
const timer = (): ((t: number, now: number) => number) => { let gap = NaN; return (t, now) => { const d = now - t; gap = Number.isNaN(gap) || Math.abs(d - gap) > 0.06 ? d : gap + (d - gap) * 0.03; return t + gap + 0.012; }; };

/** beat and gate are only here so that a film looks at that very picture. */
const HEARD: Array<keyof Events> = ['beat', 'gate', 'letgo', 'cord', 'lamp', 'touch', 'again', 'stop', 'turn', 'line', 'pick', 'late'];

export function createSound(bus: Bus, director: Director | null): Sound {
  const lib = new Library();
  let ctx: AudioContext | null = null, engine: Engine | null = null, master: GainNode | null = null, muted = false, queue: Happening[] = [], log: Take[] | null = null, pull = 0, told = false;
  const clock = timer();
  for (const k of HEARD) bus.on(k, (e) => { if (k === 'cord') pull = (e as Events['cord']).pull; if (engine || log) queue.push([k, { ...(e as Record<string, number>) }]); });
  // the first things needed are made while the page still loads
  for (const k of ['wood', 'kitchen', 'open', 'vast'] as const) lib.ask(k === 'wood' || k === 'kitchen' ? { k } : { k, short: SMALL }, k === 'vast' ? 50 : -5);
  { const s = new Score({ lib } as Engine); s.order(-1, 1, director?.lang); }

  const sound: Sound = {
    begin() {
      if (ctx) { if (ctx.state !== 'running' && !document.hidden) void ctx.resume(); return; }
      try { ctx = new AudioContext({ latencyHint: 'interactive', sampleRate: 48000 }); } catch { ctx = new AudioContext(); }
      // a piece one listens to, not the click of a button: it is heard when the telephone is set to silent, too (the switch is in the corner)
      const session = (navigator as { audioSession?: { type: string } }).audioSession; if (session) try { session.type = 'playback'; } catch { /* then not */ }
      const c = ctx; engine = new Engine(c, lib); master = c.createGain(); master.gain.value = muted ? 0 : 1; engine.out.connect(master).connect(c.destination);
      document.addEventListener('visibilitychange', () => {
        const m = master!.gain;
        if (document.hidden) { m.setTargetAtTime(0, c.currentTime, 0.06); setTimeout(() => { if (document.hidden) void c.suspend(); }, 350); } else { m.setTargetAtTime(muted ? 0 : 1, c.currentTime, 0.25); c.resume().catch(() => { left = 40; setTimeout(again, 400); }); }
      });
      // The sound card can go away for a moment (headphones pulled). The browser stops the context then and says so once: keep asking.
      let left = 0;
      const again = (): void => { if (c.state === 'running' || c.state === 'closed' || --left < 0) return; if (!document.hidden) c.resume().catch(() => {}); setTimeout(again, 800); };
      c.addEventListener('error', () => { left = 40; setTimeout(again, 250); });
      // a telephone call, another program that takes the loudspeaker: stopped from outside, and nobody says when it may go on
      c.addEventListener('statechange', () => { if (c.state !== 'running' && !document.hidden) { left = 40; setTimeout(again, 400); } });
      navigator.mediaDevices?.addEventListener?.('devicechange', () => { left = Math.max(left, 5); setTimeout(again, 400); });
      void c.resume();
    },
    mute(on) { muted = on; if (ctx && master) master.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, 0.06); },
    get muted() { return muted; },
    update(f) {
      const x: State = { beat: f.beat, since: f.since, done: f.done, ring: f.ring, story: f.story, year: f.year, hand: f.hand, first: f.first, lamp: f.lamp, lit: f.lit, pull: Math.max(pull, f.cord.pull), dt: f.dt, talk: f.talk, stop: f.stop, held: f.held, turn: f.turn, aim: f.aim, pick: f.pick, ended: f.ended, flee: Math.min(0, f.cord.pull), lang: director?.lang ?? 'en' }, ev = queue;
      if (log) { log.push({ t: f.t, x, ev }); queue = []; return; }
      // While there is no sound, what is over is over: a sentence or a press from before is not played late.
      if (!engine || !ctx || ctx.state !== 'running') { queue = queue.filter(([k]) => k !== 'line' && k !== 'gate' && k !== 'touch' && k !== 'pick'); return; }
      queue = [];
      // Whatever goes wrong in here, the picture must go on.
      try { engine.frame(clock(f.t, ctx.currentTime), x, ev); } catch (e) { if (!told) { told = true; console.error('sound', e); } }
    },
    get out() { return master; },
    record() { log = []; queue = []; }, takes: () => log ?? [],
    async render(takes, seconds, only) {
      const log = takes.map((k) => ({ ...k }));
      const rate = 48000, len = Math.ceil(seconds * rate), off = new OfflineAudioContext(7, len, rate), e = new Engine(off, lib, true), quantum = 128 / rate, t0 = log[0]?.t ?? 0;
      if (only) for (const [n, g] of Object.entries(e.to)) if (!only.includes(n)) g.gain.value = 0;
      off.destination.channelInterpretation = 'discrete'; e.out.connect(off.destination);
      const spent: number[] = [performance.now()], mark = (): void => { spent.push(performance.now()); };
      await e.ready; mark();
      let prev = -1, quiet = 0;
      const step = async (k: Take): Promise<void> => { e.frame(k.t - t0, k.x, k.ev); await lib.idle(); };
      for (const [i, k] of log.entries()) {
        const n = Math.floor((k.t - t0) / quantum + 1e-6), later = log[i + 1]; if (n * quantum >= seconds) break;
        if ((!k.ev.length && prev >= 0 && ++quiet < 4) || n <= prev) { if (later) { later.ev = [...k.ev, ...later.ev]; later.x = { ...later.x, dt: later.x.dt + k.x.dt }; } continue; } // where nothing happens, every fourth picture is enough
        quiet = 0; prev = n;
        if (n === 0) await step(k); else void off.suspend(n * quantum).then(async () => { await step(k); void off.resume(); });
      }
      // the two long convolutions are ten times faster in large pieces than inside the context
      const s = await off.startRendering(); mark();
      const mix = new AudioBuffer({ numberOfChannels: 2, length: len + LATE, sampleRate: rate });
      await new Promise<void>((ok) => lib.when({ k: 'open', short: SMALL }, (a) => lib.when({ k: 'vast', short: SMALL }, (v) => {
        const deep = s.getChannelData(5), ring = s.getChannelData(6);
        for (let c = 0; c < 2; c++) {
          const d = mix.getChannelData(c), x = s.getChannelData(c), h = overlap(s.getChannelData(2), a.getChannelData(c)), w = overlap(s.getChannelData(3 + c), v.getChannelData(c));
          for (let i = 0; i < len; i++) d[i] = x[i] + (h[i] * LEVEL.strings * ring[i] + w[i] * LEVEL.vast * deep[i]) * LEVEL.all;
        }
        ok();
      }))); mark();
      const last = new OfflineAudioContext(2, len + LATE, rate), src = last.createBufferSource(), l = await limiter(last);
      src.buffer = mix; src.connect(l.in); l.out.connect(last.destination); src.start();
      const b = await last.startRendering(), L = b.getChannelData(0).subarray(LATE), R = b.getChannelData(1).subarray(LATE), o = new Float32Array(L.length * 2);
      mark(); console.debug('render ms: rooms, stems, echoes, limiter', spent.slice(1).map((x, i) => Math.round(x - spent[i])).join(' '));
      for (let i = 0; i < L.length; i++) { o[i * 2] = L[i]; o[i * 2 + 1] = R[i]; }
      return o;
    },
  };
  return sound;
}
