/** What sings: the plucked thread, bowed strings, rubbed glass, and the crowd's paper when it has been summarized. */
import { type Clip, clamp, db, edges, eq, fft, gain, lerp, loudness, midi, mix, mono, overlap, Rng, rms, smooth, stereo, Svf, TAU } from './dsp';
import { tuning } from './piano';
import { air, bump, crinkle, snap, thud } from './matter';
import { tail } from './rooms';
import { speech, SR as SR_VOICE } from './voice';

const SR = 24000;
const pitch = (m: number): number => midi(m + tuning(m, 0));
/** Small boxes of thin wood, from the knee to the shoulder: the air in them, the top, a crowd of modes above. */
const BOX = [1.55, 1.12, 0.86].map((size, k): Float32Array => {
  const r = new Rng([216, 97, 204][k]), h = new Float32Array(2600), add = (f: number, tau: number, a: number): void => { const w = (TAU * f) / size / SR; for (let j = 0; j < h.length; j++) h[j] += a * Math.sin(w * j) * Math.exp(-j / (tau * size * SR)); };
  add(152, 0.03, 0.05); add(296, 0.022, 0.055); add(530, 0.012, 0.03);
  for (let i = 0; i < 30; i++) { const f = r.log(390, 5200), tau = r.range(4, 9) / (Math.PI * f) + 0.0004; add(f, tau, ((r.next() < 0.5 ? -1 : 1) * r.range(0.3, 1)) / (1 + (f / 1900) ** 1.6) / Math.sqrt(tau * SR) * 0.55); }
  h[0] += 0.34; return h;
});
/**
 * One thread, plucked with the soft of a finger: the string is short and held down, so it is gone within a second, its glitter within a
 * tenth; the pitch settles by a few cents after the finger has let go. x: added to, from sample i0 on.
 */
export function pluck(x: Float32Array, i0: number, r: Rng, m: number, hard: number, g: number, long: number): void {
  const f0 = pitch(m) * 2 ** ((r.gauss() * 5) / 1200), n = x.length, beta = r.range(0.17, 0.27), soft = lerp(0.13, 0.05, hard) * r.range(0.85, 1.2), bend = 9 * hard, top = Math.min(6500, 24 * f0);
  for (let k = 1; k * f0 < top; k++) {
    const f = f0 * k * Math.sqrt(1 + 6e-5 * k * k), a = ((g * Math.sin(k * Math.PI * beta)) / k ** 0.9) * Math.exp(-((k * soft) ** 2)), loss = (4.4 * (f0 / 330) ** 0.45 + 13 * (f / 1500) ** 1.25) / long; if (Math.abs(a) < g * 1e-4) continue;
    for (const [part, q, d] of [[0.75, 1.5, 0], [0.25, 0.55, r.range(0.2, 0.7)]]) {
      const len = Math.min(n - i0, Math.ceil((6.5 / (loss * q)) * SR)), e = Math.exp((-loss * q) / SR); let re = a * part, im = 0;
      for (let i = 0; i < len; i += 64) { const w = (TAU * (f + d) * 2 ** ((bend * Math.exp(-i / SR / 0.035)) / 1200)) / SR, cr = Math.cos(w) * e, ci = Math.sin(w) * e; for (let j = i, end = Math.min(len, i + 64); j < end; j++) { x[i0 + j] += im; const y = re * cr - im * ci; im = re * ci + im * cr; re = y; } }
    }
  }
  // skin leaves the string, the nail of the next finger touches the wood
  const tip = new Svf().set(r.range(1300, 2300), 0.6, SR), knock = new Svf().set(r.range(170, 260), 2, SR); for (let i = 0; i < SR * 0.05 && i0 + i < n; i++) { const z = r.gauss(); x[i0 + i] += g * (tip.run(z).bp * 0.2 * (0.4 + hard) * Math.exp(-i / (SR * 0.003)) + knock.run(z * Math.exp(-i / (SR * 0.005))).bp * 0.4); }
}
/** The same note under five fingers: violas and cellos in a half circle, almost together, short. As loud as hard says (LUFS), like the piano. */
export function pizz(m: number, hard: number, seed: number): Clip {
  const secs = 1.7, c = stereo(SR, secs), seats = 5;
  for (let b = 0; b < 3; b++) for (const e of [0, 1]) {
    const desk = new Float32Array(c.ch[0].length);
    for (let i = 0; i < seats; i++) if (i % 3 === b) { const pan = [-0.1, 0.55, -0.6, 0.85, 0.2][i], own = new Rng(seed * 31 + i); pluck(desk, Math.floor((0.004 + (i ? own.range(0.001, 0.011) : 0)) * SR), own, i === 3 ? m - 12 : m, clamp(hard * own.range(0.95, 1.25) + 0.08, 0, 1), (i ? own.range(0.4, 0.7) : 1) * Math.sqrt(1 + (e ? pan : -pan)), 0.62); }
    const y = overlap(desk, BOX[b]); for (let i = 0; i < y.length; i++) c.ch[e][i] += y[i];
  }
  return edges(gain(c, 10 ** ((lerp(-38, -14, hard) - loudness(c)) / 20)), 0.0002, 0.5);
}
/**
 * Tight threads that give, one buffer: when = seconds. A hard crack of a few milliseconds, a string that loses its tension while it still
 * swings, and the loose end that whips through the air. One alone is an event; three hundred are an avalanche.
 */
