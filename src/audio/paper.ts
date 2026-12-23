/** Paper, pencil, rubber. The seed is the take. */
import { type Clip, clamp, edges, eqAll, lerp, Rng, smooth, stereo } from './dsp';
import { type Recipes, TABLE } from './foley';
import { air, bump, crinkle, type Curve, onto, rub, snap, thud } from './matter';

const S = 48000, UNDER = TABLE.map(([f, t, a]): [number, number, number] => [f * 1.07, t * 0.8, a]);

/** Graphite over the grain of paper, on a table: hiss that breathes with the hand, a little of the hollow wood below. */
function draw(c: Clip, r: Rng, at: number, dur: number, speed: Curve, amp: number, pan = 0): void {
  rub(c, r, { at, dur, speed, amp: 0.09 * amp, f: 5800, q: 0.9, grain: 0.35, pan }); rub(c, r, { at, dur, speed, amp: 0.025 * amp, f: 1100, q: 2, grain: 0.45, pan });
}
/** Paper that is moved: thousands of tiny folds, dense and bright; strong = how it is moved, along the way. */
const rustle = (c: Clip, r: Rng, at: number, dur: number, amp: number, strong: Curve, f = 4200, pan: Curve = () => 0): void => {
  const moves = Array.from({ length: Math.max(3, Math.round(dur * 14)) }, () => r.range(0.15, 1)), way = (u: number): number => { const x = clamp(u, 0, 0.999) * (moves.length - 1), j = Math.floor(x); return strong(u) * lerp(moves[j], moves[j + 1], smooth(0, 1, x - j)); };
  crinkle(c, r, { at, dur, rate: (u) => 1200 + 5200 * way(u), f: (u) => f * (0.75 + 0.4 * way(u)), amp: (u) => amp * way(u), heavy: 1.5, spread: 0.55, pan, wide: 0.3 });
  rub(c, r, { at, dur, speed: (u) => way(u) * 0.9, amp: amp * 0.35, f: f * 1.1, grain: 0.5, pan: pan(0.5) });
};
/** The tip comes down. */
const tip = (c: Clip, r: Rng, at: number, g: number): void => { snap(c, r, at, 1.2, 2600, 0.035 * g); thud(c, r, at, 210, 0.022 * g, 7); };
/** One word by somebody who writes quickly: a stroke for every two or three letters, up and down, never quite as fast twice. */
export function scribble(c: Clip, r: Rng, at: number, secs: number, amp: number): void {
  const n = Math.max(1, Math.round(secs / 0.11)); tip(c, r, at, 0.3 * amp);
  for (let i = 0; i < n; i++) { const d = secs / n, v = r.range(0.45, 0.9) * (i % 2 ? 0.8 : 1); draw(c, r, at + i * d, d * r.range(0.8, 1.1), (u) => v * (0.12 + 0.88 * Math.sin(Math.PI * u) ** 1.2) * smooth(0, 0.08, u) * smooth(1, 0.92, u), amp); }
}
/** Strokes of a child: this long, this fast, a breath in between; everything in twelfths of a second, like the pictures. */
function child(c: Clip, r: Rng, from: number, to: number, rest: Array<[number, number]>, amp: number): void {
  for (let t = from; t < to - 0.05; ) {
    const pause = rest.find(([a, b]) => t >= a && t < b); if (pause) { t = pause[1]; continue; }
    const n = 3 + r.int(7), dur = Math.min(n / 12, to - t), v = r.range(0.45, 0.95), lean = r.range(0.3, 0.7), step = Array.from({ length: n + 1 }, () => r.range(0.72, 1.1));
    tip(c, r, t, 0.5 * v);
    draw(c, r, t, dur, (u) => v * Math.sin(Math.PI * u ** (0.6 + lean * 0.6)) * lerp(step[Math.floor(u * n)], step[Math.min(n, Math.floor(u * n) + 1)], smooth(0, 1, (u * n) % 1)) * (0.8 + 0.2 * Math.cos(2 * Math.PI * u * n)), amp);
    t += dur + (r.next() < 0.3 ? r.range(0.12, 0.3) : r.range(0.02, 0.07));
  }
}

