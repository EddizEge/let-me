/**
 * 2038: you hold the card down and the world stands still. What one hears then: what it costs to hold it (rope, wood, a heart), and what stops
 * far away. Then the switch of 2076. Every distance is baked in, so that a cut is a cut.
 */
import { bump, air, body, creak, crinkle, hit, rub, snap, thud } from './matter';
import { type Clip, edges, eq, lerp, mix, mono, overlap, Rng, smooth, stereo, Svf, TAU } from './dsp';
import { strike, wood } from './piano';
import { tail } from './rooms';
import { SAY, sing } from './cups';
import { HARD } from './tones';

const SR = 32000;
/** Heard across a town or down a corridor: secs = how long it answers, wet = how much of it is answer. */
function far(c: Clip, r: Rng, secs: number, wet: number, dark: number): Clip {
  const h = tail(c.sr, secs, r, (f) => lerp(secs * 1.3, secs * 0.4, smooth(300, 5000, f)), (f) => 1 / (1 + (f / dark) ** 2) / (1 + (90 / f) ** 2), { rise: (t) => smooth(0.004, 0.05, t) }); let p = 0; for (const v of h.ch[0]) p += v * v;
  return { sr: c.sr, ch: [0, 1].map((e) => { const x = c.ch[e] ?? c.ch[0], y = overlap(x, h.ch[e]), k = wet / Math.sqrt(p); for (let i = 0; i < y.length; i++) y[i] = x[i] * (1 - wet) + y[i] * k; return y; }) };
}