export function snaps(when: number[], seed: number): Clip {
  const r = new Rng(seed * 17 + 3), sr = 48000, alone = when.length === 1, c = stereo(sr, when[when.length - 1] + (alone ? 0.9 : 0.6)), n = c.ch[0].length;
  const many = when.length > 20, takes = Array.from({ length: alone ? 1 : many ? 24 : 10 }, (_, q) => {
    const k = mono(sr, alone ? 0.6 : 0.35), x = k.ch[0], f0 = alone ? [880, 760, 1010][seed % 3] : r.log(480, 1250), size = alone ? r.range(1, 1.4) : r.range(0.7, 1.1);
    { const hard = many && q % 5 ? 0.12 : 1; snap(k, r, 0, r.range(1.3, 1.9), r.log(1700, 3000), (alone ? 0.9 : r.range(0.5, 1)) * hard); snap(k, r, 0.001, r.range(2.4, 3.4), r.log(620, 950), 0.26 * hard); }
    // the tension goes out of it: the pitch falls through more than an octave before one has heard a note
    for (let q = 1; q <= 11 && f0 * q < 9000; q++) { const f = f0 * q * Math.sqrt(1 + 0.0016 * q * q), tau = ((many ? 0.07 : 0.034) * size) / q ** 0.45, a = 0.36 / q ** 1.05; let p = r.next() * TAU; for (let i = 0; i < x.length; i++) { const t = i / sr; p += (TAU * f * (0.36 + 0.64 * Math.exp(-t / 0.017))) / sr; x[i] += a * Math.sin(p) * Math.exp(-t / tau) * Math.min(1, t / 0.0006); } }
    // the end that is free now cuts through the air, once
    { const hi = r.log(2600, 4200), g = alone ? 0.42 : many ? r.range(0.2, 0.5) : r.range(0.12, 0.3); air(k, r, { at: alone ? 0.035 : r.range(0.015, 0.035), dur: alone ? 0.11 : r.range(0.05, 0.08), amp: (u) => g * bump(u ** 0.6), f: (u) => 500 + hi * bump(u ** 0.8), q: 1.4, rough: 0.15 }); }
    return x;
  });
  when.forEach((t, i) => { const x = takes[i % takes.length], g = alone ? 1 : when.length > 20 ? 0.09 + 0.91 * r.next() ** 3.2 : r.range(0.45, 1), pan = alone ? 0 : clamp(r.gauss() * 0.6, -0.95, 0.95), gl = g * Math.sqrt(1 - pan), gr = g * Math.sqrt(1 + pan), i0 = Math.floor(t * sr); for (let j = 0; j < x.length && i0 + j < n; j++) { c.ch[0][i0 + j] += gl * x[j]; c.ch[1][i0 + j] += gr * x[j]; } });
  return edges(c, 0.0001, 0.3);
}

/** How hard each of the ten blows of 2060 falls, 0..1. */
export const HARD = [0.45, 0.8, 0.3, 1, 0.6, 0.25, 0.9, 0.5, 0.75, 1];
/** So long an avalanche lasts (s). */
export const FALLS = 1.4;
/**
 * A whole town of ropes. The first ones give beside us, one by one, tight and dry; then the street, then the hills: three distances, each duller,
 * wider and more crowded than the one before, and the far ones come back from the houses. Under it the weight that nobody holds any more: many
 * dull falls, in the low hundreds. Nothing in it sings or slides: it only gets more. It stops where it is loudest.
 */