export const PAPER: Recipes = {
  /** A child draws a round world, looks up at the lamp, draws on and stops a finger's width before the end. 'busy' is cut off by somebody else, in the middle of a stroke. */
  circle(seed) { const r = new Rng(seed), c = stereo(S, 7.2); child(c, r, 0, 1.7, [], 1); child(c, r, 2.9, 6.15, [[4.35, 4.62]], 1); tip(c, r, 6.22, 0.5); draw(c, r, 6.22, 0.74, (u) => 0.5 * smooth(0, 0.2, u) * (1 - 0.75 * u), 1); return edges(onto(eqAll(c, 'hp', 160, 0.7), UNDER, 0.5), 0.001, 0.02); },
  busy(seed) { const r = new Rng(seed), c = stereo(S, 5.24); child(c, r, 0, 4.86, [[1.5, 2.5]], 1); tip(c, r, 4.9, 0.6); draw(c, r, 4.9, 0.7, (u) => 0.85 * Math.sin(Math.PI * u) ** 0.4, 1); return edges(onto(eqAll(c, 'hp', 160, 0.7), UNDER, 0.5), 0.001, 0.003); },
  /** Somebody who writes a great deal: small quick letters, a gap, the next word. */
  write(seed) { const r = new Rng(seed + 60), c = stereo(S, 2.2); for (let t = 0.02; t < 1.95; t += r.range(0.09, 0.2)) for (let i = 0, n = 2 + r.int(5); i < n && t < 2; i++) { const d = r.range(0.06, 0.16), v = r.range(0.45, 0.95); if (!i) tip(c, r, t, 0.3); draw(c, r, t, d * 1.15, (u) => v * (0.12 + 0.88 * Math.sin(Math.PI * u) ** 1.2) * smooth(0, 0.08, u) * smooth(1, 0.92, u), 0.9); t += d; } return edges(onto(eqAll(c, 'hp', 170, 0.7), UNDER, 0.5), 0.001, 0.02); },
  /** The check marks of the viewer, close to the ear: short down, long up. 2 = the machine was wrong once. */
  mark(seed) {
    const r = new Rng(seed + 20), c = stereo(S, 0.8);
    if (seed === 2) { tip(c, r, 0.002, 1); draw(c, r, 0.004, 0.25, (u) => 1.1 * Math.sin(Math.PI * u), 1.5); tip(c, r, 0.27, 0.7); draw(c, r, 0.272, 0.05, bump, 1.2); draw(c, r, 0.33, 0.06, bump, 1.2); }
    else { tip(c, r, 0.002, 1); draw(c, r, 0.004, 0.05 + r.range(0, 0.015), (u) => 0.75 * bump(0.1 + 0.85 * u), 1.4); draw(c, r, 0.06, 0.13 + r.range(0, 0.04), (u) => 1.1 * Math.sin(Math.PI * u ** 0.8) ** 1.2, 1.5); }
    return edges(onto(eqAll(c, 'hp', 150, 0.7), UNDER, 0.6), 0.0005, 0.05);
  },
  /** A name nobody read: one quick loop. */
  sign(seed) { const r = new Rng(seed), c = stereo(S, 1.1); tip(c, r, 0.002, 1); draw(c, r, 0.004, 0.18, (u) => 0.8 * Math.sin(Math.PI * u), 1.5); draw(c, r, 0.15, 0.22, (u) => 1.05 * Math.sin(Math.PI * u), 1.5); draw(c, r, 0.33, 0.24, (u) => (1 - u) * smooth(0, 0.25, u), 1.5); return edges(onto(eqAll(c, 'hp', 150, 0.7), UNDER, 0.6), 0.0005, 0.05); },
  /** The eraser, as the lamp would do it: no scratching, a breath over the paper that opens and closes. */
  wipe(seed) {
    const r = new Rng(seed + 30), c = stereo(S, 0.75), k = 2 ** r.range(-0.15, 0.15), way = seed & 1 ? 0.25 : -0.25;
    air(c, r, { at: 0, dur: 0.6, amp: (u) => 0.5 * smooth(0, 0.42, u) * (1 - smooth(0.42, 1, u)), f: (u) => (400 + 2100 * smooth(0, 0.45, u) * (1 - 0.6 * smooth(0.45, 1, u))) * k, q: 0.75, rough: 0.12, pan: (u) => way * (1 - 2 * u) });
    rustle(c, r, 0.08, 0.36, 0.012, bump, 2600); return edges(eqAll(c, 'hp', 220, 0.7), 0.02, 0.15);
  },
  crumbs(seed) { const r = new Rng(seed), c = stereo(S, 0.9); rub(c, r, { at: 0.05, dur: 0.24, speed: bump, amp: 0.05, f: 2600, grain: 0.5 }); rub(c, r, { at: 0.36, dur: 0.3, speed: bump, amp: 0.05, f: 2900, grain: 0.5 }); return edges(c, 0.001, 0.1); },
  /** A sheet leaves the stack like a bird: seed even = to the left of the lens, odd = to the right. Each beat is a clap of paper with nothing in between. */
  wing(seed) {
    const r = new Rng(seed + 100), n = 4 + r.int(3), rate = r.range(8, 11.5), dur = n / rate + 0.1, c = stereo(S, dur + 0.16), side = seed & 1 ? 1 : -1, k = r.range(0.85, 1.25), pan = (u: number): number => side * smooth(0.15, 0.9, u) * 0.95, near = (u: number): number => 0.15 + 0.85 * Math.exp(-(((u - 0.5) / 0.24) ** 2));
    for (let j = 0; j < n; j++) {
      const t = (j + 0.05 + r.gauss() * 0.05) / rate + 0.008, u = t / dur, g = near(u) * r.range(0.8, 1.1), p = pan(u); if (t < 0) continue;
      air(c, r, { at: t, dur: 0.075, amp: (v) => 0.34 * g * bump(v ** 0.6), f: (v) => (420 + 500 * bump(v)) * k, q: 0.5, pan: () => p, rough: 0.5 });
      rustle(c, r, t + 0.006, 0.06, 0.16 * g, (v) => bump(v ** 0.5), 3400 * k, () => p);
    }
    return edges(eqAll(c, 'hp', 150, 0.7), 0.002, 0.08);
  },
  /** The parent takes the next sheet from the stack. */
  page(seed) {
    const r = new Rng(seed + 200), dur = r.range(0.45, 0.75), c = stereo(S, dur + 0.25), pan = r.range(-0.45, -0.15);
    rustle(c, r, 0, dur, 0.2, (u) => bump(0.08 + 0.86 * u), 4300, () => pan); air(c, r, { at: 0.02, dur, amp: (u) => 0.03 * bump(u), f: (u) => 500 + 700 * u, q: 0.7, pan: () => pan }); thud(c, r, dur + 0.02, 130, 0.03, 16, pan); rustle(c, r, dur, 0.09, 0.08, (u) => 1 - u, 3600, () => pan);
    return edges(eqAll(c, 'hp', 110, 0.7), 0.002, 0.08);
  },
  /** The torn tag lands on the table. */
  tag(seed) { const r = new Rng(seed), c = stereo(S, 0.5); thud(c, r, 0.006, 170, 0.05, 11); rustle(c, r, 0.003, 0.07, 0.2, (u) => 1 - u, 4000); thud(c, r, 0.085, 190, 0.02, 9); rustle(c, r, 0.08, 0.12, 0.09, (u) => 1 - u, 4000); return edges(eqAll(c, 'hp', 110, 0.7), 0.0005, 0.1); },
  /** A small card folds itself flat. */
  fold(seed) { const r = new Rng(seed + 50), c = stereo(S, 0.6); rustle(c, r, 0, 0.27, 0.16, (u) => u ** 1.5, 3600); snap(c, r, 0.262, 1.8, 1500, 0.06); thud(c, r, 0.264, 200, 0.05, 9); rustle(c, r, 0.27, 0.16, 0.07, (u) => 1 - u, 3800); return edges(eqAll(c, 'hp', 120, 0.7), 0.002, 0.08); },
  /** A sheet is laid down on others: it bends, its edge arrives, the rest follows, a hand smooths it once. */
  lay(seed) {
    const r = new Rng(seed + 40), c = stereo(S, 1); rustle(c, r, 0, 0.27, 0.13, bump, 3900); thud(c, r, 0.265, 115, 0.055, 20); rustle(c, r, 0.26, 0.1, 0.17, (u) => 1 - u, 3600);
    rub(c, r, { at: 0.44, dur: 0.38, speed: (u) => bump(u) * 0.8, amp: 0.05, f: 2600, grain: 0.45 });
    return edges(eqAll(c, 'hp', 80, 0.7), 0.002, 0.15);
  },
  /** The signed sheet comes towards us until there is nothing else: a large leaf that bends to and fro, five times, each one closer. */
  white(seed) {
    const r = new Rng(seed), c = stereo(S, 1.4);
    for (const [t, g] of [[0.02, 0.2], [0.27, 0.34], [0.5, 0.52], [0.7, 0.76], [0.88, 1]]) { const side = r.range(-0.4, 0.4); air(c, r, { at: t, dur: 0.17, amp: (u) => 0.32 * g * bump(u ** 0.7), f: (u) => 260 + 260 * bump(u), q: 0.5, pan: () => side, rough: 0.5 }); rustle(c, r, t, 0.16, 0.24 * g, (u) => bump(u ** 0.6), 3000, () => side); }
    return edges(eqAll(c, 'hp', 110, 0.7), 0.01, 0.2);
  },
  /** Afterwards: one sheet of a stack gives way to the others, softly. Mostly nothing. */
  settle(seed) {
    const r = new Rng(seed + 300), c = stereo(S, 1), pan = r.range(-0.4, 0.4), t = r.range(0.25, 0.45);
    rustle(c, r, 0.02, t, 0.08, (u) => u ** 1.3 * (1 - smooth(0.85, 1, u)) + 0.05, 3600, () => pan); thud(c, r, t + 0.01, 120, 0.012, 18, pan); rustle(c, r, t, 0.12, 0.05, (u) => 1 - u, 3400, () => pan);
    return edges(eqAll(c, 'hp', 120, 0.7), 0.004, 0.2);
  },
};