export const HALT: Record<string, (seed: number) => Clip> = {
  /** Rope and wood under a load they were not made for: it moans, sticks, moans again; between two moans the fibres give, one by one. */
  strain(seed) {
    const r = new Rng(700 + seed * 13), dur = r.range(0.6, 1.05), c = stereo(SR, dur + 0.3), from = r.range(140, 215), press = (u: number): number => bump(u ** 0.7) * (0.34 + 0.66 * Math.abs(Math.sin(TAU * 1.83 * u + seed)));
    creak(c, r, { at: 0.01, dur, slips: (u) => from * 1.13 ** u * (1 + 0.37 * Math.sin(TAU * 1.83 * u + seed)), amp: (u) => 0.3 * press(u), modes: body(new Rng(425 + seed), 12, 384, 1260, 0.012, 0.027, 0.145), order: 0.62, contact: 0.067 });
    rub(c, r, { at: 0.01, dur, speed: press, amp: 0.3, f: 975, q: 0.7, grain: 0.95 }); crinkle(c, r, { at: 0, dur, rate: (u) => 20 + 90 * press(u), f: () => 1700, amp: () => 0.35, heavy: 4.5, spread: 0.6, long: 1.2 });
    return edges(c, 0.02, 0.15);
  },
  /** One's own heart: twice, the second one smaller. Loud enough in the hundreds that a telephone has it, too. */
  heart(seed) {
    const r = new Rng(31 + seed), c = mono(SR, 0.75), x = c.ch[0];
    for (const [t, g, f] of [[0.01, 1, 54], [0.27, 0.62, 66]]) {
      const i0 = Math.floor(t * SR), v = new Svf(); let p = 0;
      for (let i = 0; i < SR * 0.3; i++) { const s = i / SR, e = (1 - Math.exp(-s / 0.006)) * Math.exp(-s / 0.062); p += (TAU * f * (1 + 0.9 * Math.exp(-s / 0.018))) / SR; const y = Math.sin(p) * e; x[i0 + i] += g * (0.75 * y + 0.3 * Math.tanh(4 * y) * Math.exp(-s / 0.05) + 0.12 * v.set(320, 0.7, SR).run(r.gauss()).lp * Math.exp(-s / 0.014)); }
    }
    eq(x, SR, 'lp', 520, 0.6); return edges(c, 0.001, 0.2);
  },
  /** Somebody's pizza stays where it is, in the air: the four little propellers lose heart one after the other, and it says so, politely. */
  pizza() {
    // what one hears of a propeller is air, chopped: a gust with every blade, none like the one before; of the motor hardly more than a shiver
    const r = new Rng(12), c = stereo(SR, 2.6), x = new Float32Array(c.ch[0].length);
    for (let k = 0; k < 4; k++) {
      const own = [1, 1.09, 0.92, 1.16][k], stop = 0.6 + 0.4 * k, low = new Svf(), high = new Svf(); let ph = r.next(), wob = 0, slow = 0, blade = 1, was = 0, rough = 0;
      for (let i = 0; i < 2.05 * SR; i++) {
        const t = i / SR, push = 1 + 0.16 * Math.sin(TAU * (2.3 + 0.4 * k) * t + k) * smooth(0.25, 0.6, t), fall = (t < 0.32 ? 1 : 0.62 + 0.38 * Math.exp(-(t - 0.32) / 0.5)) * push * (t < stop ? 1 : Math.exp(-(t - stop) / 0.16)), on = t < stop ? 1 : Math.exp(-(t - stop) / 0.1);
        wob += (r.gauss() - wob) * 0.0015; slow += (r.gauss() - slow) * 0.0004; ph += (88 * own * fall * (1 + 1.6 * wob)) / SR; const u = ph - Math.floor(ph); if (u < was) blade = 0.55 + 0.9 * r.next(); was = u;
        if ((i & 31) === 0) { low.set(330 + 420 * fall, 0.6, SR); high.set(1300 + 1500 * fall, 0.5, SR); }
        const cut = blade * Math.exp(-(((u - 0.28) / 0.13) ** 2)) + 0.16, z = r.gauss(); rough += (z - rough) * 0.5;
        x[i] += on * fall ** 1.5 * (1 + 9 * slow) * (cut * (1.25 * low.run(z).bp + 0.6 * high.run(rough).bp) + 0.035 * blade * Math.sin(TAU * ph) + 0.02 * Math.sin(TAU * 2 * ph + 1)) * 0.5;
      }
    }
    for (const [t, f] of [[0.42, 1318.5], [0.95, 1174.7], [1.55, 880]]) for (let i = 0, i0 = Math.floor(t * SR); i < 0.13 * SR; i++) { const s = i / SR; x[i0 + i] += 0.2 * smooth(0, 0.004, s) * (1 - smooth(0.09, 0.13, s)) * (Math.sin(TAU * f * s) + 0.12 * Math.sin(TAU * 3 * f * s)); }
    c.ch[0].set(x); c.ch[1].set(x); return edges(far(c, r, 0.9, 0.24, 2600), 0.02, 0.4);
  },
  /** The heating goes off: water stands still in an old house, a pipe knocks, knocks again further down, and the cold comes in under the door. */
  pipes() {
    const r = new Rng(33), c = mono(SR, 4.2), iron = [[187, 0.42, 1], [312, 0.36, 0.8], [521, 0.3, 0.7], [866, 0.22, 0.5], [1240, 0.15, 0.36], [1905, 0.1, 0.2], [2750, 0.05, 0.1]];
    for (const [t, g, k] of [[0.02, 1, 1], [0.29, 0.6, 1.02], [0.5, 0.75, 0.94], [1.12, 0.42, 0.84], [1.95, 0.26, 0.75]]) { hit(c, r, t, iron.map(([f, d, a]) => [f * k, d, a] as [number, number, number]), 0.42 * g, 0.5); thud(c, r, t, 96 * k, 0.5 * g, 24); }
    for (let t = 1.2; t < 3.4; t += r.range(0.14, 0.5)) hit(c, r, t, [[2140 * r.range(0.9, 1.1), 0.02, 0.5], [3480, 0.012, 0.3]], 0.05 * r.next(), 0.2);
    air(c, r, { at: 0.5, dur: 3.6, amp: (u) => 0.34 * Math.sin(Math.PI * u ** 0.8), f: (u) => 420 + 480 * Math.sin(Math.PI * u) + 90 * Math.sin(TAU * 1.6 * u), q: 3.2, rough: 0.35 });
    return edges(far(c, r, 1.5, 0.42, 2600), 0.0005, 0.6);
  },
  /** Forty planes that do not know where to land: engines, very high up, going round; first one, then so many that the sky is full of them. */
  planes() {
    const sr = 24000, r = new Rng(40), c = stereo(sr, 9.5), n = c.ch[0].length;
    for (let q = 0; q < 11; q++) {
      const at = 4.6 * (q / 10) ** 0.8, turn = r.range(0.11, 0.2), ph = r.next() * TAU, f0 = r.log(96, 178), g = q ? r.range(0.35, 0.8) : 1, low = new Svf(), mid = new Svf(); let p = r.next(), w = r.next();
      for (let i = Math.floor(at * sr); i < n; i++) {
        const t = i / sr, a = TAU * turn * t + ph, near = 0.62 + 0.38 * Math.sin(a), dop = 1 + 0.045 * Math.cos(a), e = g * smooth(0, 1.5, t - at) * near; if ((i & 63) === 0) { low.set((210 + 240 * near) * dop, 0.7, sr); mid.set(f0 * 5.2 * dop, 5, sr); }
        p += (f0 * dop) / sr; w += (f0 * 6.31 * dop) / sr; const z = r.gauss(), y = e * (low.run(z).lp * 0.9 + mid.run(z).bp * 0.34 + 0.16 * Math.sin(TAU * p) + 0.09 * Math.sin(TAU * 2 * p + 1) + 0.028 * near * Math.sin(TAU * w)), s = 0.7 * Math.sin(a * 0.5 + q);
        c.ch[0][i] += y * Math.sqrt(1 - s); c.ch[1][i] += y * Math.sqrt(1 + s);
      }
    }
    return edges(far(c, r, 1.8, 0.4, 1600), 0.3, 1.2);
  },
  /** Your mother's heart, on a machine nobody reads: it limps, waits, waits longer. */
  hers() {
    const r = new Rng(77), c = mono(SR, 4.6), x = c.ch[0]; for (const [t, g] of [[0.02, 1], [0.9, 0.92], [1.74, 0.72], [2.9, 0.5]]) for (const [d, k, f] of [[0, 1, 62], [0.24, 0.6, 74]]) { const i0 = Math.floor((t + d) * SR); let p = 0; for (let i = 0; i < SR * 0.3; i++) { const s = i / SR; p += (TAU * f * (1 + 0.8 * Math.exp(-s / 0.016))) / SR; const y = Math.sin(p) * (1 - Math.exp(-s / 0.006)) * Math.exp(-s / 0.06); x[i0 + i] += g * k * (0.7 * y + 0.35 * Math.tanh(4 * y) * Math.exp(-s / 0.045)); } }
    eq(x, SR, 'lp', 620, 0.6); return edges(far(c, r, 0.9, 0.3, 900), 0.001, 0.6);
  },
  /** A train, somewhere in the town, that has to stop now, heard through the ground: its weight, the joints of the rails further and further apart, one last push; the air goes out of the brakes. */
  train() {
    const r = new Rng(88), c = mono(SR, 4.4), x = c.ch[0], stop = 2.5, v = (t: number): number => Math.max(0, 1 - t / stop) ** 0.75, low = new Svf(), mid = new Svf(); let gust = 0;
    for (let i = 0; i < stop * SR; i++) {
      const t = i / SR, s = v(t); if ((i & 63) === 0) { gust += (r.gauss() - gust) * 0.03; low.set(52 + 70 * s, 1.1, SR); mid.set(170 + 160 * s, 0.6, SR); }
      const z = r.gauss(); x[i] += low.run(z).lp * 1.7 * s ** 0.5 * (1 + 0.8 * gust) + mid.run(z).bp * 0.12 * s;
    }
    // the motor under the floor runs down with it, from the knee to the sole
    { let p = 0; for (let i = 0; i < stop * SR; i++) { const t = i / SR, s = v(t); p += (TAU * (38 + 84 * s ** 1.4)) / SR; x[i] += 0.55 * smooth(0, 0.12, t) * s ** 0.35 * (Math.sin(p) + 0.35 * Math.sin(2 * p + 0.5) + 0.1 * Math.sin(3 * p)); } }
    for (let t = 0.05, w = 0; t < stop - 0.1; t += w) { w = 0.21 / Math.max(0.2, v(t)); for (const d of [0, 0.08 / Math.max(0.35, v(t))]) { hit(c, r, t + d, body(r, 8, 170, 900, 0.01, 0.035, -0.8), 0.6 * v(t) ** 0.3, 1); thud(c, r, t + d, 66, 1.1 * v(t) ** 0.3, 34); } }
    for (const [t, g] of [[stop - 0.02, 1], [stop + 0.16, 0.5]]) { hit(c, r, t, body(r, 10, 160, 900, 0.03, 0.09, -0.6), 0.32 * g, 1.2); thud(c, r, t, 55, 1.1 * g, 60); }
    air(c, r, { at: stop + 0.45, dur: 1.1, amp: (u) => 0.13 * Math.min(1, u * 9) * (1 - u) ** 2, f: (u) => 1900 - 900 * u, q: 0.5, rough: 0.25 });
    return edges(far(c, r, 1.6, 0.55, 700), 0.05, 0.6);
  },
  /** A big house full of machines that keep people alive: one of them, at the end of a long corridor, thin and cold. It counts, slower and weaker; the fourth time it does not get to the end. */
  ward() {
    const r = new Rng(19), c = mono(SR, 4.4), x = c.ch[0], beats: Array<[t: number, d: number, g: number]> = [[0.05, 0.15, 1], [0.66, 0.15, 0.85], [1.4, 0.15, 0.66], [2.32, 0.5, 0.45]]; let p = 0;
    for (let i = 0; i < x.length; i++) { const t = i / SR; let e = 0; for (const [at, d, g] of beats) if (t >= at && t < at + d) e = g * smooth(0, 0.006, t - at) * smooth(0, 0.01, at + d - t) * (d > 0.3 ? 1 - 0.85 * smooth(0.15, 1, (t - at) / d) : 1); p += (TAU * 987.8 * (1 - 0.05 * smooth(2.36, 2.8, t))) / SR; x[i] = 0.5 * e * (Math.sin(p) + 0.05 * Math.sin(2 * p)); }
    return edges(far(c, r, 1.3, 0.32, 3000), 0.001, 0.9);
  },
  /** What your mother hummed, far off, on the piano; in the fourth note somebody pulls the plug, and the tape runs down. */
  hummed() {
    const sr = 48000, r = new Rng(31), dry = mono(sr, 3.4), x = dry.ch[0], box = wood(sr); for (const [t, m, v] of [[0, 66, 0.55], [0.8, 69, 0.44], [1.07, 67, 0.55], [2.0, 64, 0.52]]) { const n = strike({ m, v, hand: 0.9, hold: 2.4, seed: 4400 + m }), k = n.sr / sr, y = n.ch[0]; for (let i = 0; i < y.length / k && Math.floor(t * sr) + i < x.length; i++) { const at = i * k, j = Math.floor(at); x[Math.floor(t * sr) + i] += y[j] + ((y[j + 1] ?? 0) - y[j]) * (at - j); } }
    const y = overlap(x, box.ch[0]), out = mono(sr, 3.2), z = out.ch[0]; let at = 0, speed = 1; for (let i = 0; i < z.length; i++) { const t = i / sr; if (t > 2.12) speed = Math.max(0, 1 - ((t - 2.12) / 0.75) ** 0.8); at += speed; const j = Math.floor(at); z[i] = (y[j] + (y[j + 1] - y[j]) * (at - j)) * (t > 2.12 ? Math.min(1, speed * 2.5) : 1); }
    eq(z, sr, 'lp', 1900, 0.6); eq(z, sr, 'hp', 180, 0.7); return edges(far(out, r, 1.1, 0.45, 1800), 0.001, 0.3);
  },
  /** Your child calls: the first two of the notes it asks everything with, once, from the far end of a corridor. */
  child() {
    const sr = 24000, r = new Rng(61), c = mono(sr, 3.2), x = c.ch[0]; mix(x, sing('kid', SAY.kid[2], r));
    eq(x, sr, 'lp', 2600, 0.6); eq(x, sr, 'hp', 240, 0.7); return edges(far(c, r, 1.6, 0.42, 1900), 0.001, 0.5);
  },
  /** 2060: something runs down the ropes the world hangs on; it arrives, and a rope as thick as an arm takes the weight: dry, low, its fibres grate and give by a hair. No two arrive alike: some fall into it hard, some lean. */
  wire(seed) {
    const sr = 32000, r = new Rng(640 + seed), c = stereo(sr, 1.5), x = c.ch[0], h = HARD[seed % HARD.length], f0 = 49 * 2 ** (r.range(-1.6, 1.6) / 12), at = 0.1, i0 = Math.floor(at * sr);
    air(c, r, { at: 0, dur: at + 0.03, amp: (u) => (0.25 + 0.4 * h) * u ** 1.5, f: (u) => 2400 * 0.16 ** u, q: 1.1, rough: 0.6 });
    for (let k = 1; k <= 26; k++) { const f = f0 * k * Math.sqrt(1 + 0.0011 * k * k) * (1 + 0.004 * r.gauss()), tau = lerp(0.5, 0.34, h) / k ** 0.62, a = (0.5 * Math.abs(Math.sin(k * (0.5 + 0.23 * h))) + 0.08) / k ** lerp(1.05, 0.62, h); let p = r.next() * TAU; for (let i = 0; i < Math.min(x.length - i0, tau * 6 * sr); i++) { const t = i / sr; p += (TAU * f * (1 + 0.016 * Math.exp(-t / 0.02))) / sr; x[i0 + i] += a * Math.sin(p) * Math.exp(-t / tau) * Math.min(1, t / lerp(0.009, 0.0015, h)); } }
    c.ch[1].set(x); snap(c, r, at, lerp(5, 1.6, h), lerp(420, 1900, h), 0.25 + 0.75 * h); hit(c, r, at, body(r, 12, 150, 1300, 0.008, 0.03, -0.4), 0.7 * h, lerp(1.6, 0.3, h));
    creak(c, r, { at: at + 0.02, dur: lerp(0.62, 0.3, h), slips: (u) => lerp(17, 30, h) * (1 + 1.2 * u), amp: (u) => 0.5 * (1 - u) ** 1.2, modes: body(new Rng(650 + seed), 12, 150, 1500, 0.004, 0.018, -0.3), order: 0.3, contact: 0.2 }); thud(c, r, at, r.range(50, 68), 0.9 + 0.6 * h, lerp(54, 32, h));
    for (const y of c.ch) eq(y, sr, 'lp', lerp(1700, 4000, h), 0.6); return edges(c, 0.004, 0.3);
  },
  /** All the ropes together while more and more is hung on them: they do not slide, they climb: stick, tear loose, stick again, sooner with every blow (the times are those of the blows). */
  climb() {
    const sr = 24000, r = new Rng(2060), T = 8.2, c = stereo(sr, T), blows = [0, 1.2, 2.3, 3.3, 4.2, 5, 5.7, 6.3, 6.8, 7.2], since = (t: number): number => { let d = 0; for (const b of blows) if (b <= t) d = t - b; return d; }, jerk = (t: number, tau: number): number => Math.exp(-since(t) / tau);
    for (const [q, pan] of [-0.6, 0.55].entries()) creak(c, r, { at: 0.02, dur: T - 0.3, pan, slips: (u) => [62, 84][q] * 2.7 ** u * (0.8 + 0.35 * jerk(u * T, 0.3) + 0.12 * Math.sin(TAU * (9 + 4 * q) * u + q)), amp: (u) => (0.2 + 0.8 * u) * (0.25 + 0.75 * jerk(u * T, 0.45)) * 0.3, modes: body(new Rng(425 + q), 12, [300, 384][q], 1260, 0.01, 0.025, 0.1), order: 0.6, contact: 0.07 });
    rub(c, r, { at: 0, dur: T - 0.2, speed: (u) => (0.3 + 0.7 * u) * (0.35 + 0.65 * jerk(u * T, 0.4)), amp: 0.42, f: 975, q: 0.7, grain: 0.95 });
    crinkle(c, r, { at: 0, dur: T - 0.2, rate: (u) => 30 + 160 * u * u, f: () => 1300, amp: (u) => 0.12 + 0.2 * u, heavy: 3, spread: 0.7, wide: 0.6, long: 1.6 });
    for (const y of c.ch) eq(y, sr, 'lp', 3200, 0.6); return edges(c, 0.02, 0.3);
  },
  /** 2060: a rope parts under its load. Its fibres go first, then all of it at once, dry; the loose end cracks through the air and slaps down somewhere. There is no note in it and nothing slides. seed % 3: beside us, across the street, beyond the hills. */
  part(seed) {
    const sr = 48000, r = new Rng(1500 + seed * 7), c = stereo(sr, 1.1), away = seed % 3, at = r.range(0.035, 0.07), tip = at + r.range(0.045, 0.1), down = tip + r.range(0.06, 0.13);
    crinkle(c, r, { at: 0, dur: at, rate: (u) => 300 + 1500 * u, f: () => r.log(700, 1500), amp: (u) => 0.1 + 0.35 * u, heavy: 2.2, spread: 0.6, long: 0.9 });
    snap(c, r, at, r.range(1.2, 2.4), r.log(1200, 2300), r.range(0.8, 1.2)); snap(c, r, at + 0.0012, r.range(5, 9), r.log(420, 800), r.range(0.6, 0.95)); hit(c, r, at, body(r, 9, 170, 900, 0.004, 0.012, -0.3), r.range(0.5, 0.9), 0.4); thud(c, r, at, r.range(95, 150), r.range(0.5, 0.9), r.range(14, 24));
    air(c, r, { at: at + 0.012, dur: tip - at, amp: (u) => 0.32 * bump(u ** 1.4), f: () => 950, q: 0.45, rough: 0.5 }); snap(c, r, tip, r.range(0.5, 0.9), r.log(2100, 3400), r.range(0.35, 0.7)); snap(c, r, tip + 0.0006, 3, 1100, 0.25);
    hit(c, r, down, body(r, 8, 140, 700, 0.005, 0.02, -0.4), r.range(0.15, 0.35), 1); thud(c, r, down, r.range(70, 110), r.range(0.25, 0.5), 26);
    for (const y of c.ch) eq(y, sr, 'lp', [7500, 2800, 1300][away], 0.6); return edges(far(c, r, [0.7, 1.2, 1.8][away], [0.14, 0.4, 0.68][away], [2600, 1800, 1000][away]), 0.0005, 0.25);
  },
  /** 2060: somewhere far down a switch as large as a door falls into its frame, and a whole continent has no current any more: the hum of its transformers does not sink, it is smothered, the bright part first. */
  breaker(seed) {
    const r = new Rng(1700 + seed), c = stereo(SR, 1.5), at = 0.004, iron = body(r, 30, 120, 1100, 0.005, 0.017, -0.35), n = c.ch[0].length;
    snap(c, r, at, 9, r.range(210, 330), 1.5); snap(c, r, at, 2, 900, 0.5); hit(c, r, at, iron, 1.6, 0.8); thud(c, r, at, r.range(52, 70), 1.1, r.range(20, 27)); hit(c, r, at + r.range(0.022, 0.036), iron, 0.7, 0.8); thud(c, r, at + 0.03, r.range(80, 104), 0.5, 22);
    for (const [k, a] of [[1, 0.5], [2, 1], [3, 0.35], [4, 0.6], [6, 0.4], [8, 0.18], [12, 0.1]]) { const g = 0.09 * a * r.range(0.6, 1.2), tau = 0.5 / k ** 0.6, p = r.next() * TAU; for (let i = 0; i < n; i++) { const t = i / SR, y = g * Math.sin((TAU * 50 * k * i) / SR + p) * Math.min(1, t / 0.02) * Math.exp(-t / tau); c.ch[0][i] += y; c.ch[1][i] += y; } }
    for (const y of c.ch) eq(y, SR, 'lp', 1100, 0.6); return edges(far(c, r, 1.6, 0.5, 700), 0.0005, 0.4);
  },
  /** The last thread of the world: nobody pulls at it any more, and it still trembles. */
  thread() {
    const r = new Rng(1801), c = stereo(SR, 3.4), n = c.ch[0].length, f0 = 82.4;
    for (let k = 1; k <= 14; k++) for (const d of [0, 1]) { const f = f0 * k * Math.sqrt(1 + 0.0004 * k * k) * (1 + d * 0.0021), tau = 1.5 / k ** 0.7, a = (Math.abs(Math.sin(k * 0.9)) + 0.1) / k ** 1.15 * (d ? 0.6 : 1), p = r.next() * TAU, s = d ? 0.25 : -0.25; for (let i = 0; i < n; i++) { const t = i / SR, y = a * Math.sin((TAU * f * i) / SR + p) * smooth(0, 0.05, t) * Math.exp(-t / tau); c.ch[0][i] += y * (1 - s); c.ch[1][i] += y * (1 + s); } }
    for (const y of c.ch) eq(y, SR, 'lp', 1500, 0.6); return edges(c, 0.004, 0.8);
  },
  /** 2035, nobody has work: the warmth goes out of a house. What hums in its walls is smothered, the bright part first, sinks a little, and the air goes with it. */
  drain() {
    const r = new Rng(1903), T = 4, c = stereo(SR, T), n = c.ch[0].length, low = [new Svf(), new Svf()];
    for (const [k, a] of [[1, 0.8], [2, 1], [3, 0.3], [4, 0.5], [6, 0.3], [8, 0.16]]) { let p = r.next() * TAU; const end = 3.3 - 0.95 * (1 - 1 / k); for (let i = 0; i < n; i++) { const t = i / SR; p += (TAU * 50 * k * (1 - 0.05 * smooth(1.6, 3.4, t))) / SR; const y = 0.3 * a * Math.sin(p) * smooth(0, 1.1, t) * (1 - smooth(end - 1.3, end, t)) * (1 + 0.12 * Math.sin(TAU * 0.7 * t + k)); c.ch[0][i] += y; c.ch[1][i] += y; } }
    for (let e = 0; e < 2; e++) for (let i = 0; i < n; i++) { const t = i / SR; if ((i & 63) === 0) low[e].set(95 + 420 * (1 - smooth(1, 3, t)), 0.6, SR); c.ch[e][i] += 0.9 * low[e].run(r.gauss()).lp * smooth(0, 1.2, t) * (1 - smooth(1.7, 3.6, t)); }
    return edges(c, 0.1, 0.4);
  },
  /** A blow against the chest, no more. */
  thump() { const c = mono(SR, 0.9), x = c.ch[0]; let p = 0; for (let i = 0; i < x.length; i++) { const t = i / SR; p += (TAU * (46 + 38 * Math.exp(-t / 0.035))) / SR; x[i] = (1 - Math.exp(-t / 0.004)) * Math.exp(-t / 0.15) * (Math.sin(p) + 0.22 * Math.tanh(2.5 * Math.sin(p))); } return edges(c, 0.001, 0.3); },
  /** 41 Hz and very little else: four seconds that lead back into themselves. */
  floor() { const c = mono(SR, 4), x = c.ch[0]; for (let i = 0; i < x.length; i++) { const p = (TAU * 41.25 * i) / SR; x[i] = Math.sin(p) + 0.2 * Math.sin(2 * p + 0.4) + 0.1 * Math.sin(3 * p + 1) + 0.05 * Math.sin(4 * p); } return c; },
  /** 2076: a globe of porcelain has been put on a wooden table. One knock, the room round it, over. */
  tok() {
    const r = new Rng(76), c = mono(48000, 0.42);
    hit(c, r, 0.001, [[1930, 0.028, 0.3], [2740, 0.02, 0.22], [4210, 0.012, 0.16], [6120, 0.007, 0.1]], 0.5, 0.22); hit(c, r, 0.001, [[182, 0.045, 0.9], [297, 0.032, 0.7], [468, 0.022, 0.45], [760, 0.014, 0.3]], 1, 0.8); thud(c, r, 0.001, 84, 0.8, 30);
    return edges(far(c, r, 0.24, 0.3, 3200), 0.0002, 0.16);
  },
  /** 2076: a switch of bakelite throws itself. A spring gives, a contact falls into its box; it comes back up; and the empty room, all of it hard, says it once more. There is no note in it, however fast it goes. */
  press(seed) {
    const sr = 48000, shape = new Rng(310), shell = body(shape, 44, 620, 8200, 0.0005, 0.0024, -0.2), box = body(shape, 16, 210, 900, 0.002, 0.006, -0.3), r = new Rng(311 + seed), c = mono(sr, 0.62), k = r.log(0.82, 1.2), up = 0.094 + r.range(-0.012, 0.014), of = (m: typeof shell, q: number): typeof shell => m.map(([f, d, a]) => [f * q, d * r.range(0.8, 1.25), a * r.range(0.5, 1.5)]);
    for (const [t, g] of [[0.001, 0.22], [r.range(0.0145, 0.019), 1], [r.range(0.021, 0.025), r.range(0.25, 0.55)], [up, 0.13], [up + r.range(0.009, 0.015), r.range(0.36, 0.6)], [up + 0.0185, 0.2]]) { snap(c, r, t, 0.9, 3300 * k, 0.55 * g); snap(c, r, t, 2.4, 1150 * k, 0.3 * g); hit(c, r, t, of(shell, k), 1.1 * g, 0.05); hit(c, r, t, of(box, k), 0.7 * g, 0.12); }
    // it gets tired of it: from the seventh time on no two are the same any more. One is only half pressed, one lands twice, one drags its spring along
    if (seed > 5) {
      const how = seed % 5, late = r.range(0.028, 0.044); eq(c.ch[0], sr, 'lp', [5200, 9000, 2900, 6500, 4200][how], 0.6);
      if (how === 0 || how === 3) { snap(c, r, late, 1.4, r.log(900, 2200), 0.4); hit(c, r, late, of(box, k * 0.86), 0.6, 0.2); }
      if (how === 1 || how === 4) creak(c, r, { at: 0.03, dur: r.range(0.05, 0.075), slips: () => r.range(260, 420), amp: (u) => 0.2 * bump(u), modes: [[1480 * k, 0.006, 0.7], [2310 * k, 0.005, 0.5], [3650 * k, 0.003, 0.3]], order: 0.4 });
      if (how === 2) thud(c, r, 0.017, 170, 0.7, 12);
    }
    // the faster it goes, the less the spring comes to rest: each time it rattles a little longer
    for (let j = 0, t = up + 0.026; j < 0.9 * seed; j++, t += r.range(0.007, 0.024)) { const g = 0.13 * r.range(0.2, 1) * 0.9 ** j; snap(c, r, t, 0.6, r.log(2400, 5200), 0.7 * g); hit(c, r, t, [[r.log(1700, 2600), 0.004, 0.6], [r.log(3100, 5200), 0.003, 0.5]], g, 0.05); }
    crinkle(c, r, { at: 0.002, dur: 0.014, rate: () => 2600, f: () => 4200, amp: () => 0.12, heavy: 1.6, spread: 0.5 });
    const h = tail(sr, 0.55, r, (f) => lerp(0.5, 0.26, smooth(500, 7000, f)), (f) => 1 / (1 + (f / 4600) ** 2) / (1 + (260 / f) ** 2), { rise: (t) => smooth(0.007, 0.016, t) }); let p = 0; for (const v of h.ch[0]) p += v * v; const [x] = c.ch;
    // plaster, tiles, glass, and nothing on them: the first walls answer one by one, hard, and two that face each other throw it to and fro
    const walls = [[5.3, 0.42, -0.5], [7.9, 0.36, 0.6], [11.6, 0.4, -0.2], [14.2, 0.27, 0.75], [19.4, 0.3, -0.8], [23.1, 0.2, 0.3], ...[1, 2, 3, 4, 5, 6].map((j) => [17.2 * j + 9.7, 0.3 * 0.68 ** j, j % 2 ? 0.7 : -0.7])];
    return edges({ sr, ch: [0, 1].map((e) => {
      const y = overlap(x, h.ch[e]); for (let i = 0; i < y.length; i++) y[i] = (x[i] ?? 0) + (1.15 * y[i]) / Math.sqrt(p);
      for (const [ms, g, side] of walls) { const d = Math.round(((ms + (e ? -0.28 : 0.28) * side) / 1000) * sr), k = g * (1 + (e ? 0.55 : -0.55) * side); let lp = 0; for (let i = 0; i < x.length && i + d < y.length; i++) { lp += (x[i] - lp) * 0.55; y[i + d] += k * lp; } }
      return y;
    }) }, 0.0002, 0.2);
  },
  /** The world shuts: one dull blow, felt more than heard, and the dark at the end of it. */
  shut() {
    const r = new Rng(8), c = mono(SR, 0.36), x = c.ch[0]; let p = 0; for (let i = 0; i < SR * 0.3; i++) { const t = i / SR; p += (TAU * (50 + 60 * Math.exp(-t / 0.02))) / SR; x[i] += (1 - Math.exp(-t / 0.002)) * (Math.sin(p) * Math.exp(-t / 0.075) + 0.35 * Math.tanh(3 * Math.sin(p)) * Math.exp(-t / 0.04)); }
    thud(c, r, 0, 120, 0.7, 22); return edges(far(c, r, 0.2, 0.2, 700), 0.0002, 0.12);
  },
  /** Card and paper torn out of a hand that did not want to let go. */
  torn(seed) {
    const r = new Rng(60 + seed), c = stereo(48000, 0.7);
    crinkle(c, r, { at: 0, dur: 0.24, rate: (u) => 900 + 2600 * u, f: (u) => 2300 * 0.3 ** u, amp: (u) => 0.8 * (0.35 + 0.65 * u) * (u < 0.96 ? 1 : 0.2), heavy: 1.9, spread: 0.55, long: 1.6, pan: (u) => 0.5 * u - 0.2 });
    rub(c, r, { at: 0, dur: 0.26, speed: (u) => 1 - 0.55 * u, amp: 1.7, f: 1700, q: 0.6, grain: 0.95, pan: 0.1 });
    snap(c, r, 0.248, 3, 900, 1.1, 0.3); hit(c, r, 0.25, body(r, 12, 190, 1200, 0.008, 0.03, -0.4), 1.2, 0.6, 0.3); thud(c, r, 0.25, 96, 1, 26); air(c, r, { at: 0.25, dur: 0.16, amp: (u) => 0.7 * (1 - u) ** 2, f: () => 900, q: 0.6 });
    for (const x of c.ch) eq(x, 48000, 'lp', 3800, 0.6); return edges(c, 0.0005, 0.2);
  },
};