export function avalanche(): Clip {
  const r = new Rng(48), sr = 48000, c = stereo(sr, FALLS + 0.06), n = c.ch[0].length;
  // how many, from when on, how loud, how far to the side, what arrives (Hz), how much of it the houses send back
  for (const [N, from, loud, wide, arrives, back] of [[34, 0, 1, 0.45, 12000, 0.1], [90, 0.22, 0.62, 0.85, 4800, 0.4], [230, 0.42, 0.4, 1.2, 2100, 0.8]] as const) {
    const k = stereo(sr, FALLS + 0.06), last = FALLS - 0.03 - from;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1), t = from + last * u ** 0.6 + r.range(0, 0.012), f0 = r.log(150, 560), g = loud * (from ? lerp(0.35, 1, u) : i < 6 ? 1 : lerp(0.8, 0.95, u)) * r.range(0.3, 1), pan = !from && i < 2 ? 0 : clamp(r.gauss() * wide, -0.96, 0.96), gl = Math.sqrt(1 - pan), gr = Math.sqrt(1 + pan), i0 = Math.floor(t * sr), tau0 = r.range(0.01, 0.024);
      snap(k, r, t, r.range(1, 2.6), r.log(900, 2900), 1.1 * g, pan); snap(k, r, t, 5, r.log(320, 760), 0.5 * g, pan); if (i % 3 === 0) thud(k, r, t + 0.004, r.range(88, 165), 0.75 * g, r.range(18, 34), pan * 0.6);
      for (let q = 1; q <= 4; q++) { const tau = tau0 / q ** 0.4, a = (0.34 * g) / q; let p = r.next() * TAU; for (let j = 0; j < 6 * tau * sr && i0 + j < n; j++) { const s = j / sr; p += (TAU * f0 * q * (1 + 0.03 * q * q) * (0.45 + 0.55 * Math.exp(-s / 0.008))) / sr; const y = a * Math.sin(p) * Math.exp(-s / tau); k.ch[0][i0 + j] += y * gl; k.ch[1][i0 + j] += y * gr; } }
    }
    const h = tail(sr, 0.9, r, (f) => lerp(1.3, 0.5, smooth(300, 4000, f)), (f) => 1 / (1 + (f / 1500) ** 2) / (1 + (110 / f) ** 2), { rise: (t) => smooth(0.012, 0.07, t) }); let p = 0; for (const v of h.ch[0]) p += v * v;
    for (let e = 0; e < 2; e++) { const x = k.ch[e]; if (arrives < 10000) eq(x, sr, 'lp', arrives, 0.6); const y = overlap(x, h.ch[e]), g = back / Math.sqrt(p); for (let i = 0; i < n; i++) c.ch[e][i] += x[i] + g * y[i]; }
  }
  crinkle(c, r, { at: 0.25, dur: FALLS - 0.25, rate: (u) => 200 + 4200 * u * u, f: (u) => 1500 - 500 * u, amp: (u) => 0.4 * u, heavy: 2, spread: 0.8, wide: 0.7, long: 1.4 });
  air(c, r, { at: 0.2, dur: FALLS - 0.2, amp: (u) => 0.7 * u ** 1.5, f: (u) => 420 - 200 * u, q: 0.5, rough: 0.6 });
  return edges(c, 0.0002, 0.012);
}

/** What the bodies of many violins let through when the bows lie lightly and near the fingerboard: warm, no nose, no brass; silk on top. */
const BODY = (f: number): number => { const h = (at: number, wide: number, dB: number): number => dB * Math.exp(-0.5 * (Math.log2(f / at) / wide) ** 2); return db(h(290, 0.45, 2.5) + h(1350, 0.6, -6) + h(3100, 0.45, 3)) / (1 + (f / 5600) ** 3) / (1 + (70 / f) ** 4); };
/**
 * Many players on one note. Each partial is as wide as they are apart (cents): its fine structure is chance, as it is with forty bows, and
 * that is why it breathes and never beats. Written as a spectrum, turned into five seconds of sound by a single transform; the end leads back into the beginning.
 *   strings: as described; glass: a few partials, almost no width; low: basses under everything. apart: 1 = forty bows, near 0 = one.
 */
export function section(m: number, kind: 'strings' | 'glass' | 'low', bright: number, seed: number, apart = 1): Clip {
  const r = new Rng(seed), n = 131072, f0 = pitch(m), re = new Float64Array(n), im = new Float64Array(n), per = n / SR, top = lerp(700, 3400, bright);
  const parts: Array<[f: number, a: number, wide: number]> = [];
  if (kind === 'glass') for (const [k, a] of [[1, 1], [2.003, 0.11], [3.01, 0.05], [4.03, 0.016]]) parts.push([f0 * k, a, 0.35 + f0 * k * 0.0004]);
  else for (let k = 1; k * f0 < 9500 && k < 150; k++) { const f = f0 * k, a = ((Math.abs(Math.sin(k * Math.PI * 0.13)) + 0.35) / k ** (kind === 'low' ? 1.5 : 1.3) / (1 + (f / (kind === 'low' ? 420 : top)) ** 2.2)) * (kind === 'low' ? 1 : BODY(f)); if (a > 1e-5) parts.push([f, a, 0.25 + f * apart * (kind === 'low' ? 0.0022 : 0.0045 * (1 + f / 2000))]); }
  for (const [f, a, wide] of parts) {
    const at = f * per, s = wide * per, lo = Math.max(1, Math.ceil(at - 3 * s)), hi = Math.min(n / 2 - 1, Math.floor(at + 3 * s)), norm = a / Math.sqrt(s);
    for (let k = lo; k <= hi; k++) {
      const g = norm * Math.exp(-(((k - at) / s) ** 2)), br = r.gauss() * g, bi = r.gauss() * g, dr = r.gauss() * g, di = r.gauss() * g, w = kind === 'low' ? 0.25 : 0.8, Lr = br + w * dr, Li = bi + w * di, Rr = br - w * dr, Ri = bi - w * di;
      re[k] += Lr - Ri; im[k] += Li + Rr; re[n - k] += Lr + Ri; im[n - k] += Rr - Li;
    }
    // basses agree on where the middle is
    if (kind === 'low') { const k = Math.round(at), p = r.next() * TAU, g = 1.9 * a, c = g * Math.cos(p), s = g * Math.sin(p); re[k] += c - s; im[k] += s + c; re[n - k] += c + s; im[n - k] += c - s; }
  }
  // rosin: a breath of the bows, only where the strings answer
  if (kind === 'strings') for (let k = 2; k < n * 0.4; k++) { const f = k / per, g = 0.0032 * (0.25 + bright) * BODY(f) * smooth(700, 3000, f); if (g < 1e-6) continue; const a = r.gauss() * g, b = r.gauss() * g, c = r.gauss() * g, d = r.gauss() * g; re[k] += a - d; im[k] += b + c; re[n - k] += a + d; im[n - k] += c - b; }
  fft(re, im, true);
  const c: Clip = { sr: SR, ch: [Float32Array.from(re), Float32Array.from(im)] };
  return rms(c, 0.1);
}

/**
 * 'I summarize.' One strand of the roar comes back. It leaves as the hiss of a sheet and arrives as a tone; all of them are whole
 * multiples of one low A (4 : 5 : 6 : 7 is the purest A7 there is), so that hundreds of papers end up as one single voice.
 */
export const STRANDS = [7, 12, 5, 14, 6, 10, 20, 3, 28, 8, 7, 24, 5, 16, 12, 6, 10, 4, 32, 14, 3, 8, 4, 2];
export function strand(k: number, seed: number): Clip {
  const r = new Rng(seed + 77), f0 = 55 * STRANDS[k], secs = 9, n = secs * SR, c = mono(SR, secs), x = c.ch[0], slide = r.range(0.24, 0.36), lift = r.range(0.8, 1.25); let ar = 0, ai = 0, br = 0, bi = 0;
  // a sheet leaves a hand: two or three beats of it, closer together each time; the tone comes up where they become too quick to count
  for (let t = 0.01, w = 0.13; t < slide + 0.06; t += w, w *= 0.72) { const g = 0.7 * (1 - t / (slide + 0.2)); air(c, r, { at: t, dur: 0.055, amp: (u) => 1.1 * g * bump(u ** 0.7), f: (u) => (260 + 260 * u) * lift, q: 0.9, rough: 0.3 }); crinkle(c, r, { at: t + 0.006, dur: 0.04, rate: () => 800, f: () => 1500 * lift, amp: (u) => 0.5 * g * (1 - u), heavy: 2.6, spread: 0.6 }); }
  const cr = Math.cos((TAU * f0) / SR), ci = Math.sin((TAU * f0) / SR); let cs = 1, sn = 0, re = 0, im = 0, h2 = 0;
  for (let i = 0; i < n; i += 16) {
    const t = (i + 16) / SR, bw = lerp(90, 1.6, smooth(0.1, 1.9, t) ** 0.35) * (f0 / 500) ** 0.4, a = 1 - Math.exp((-TAU * bw * 16) / SR), norm = Math.sqrt((2 - a) / a), still = 0.88 * smooth(0.6, 2.8, t), up = smooth(slide * 0.6, slide + 0.9, t);
    ar += (r.gauss() - ar) * a; ai += (r.gauss() - ai) * a; br += (ar - br) * a; bi += (ai - bi) * a;
    const dr = ((br * norm * (1 - still) + still) * up - re) / 16, di = (bi * norm * (1 - still) * up - im) / 16, dh = (still * 0.09 * up - h2) / 16;
    for (let j = i; j < i + 16 && j < n; j++) { re += dr; im += di; h2 += dh; x[j] += re * cs - im * sn + h2 * (2 * cs * cs - 1); const y = cs * cr - sn * ci; sn = cs * ci + sn * cr; cs = y; }
  }
  return edges(rms(c, 0.1), 0.004, 0.6);
}

/** What they call all together, and when its syllables fall (s); what everybody else shouts across it, and how high. Nobody will understand a word: there are too many of them. */
const SLOGANS: Array<[string, number[]]> = [['Hands off.', [0, 0.4]], ['Not for you.', [0, 0.31, 0.69]], ['No. No.', [0, 0.56]], ['Give it back.', [0, 0.26, 0.52]]];
const CALLS: Array<[string, number]> = [['Stop it.', 65], ['Give it back to us.', 55], ['Turn it off.', 69], ['We want our days.', 60], ['Leave us alone.', 52], ['Who asked you?', 63], ['Enough.', 57], ['Listen to us.', 67], ['Not my kid.', 50], ['Switch it off now.', 61]];
/** Where the mouth of a crowd stands from one syllable to the next (Hz). */
const MOUTHS = [[740, 1220, 2600], [560, 1720, 2550], [480, 920, 2450], [390, 1950, 2700], [640, 1080, 2500]];
/**
 * A square full of people. Now and then some of them find the same word, never quite together: every throat is as late as it is far away; and all
 * the while everybody shouts across it, each something else, each at a pace of their own; most of them one only hears as breath with teeth and
 * lips in it. The houses all round. Loop, echoes inside, so that everything stops with it. near = 0: the square;
 * 1: those who stand beside us, and call first.
 */
export function roar(near: number): Clip {
  const r = new Rng(9 + near * 40), sr = 24000, n = 262144, T = n / sr, c = stereo(sr, T), k0 = SR_VOICE / sr, wave = (i: number, k: number, p: number): number => Math.sin((TAU * k * i) / n + p);
  /** One throat somewhere in the square: how fast, from when on, how loud, where, how far (Hz that arrive). */
  const add = (to: Clip, x: Float32Array, rate: number, at: number, g: number, pan: number, arrives: number): void => { const gl = g * Math.sqrt(1 - pan), gr = g * Math.sqrt(1 + pan), a = 1 - Math.exp((-TAU * arrives) / sr), i0 = Math.floor(at * sr) + 2 * n; let lp = 0; for (let i = 0; i < x.length / rate - 1; i++) { const p = i * rate, j = Math.floor(p), y = x[j] + ((x[j + 1] ?? 0) - x[j]) * (p - j), m = (i0 + i) % n; lp += (y - lp) * a; to.ch[0][m] += lp * gl; to.ch[1][m] += lp * gr; } };
  const say = (text: string, key: number, at?: number[]): Float32Array => speech({ text, lang: 'en', mouth: true, key, size: lerp(0.9, 1.2, clamp((key - 50) / 20, 0, 1)) * r.range(0.96, 1.04), at }).ch[0], side = (wide: number): number => clamp(r.gauss() * wide, -0.95, 0.95);
  const together = stereo(sr, T), across = stereo(sr, T), breath = stereo(sr, T);
  // when some of them agree for a moment: who, what, how many
  for (const [which, t, loud] of near ? [[0, 0.35, 1], [2, 3.1, 0.7], [1, 5.15, 0.9], [3, 8.3, 1]] : [[0, 1.55, 0.9], [2, 4.05, 0.6], [1, 6.3, 1.1], [3, 9.5, 1]]) {
    const [text, at] = SLOGANS[which]; for (let q = 0; q < (near ? 3 : 5); q++) { const x = say(text, r.range(51, 70), at.map((b, i) => (i ? b * r.range(0.9, 1.12) + 0.035 * r.gauss() : 0))); for (let who = 0; who < (near ? 4 : 5); who++) { const far = near ? 0.2 * r.next() : r.next(); add(together, x, k0 * (1 + 0.05 * r.gauss()), t + 0.22 * far + 0.07 * r.gauss(), loud * 10 ** (-(9 * far + r.range(0, 7)) / 20), side(0.45 + 0.3 * far), 4600 * 0.3 ** far); } }
  }
  CALLS.forEach(([text, key]) => { const x = say(text, key); for (let who = 0; who < (near ? 8 : 34); who++) { const far = near ? 0.25 * r.next() : r.next(); add(across, x, k0 * r.range(0.8, 1.24), r.next() * T, 10 ** (-(11 * far + r.range(0, 8)) / 20), side(0.65), 5200 * 0.35 ** far); } });
  // everybody one cannot make out any more: breath, shaped by a mouth, three to six syllables a second, and between them teeth and lips
  for (let who = 0; who < (near ? 5 : 12); who++) {
    const far = r.next(), g = 10 ** (-(9 * far) / 20), pan = side(0.7), gl = g * Math.sqrt(1 - pan), gr = g * Math.sqrt(1 + pan), pace = r.range(2.7, 5.4), size = r.range(0.9, 1.22), v = [0, 1, 2].map(() => new Svf()), hiss = new Svf(), to = [600, 1300, 2500], f = [...to], a = 1 - Math.exp((-TAU * 5200 * 0.35 ** far) / sr); let next = 0, amp = 0, want = 0, teeth = 0, hold = 0, lp = 0, rest = 0;
    for (let i = -4000; i < n; i++) {
      if (i >= next) { const m = MOUTHS[r.int(5)]; for (let q = 0; q < 3; q++) to[q] = m[q] * size * r.range(0.92, 1.08); rest = r.next() < 0.13 ? 1 : 0; want = rest ? 0 : 0.35 + 0.65 * r.next() ** 1.4; next = i + (sr / pace) * r.range(0.55, 1.6) * (rest ? 2.2 : 1); hold = next - sr * r.range(0.045, 0.11); if (r.next() < 0.55) { teeth = r.range(0.25, 1); hiss.set(r.log(1900, 5600), 0.9, sr); } }
      if ((i & 31) === 0) for (let q = 0; q < 3; q++) { f[q] += (to[q] - f[q]) * 0.05; v[q].set(f[q], [1.6, 2, 2][q], sr); }
      amp += ((i < hold ? want : 0.05) - amp) * (i < hold ? 0.0011 : 0.0016); teeth *= 0.9984; const z = r.gauss(), y = amp * (v[0].run(z).bp + 0.62 * v[1].run(z).bp + 0.36 * v[2].run(z).bp) + 0.34 * teeth * (rest ? 0 : 1) * hiss.run(z).bp; lp += (y - lp) * a; const m = (i + n) % n; breath.ch[0][m] += lp * gl; breath.ch[1][m] += lp * gr;
    }
  }
  // it swells and thins out, as if somebody walked through it
  for (const x of [...across.ch, ...breath.ch]) for (let i = 0; i < n; i++) x[i] *= 1 + 0.26 * wave(i, 2, 1) + 0.2 * wave(i, 5, 2.6);
  rms(together, 0.055); rms(across, 0.1); rms(breath, 0.014); for (const x of [together, across, breath]) for (let e = 0; e < 2; e++) mix(c.ch[e], x.ch[e]);
  // the houses round the square answer
  const wet = tail(sr, near ? 0.9 : 1.6, new Rng(12 + near), (f) => lerp(1.8, 0.5, smooth(300, 6000, f)), (f) => 1 / (1 + (f / 2800) ** 2) / (1 + (120 / f) ** 2), { rise: (t) => smooth(0.01, 0.07, t) }); let e2 = 0; for (const v of wet.ch[0]) e2 += v * v;
  for (const [i, x] of c.ch.entries()) { const twice = new Float32Array(2 * n); twice.set(x); twice.set(x, n); const y = overlap(twice, wet.ch[i]), k = (near ? 0.5 : 0.8) / Math.sqrt(e2); for (let q = 0; q < n; q++) x[q] += k * y[n + q]; }
  for (const x of c.ch) { eq(x, sr, 'peak', 480, 0.7, 3, true); eq(x, sr, 'peak', 1700, 0.8, -3, true); eq(x, sr, 'lp', near ? 5000 : 4600, 0.5, 0, true); } // far away, scattered, no vowel one could follow
  return rms(c, 0.1);
}
