/**
 * A felt piano from the inside. A hammer with a strip of felt in front of it meets a stiff string (simulated while they touch);
 * afterwards the string swings on in partials that the bridge slowly drinks, and the two or three strings of one key, never quite
 * in tune, pull at each other over that bridge: that is the fast first decay, the long second one and the slow beating of a real note.
 * strike() gives the force on the bridge (mono); wood() is the instrument around it, shared by all keys (a convolver).
 * hand: 1 = an old upright and a person, 0 = nobody: strings in perfect agreement, no noise, no end.
 */
import { type Clip, clamp, edges, eqAll, lerp, level, midi, Rng, smooth, stereo, Svf, TAU } from './dsp';

export interface Stroke {
  /** Key (60 = middle C) and how hard, 0..1. */
  m: number; v: number;
  hand: number;
  /** Seconds until the damper comes down. */
  hold: number;
  seed: number;
  /** 0..1: strings that had fifty years to come to rest; the note stays longer. */
  long?: number;
  /** 0..1: a strip of felt lies on the strings: a dry, dull touch, hardly a tone. */
  mute?: number;
}
export const SR = 24000;


/** Just intonation above a D that is not played: at hand = 0 the chords stop beating altogether. */
const PURE = [0, 0.117, 0.039, 0.176, -0.137, -0.02, -0.098, 0.02, 0.137, -0.156, 0.176, -0.117]; // semitones from equal temperament, from D upwards
/** How far this key is out: every key of an old upright has its own opinion. */
export function tuning(m: number, hand: number): number {
  const r = new Rng(m * 7919 + 13);
  r.next();
  return clamp(r.gauss(), -1.8, 1.8) * 0.024 * hand + PURE[(((m - 62) % 12) + 12) % 12] * (1 - hand);
}

interface C { r: number; i: number }
/** Three strings on one bridge: ends of the swinging s(t) = sum c e^(z t). Roots of prod(z - i d) + g sum(prod of the others). */
function unison(d: number[], w: number[], g: C): Array<{ c: C; z: C }> {
  const n = d.length, z: C[] = d.map((_, k) => ({ r: -0.4 * g.r * (k + 0.3), i: d[k] + 0.13 * (k + 1) * g.r }));
  const div = (a: C, b: C): C => { const q = b.r * b.r + b.i * b.i; return { r: (a.r * b.r + a.i * b.i) / q, i: (a.i * b.r - a.r * b.i) / q }; }, by = (a: C, b: C): C => ({ r: a.r * b.r - a.i * b.i, i: a.r * b.i + a.i * b.r });
  const poly = (x: C): C => { let all: C = { r: 1, i: 0 }; const s: C = { r: 0, i: 0 }; for (let k = 0; k < n; k++) { all = by(all, { r: x.r, i: x.i - d[k] }); let o: C = { r: 1, i: 0 }; for (let j = 0; j < n; j++) if (j !== k) o = by(o, { r: x.r, i: x.i - d[j] }); s.r += o.r; s.i += o.i; } const t = by(g, s); return { r: all.r + t.r, i: all.i + t.i }; };
  for (let it = 0; it < 40; it++) for (let k = 0; k < n; k++) { let q: C = { r: 1, i: 0 }; for (let j = 0; j < n; j++) if (j !== k) q = by(q, { r: z[k].r - z[j].r, i: z[k].i - z[j].i }); const e = div(poly(z[k]), q); z[k] = { r: z[k].r - e.r, i: z[k].i - e.i }; }
  return z.map((x) => {
    const a: C = { r: 0, i: 0 }, b: C = { r: 0, i: 0 };
    for (let k = 0; k < n; k++) { const u = div({ r: 1, i: 0 }, { r: x.r, i: x.i - d[k] }), uu = by(u, u); a.r += w[k] * u.r; a.i += w[k] * u.i; b.r -= uu.r; b.i -= uu.i; }
    return { c: div(a, by(g, b)), z: x };
  });
}

/** The hammer's blow that reaches the wood beside the strings, the dust of its felt, the case that answers it, the air that stands round every note (all against the peak of the strings); how far the strings swing sideways. */
const KNOCK = 0.36, BREATH = 0.1, CASE = 0.15, ROOM = 0.011, SIDEWAYS = 0.17;
const STATE = [0, 0];
/** Adds one dying partial to y[from..to); where it has got to is left in STATE. */
function swing(y: Float64Array, from: number, to: number, r: number, i: number, w: number, damp: number, sr: number): void {
  const e = Math.exp(-damp / sr), a = w / sr, cr = Math.cos(a) * e, ci = Math.sin(a) * e;
  for (let j = from; j < to; j++) { y[j] += r; const n = r * cr - i * ci; i = r * ci + i * cr; r = n; }
  STATE[0] = r; STATE[1] = i;
}

/** The colour of the instrument, dB: felt takes the glitter, a harder touch gives some of it back, a small upright has little below 130. */
const colour = (f: number, v: number): number => -20 * Math.log10(1 + (f / (430 * 2.6 ** ((v - 0.2) / 0.7))) ** 2) - 10 * Math.log10(1 + (125 / f) ** 3);
export function strike(o: Stroke, sr = SR): Clip {
  const { m, hand } = o, mute = o.mute ?? 0, rng = new Rng(o.seed), own = new Rng(m * 104729 + 5), f0 = midi(m + tuning(m, hand));
  // the string of an upright: length, tension, stiffness, how many
  const L = (1.16 ** -6 + (0.62 * 2 ** ((-(m - 60) * 0.9) / 12)) ** -6) ** (-1 / 6), T = 690, mu = T / (2 * L * f0) ** 2, many = m < 34 ? 1 : m < 47 ? 2 : 3;
  const B = (Math.exp(0.0926 * m - 13.64) + Math.exp(-0.0847 * m - 5.82)) * 1.9 * hand, x0 = clamp(0.121 - (m - 72) * 0.0018, 0.07, 0.121);
  // the hammer, and the felt between
  const M = (11.4 - (m - 21) * 0.066) * 1e-3, K = 4e10 * 2 ** (((m - 60) * 1.1) / 12), p = 2.75, lossy = 0.6, vel = 0.34 * (3.1 / 0.34) ** o.v;
  const fs = sr * 4, dt = 1 / fs, top = Math.min(0.43 * sr, 9800);
  const f: number[] = [];
  // the law of the stiff string, and the wood that pulls every partial a cent or two off it
  for (let n = 1; n < 90; n++) { const x = n * f0 * Math.sqrt(1 + B * n * n) * 2 ** ((own.gauss() * 1.4 * hand * (n > 1 ? 1 : 0.3)) / 1200); if (x > top) break; f.push(x); }
  const N = f.length, q = new Float64Array(N), v = new Float64Array(N), cs = new Float64Array(N), sn = new Float64Array(N), at = new Float64Array(N), push = new Float64Array(N), out = new Float64Array(N);
  const air = f.map((x) => (0.2 + 5.2e-9 * (TAU * x) ** 2 * (m < 47 ? 1.8 : 1)) * lerp(0.35, 1, hand) + mute * (24 + x / 40));
  for (let k = 0; k < N; k++) {
    const n = k + 1, w = TAU * f[k], wide = (n * Math.PI * 0.013) / (2 * L), e = Math.exp(-air[k] * dt);
    cs[k] = Math.cos(w * dt) * e; sn[k] = Math.sin(w * dt) * e;
    at[k] = Math.sin(n * Math.PI * x0) * (Math.sin(wide) / wide);
    push[k] = (2 * at[k] * dt) / (many * mu * L * w); // v is kept as velocity / w, so that both states turn alike
    out[k] = ((n & 1 ? 1 : -1) * T * n * Math.PI) / L;
  }
  const secs = clamp(Math.min(lerp(9, 3.6, clamp((m - 38) / 50, 0, 1)) * lerp(1.6, 1, hand) * (1 + 0.6 * smooth(1.25, 1.45, o.long ?? 0)), o.hold + 1.2), 0.3, 14), len = Math.ceil(secs * sr), y = new Float64Array(len), blow = new Float64Array(Math.ceil(0.2 * sr));
  // contact
  let yh = 0, vh = vel, was = 0, i = 0, free = 0, rough = 0;
  const most = Math.floor(0.03 * fs), seen = new Float32Array(N * ((most >> 2) + 1));
  for (; i < most; i++) {
    let ys = 0; for (let k = 0; k < N; k++) ys += at[k] * q[k];
    const xi = yh - ys; let F = 0;
    if (xi > 0) { rough += (rng.gauss() - rough) * 0.3; F = Math.max(0, K * xi ** p * (1 + lossy * (xi - was) * fs) * (1 + 0.04 * hand * rough)); free = 0; } else if (++free > fs * 0.002 && vh < 0) break;
    blow[i >> 2] += F / 4; was = Math.max(0, xi); vh -= (F / M) * dt; yh += vh * dt;
    for (let k = 0; k < N; k++) { const u = v[k] + F * push[k], a = q[k]; q[k] = cs[k] * a + sn[k] * u; v[k] = cs[k] * u - sn[k] * a; }
    if ((i & 3) === 0) for (let k = 0, j = (i >> 2) * N; k < N; k++) seen[j + k] = q[k];
  }
  // what a technician does with needles and file: every key is brought closer to one colour, as it sounds in front of this wood. Left alone, some would be flutes.
  { const near = f.map((x, k) => 10 * Math.log10((q[k] * q[k] + v[k] * v[k]) * out[k] * out[k] * answer(x) + 1e-30)), want = f.map((x, k) => colour(x, o.v) - 1.2 * k), n = Math.min(4, N), c = near.slice(0, n).reduce((a, x, k) => a + x - want[k], 0) / n; for (let k = 0; k < N; k++) out[k] *= 10 ** (clamp(0.7 * (want[k] + c - near[k]), -9, 14) / 20) / (1 + mute * (f[k] / 1700) ** 2); }
  for (let j = 0; j <= (i - 1) >> 2; j++) { let s = 0; for (let k = 0; k < N; k++) s += out[k] * seen[j * N + k]; y[j] = s; }
  // free: every partial of every string for itself
  const i0 = (i + 3) >> 2, late = i0 * 4 - i, loud = 1e-4 * Math.max(...Array.from(q, (_, k) => Math.hypot(q[k], v[k]) * Math.abs(out[k]))), off = Math.floor(o.hold * sr);
  // two strings of a key still agree, the third has wandered off, and the hammer, worn down on one side, hits that one least: the sound breathes but never goes out
  const away = own.range(3, 5.4) * (own.next() < 0.5 ? -1 : 1) * hand, cents = many === 1 ? [0] : many === 2 ? [0, away * 0.8] : [0, own.range(-0.5, 0.5) * hand + 0.02, away];
  const share = (many === 1 ? [1] : many === 2 ? [0.66, 0.34] : [0.4, 0.36, 0.24]).map((s, _, a) => lerp(1 / a.length, s, hand) * (1 + 0.1 * hand * own.range(-1, 1))), all = share.reduce((a, b) => a + b, 0);
  const sung: Array<[number, number, number]> = [];
  for (let k = 0; k < N; k++) {
    // brought to the first sample of the output
    const w = TAU * f[k], a0 = w * dt * late, qr = q[k] * Math.cos(a0) + v[k] * Math.sin(a0), qi = v[k] * Math.cos(a0) - q[k] * Math.sin(a0);
    const drink = 0.45 * (1 - 0.55 * (o.long ?? 0)) * (f0 / 370) ** 0.62 * Math.exp(0.42 * own.gauss()) * (1 + (f[k] / 3200) ** 2 * 0.5) * lerp(0.16, 1, hand), g: C = { r: drink, i: drink * 0.45 * own.gauss() * hand };
    sung.push([f[k], Math.hypot(qr, qi) * Math.abs(out[k]) * (1 + 1.6 * SIDEWAYS * hand), air[k] + drink * many * 0.8]);
    const parts = many === 1 ? [{ c: { r: 1, i: 0 }, z: { r: -drink * 1.4, i: 0 } }] : unison(cents.map((c) => (w * (c + 0.4 * hand * own.gauss() * Math.min(1, k / 2))) / 1731), share.map((s) => s / all), g);
    // the strings also swing sideways, along the bridge, which hardly takes anything from them: this is what is left in the end
    parts.push({ c: { r: SIDEWAYS * hand * Math.exp(0.35 * own.gauss()), i: 0 }, z: { r: -drink * 0.16, i: own.gauss() * 0.5 } });
    for (const { c, z } of parts) {
      const r = (qr * c.r + qi * c.i) * out[k], im = (qr * c.i - qi * c.r) * out[k], damp = air[k] - z.r, size = Math.hypot(r, im); if (size < loud) continue;
      const end = Math.min(len, i0 + Math.ceil((Math.log(size / (loud * 0.35)) / damp) * sr)), cut = clamp(off, i0, end);
      swing(y, i0, cut, r, im, w + z.i, damp, sr);
      // the damper: felt again; it takes the high partials first and cannot quite hold the long strings
      if (cut < end) swing(y, cut, end, STATE[0], STATE[1], w + z.i, damp + lerp(4, 13, clamp((m - 40) / 30, 0, 1)) * (0.55 + 0.45 * Math.min(5, f[k] / 420)) * rng.range(0.6, 1.5), sr);
    }
  }
  if (off < len && hand > 0.05) { let n1 = 0, n2 = 0; const a = 1 - Math.exp((-TAU * 620) / sr); for (let j = Math.max(off - 60, 0), e = Math.min(len, off + Math.floor(0.22 * sr)); j < e; j++) { n1 += (rng.gauss() - n1) * a; n2 += (n1 - n2) * a; y[j] *= 1 + 2.6 * hand * n2 * Math.min(1, (j - off + 60) / 60); } }
  // the blow goes through hammer rail and frame into the wood as well: a dull push that belongs to this note, and the breath of the felt
  if (hand > 0.02) {
    const s1 = 1 - Math.exp((-TAU * rng.range(150, 240)) / sr), s2 = 1 - Math.exp((-TAU * 3200) / sr), s3 = 1 - Math.exp((-TAU * 700) / sr), d = Math.floor(0.0009 * sr), dull = new Float64Array(blow.length), hiss = new Float64Array(blow.length), top = (x: Float64Array, n: number): number => { let m = 1e-20; for (let j = 0; j < n; j++) m = Math.max(m, Math.abs(x[j])); return m; };
    let a = 0, b = 0, h = 0, l = 0, hot = 0;
    for (let j = 0; j < blow.length; j++) { a += (blow[j] - a) * s1; b += (a - b) * s1; hot = Math.max(blow[j], hot * (1 - 90 / sr)); h += (rng.gauss() * hot - h) * s2; l += (h - l) * s3; dull[j] = b; hiss[j] = h - l; }
    const tone = top(y, Math.min(len, Math.floor(0.06 * sr))), g1 = (hand * KNOCK * (1 + 3 * mute) * tone) / top(dull, dull.length), g2 = (hand * BREATH * (1 + 1.2 * mute) * tone) / top(hiss, hiss.length);
    for (let j = 0; j < blow.length && j + d < len; j++) y[j + d] += g1 * dull[j] + g2 * hiss[j];
    // an old felt is not smooth: a few fibres scrape over the wire while it leaves
    for (let q = 0, t = rng.range(0.002, 0.006); q < 9; q++, t += rng.range(0.002, 0.009)) { const f1 = rng.log(900, 2600), w = (TAU * f1) / sr, tau = rng.range(1.2, 3) / f1, g = hand * BREATH * tone * 0.8 * rng.next() ** 1.6 * Math.exp(-t / 0.03), j0 = Math.floor(t * sr); for (let j = 0; j < tau * 6 * sr && j0 + j < len; j++) y[j0 + j] += g * Math.sin(w * j) * Math.exp(-j / (tau * sr)); }
    // the empty case under the strings: short, dull, each time struck a little elsewhere
    for (const [f1, ring, a] of [[118, 0.05, 1], [196, 0.042, 0.8], [287, 0.032, 0.7], [431, 0.021, 0.5], [655, 0.013, 0.35]]) { const w = (TAU * f1 * rng.range(0.985, 1.015)) / sr, g = hand * CASE * tone * a * rng.range(0.6, 1.2), n = Math.min(len - d, Math.floor(ring * 6 * sr)); for (let j = 0; j < n; j++) y[j + d] += g * Math.sin(w * j) * Math.exp(-j / (ring * sr)) * Math.min(1, j / (0.0025 * sr)); }
    // and air: what a microphone hears of the room as long as somebody plays in it
    { const a1 = 1 - Math.exp((-TAU * 900) / sr), a2 = 1 - Math.exp((-TAU * 140) / sr); let u = 0, z = 0; for (let j = 0; j < len; j++) { u += (rng.gauss() - u) * a1; z += (u - z) * a2; y[j] += hand * ROOM * tone * 2.2 * (u - z) * Math.min(1, j / (0.03 * sr)) * Math.exp(-j / (1.3 * sr)); } }
  }
  // every key speaks as loudly as it is struck: v in LUFS, once it has come through the wood
  const c: Clip = { sr, ch: [new Float32Array(len)] }, G = 10 ** ((lerp(-41, -13, o.v) - 1.3 * hand - 9 * mute - heard(sung)) / 20);
  for (let j = 0; j < len; j++) c.ch[0][j] = y[j] * G;
  return edges(c, 0.0003, Math.min(0.5, secs * 0.2));
}

/**
 * What the machine adds, as a push on the wood (mono, goes through wood() like the strings): 'down' the key running into its felt bed,
 * 'up' the damper and the key coming home, 'foot' the pedal taking all dampers off, 'rest' the pedal letting them fall.
 */
export type Action = 'down' | 'up' | 'foot' | 'rest';
export function action(kind: Action, seed: number, sr = 48000): Clip {
  const r = new Rng(seed), T = kind === 'foot' ? 0.7 : 0.36, c: Clip = { sr, ch: [new Float32Array(Math.ceil(T * sr))] }, x = c.ch[0];
  /** Felt or wood giving way: a soft push of ms milliseconds. */
  const push = (at: number, ms: number, g: number): void => { const n = Math.floor((ms / 1000) * sr), i0 = Math.floor(at * sr); for (let i = 0; i < n && i0 + i < x.length; i++) { const u = i / n; x[i0 + i] += g * Math.sin(Math.PI * u) ** 2 * (1 - 0.5 * u); } };
  /** Sticks of wood have few, quickly dying modes. */
  const stick = (at: number, g: number, lo: number, hi: number, ring: number): void => { const i0 = Math.floor(at * sr); for (let k = 0; k < 9; k++) { const f = r.log(lo, hi), tau = (ring * r.range(0.6, 1.4)) / (Math.PI * f), n = Math.floor(tau * 7 * sr), a = (g * r.range(0.4, 1)) / 3, w = (TAU * f) / sr, ph = r.next() * TAU; for (let i = 0; i < n && i0 + i < x.length; i++) x[i0 + i] += a * Math.sin(w * i + ph) * Math.exp(-i / (tau * sr)) * Math.min(1, i / 9); } };
  /** Cloth against cloth. */
  const rub = (at: number, dur: number, g: number, f: number, q = 0.5): void => { const n = Math.floor(dur * sr), i0 = Math.floor(at * sr), flt = new Svf().set(f, q, sr); let slow = 0; for (let i = 0; i < n && i0 + i < x.length; i++) { const u = i / n; if ((i & 63) === 0) slow = 0.55 + 0.45 * r.next(); x[i0 + i] += flt.run(r.gauss()).bp * g * Math.sin(Math.PI * Math.sqrt(u)) ** 2 * slow; } };
  // played softly, the key arrives at its bed a moment after the hammer has left the string
  if (kind === 'down') { rub(0, 0.05, 0.006, 2600); const t = 0.05 + r.range(0, 0.018); push(t, r.range(9, 16), 0.5); stick(t + 0.002, 0.022, 190, 900, 3.4); rub(t, 0.022, 0.018, 1100); }
  else if (kind === 'up') { rub(0, 0.075, 0.016, 700); const t = 0.03 + r.range(0, 0.03); push(t, r.range(12, 20), 0.12); stick(t, 0.014, 260, 1500, 3.6); stick(t + r.range(0.018, 0.06), 0.01, 400, 2100, 3.4); }
  else if (kind === 'foot') { push(0.02, 30, 0.4); stick(0.022, 0.016, 170, 800, 3.6); rub(0.0, 0.42, 0.028, 520); rub(0.05, 0.5, 0.012, 1900); if (r.next() < 0.5) stick(r.range(0.1, 0.3), 0.009, 700, 2400, 9); }
  else { rub(0, 0.16, 0.03, 560); for (let i = 0; i < 7; i++) push(r.range(0.01, 0.12), r.range(14, 26), r.range(0.05, 0.13)); stick(r.range(0.03, 0.06), 0.012, 220, 1100, 3.4); } // not all of them land at once
  // so that a gain of 1 is -20 LUFS behind the wood
  return level(edges(c, 0.0005, 0.03), { down: -16, up: -15.1, foot: -13.5, rest: -12.9 }[kind]);
}

/* ---------- the wood ---------- */
interface Wave { f: number; loss: number; a: number; side: number; turn: [number, number] }
/** Average loudness over frequency: nothing below the first mode, a chest at 200, soft above three thousand. */
const chest = (f: number): number => ((1 / (1 + (92 / f) ** 4)) * (1 + 0.15 * Math.exp(-(Math.log2(f / 210) ** 2) / 0.5))) / (1 + (f / 3400) ** 2.2);
const BOARD = ((): Wave[] => {
  const r = new Rng(131), w: Wave[] = []; // of a hundred and sixty boards the one without a hole under any note of this piece
  for (let f = 71; f < 1900; ) {
    f += r.log(7, 34) * (1 + f / 900);
    const loss = Math.PI * f * lerp(0.03, 0.021, clamp(f / 1200, 0, 1)), turn = r.next() * TAU, d = r.range(0, 0.22) * smooth(150, 900, f);
    w.push({ f, loss, a: chest(f) * Math.sqrt(loss * (1 + f / 900)) * 2.6e-4 * Math.exp(0.36 * r.gauss()), side: clamp(r.gauss() * 0.42, -0.8, 0.8) * smooth(90, 420, f), turn: [turn - d, turn + d] });
  }
  return w;
})();
const STRAIGHT = 0.3, SHORT = 0.0007;
/** Power by which a steady tone at f comes out of the wood, both sides together. */
function answer(f: number): number {
  let p = 0;
  for (let e = 0; e < 2; e++) {
    let re = STRAIGHT * Math.cos(TAU * f * SHORT), im = -STRAIGHT * Math.sin(TAU * f * SHORT);
    for (const w of BOARD) {
      const g = w.a * 0.5 * Math.sqrt(1 + (e ? w.side : -w.side)) * RATE, ph = w.turn[e] - Math.PI / 2;
      for (const s of [1, -1]) { const d = TAU * (f - s * w.f), q = w.loss * w.loss + d * d, c = Math.cos(s * ph), n = Math.sin(s * ph); re += (g * (c * w.loss + n * d)) / q; im += (g * (n * w.loss - c * d)) / q; }
    }
    p += re * re + im * im;
  }
  return p;
}
const RATE = 48000;
/** Loudness (LUFS over 0.4 s) of dying partials once they have come through the wood. */
export function heard(parts: Array<[f: number, a: number, loss: number]>): number {
  let e = 0;
  for (const [f, a, loss] of parts) e += ((a * a) / 2) * answer(f) * ((1 - Math.exp(-0.8 * loss)) / (0.8 * loss)) * (1 + 1.5 * smooth(900, 2600, f));
  return -0.691 + 10 * Math.log10(e + 1e-20);
}

/**
 * Soundboard, case and the first thirty centimetres of air, as heard by two microphones close to the open top. Below a kilohertz the
 * board is a crowd of separate bending waves, above it they blur into a short warm noise. An impulse response for the bridge.
 */
export function wood(sr: number): Clip {
  const c = stereo(sr, 0.42), r = new Rng(43), n = c.ch[0].length;
  for (const w of BOARD) for (let e = 0; e < 2; e++) {
    const x = c.ch[e], g = w.a * Math.sqrt(1 + (e ? w.side : -w.side)), a = (TAU * w.f) / sr, q = Math.exp(-w.loss / sr), cr = Math.cos(a) * q, ci = Math.sin(a) * q, len = Math.min(n, Math.ceil((9 / w.loss) * sr));
    let re = g * Math.sin(w.turn[e]), im = -g * Math.cos(w.turn[e]);
    for (let i = 0; i < len; i++) { x[i] += re; const t = re * cr - im * ci; im = re * ci + im * cr; re = t; }
  }
  // above: many reflections inside the case
  const floor = [new Svf().set(1500, 0.6, sr), new Svf().set(1500, 0.6, sr)], lid = [new Svf().set(4200, 0.6, sr), new Svf().set(4200, 0.6, sr)];
  for (let i = 0; i < Math.floor(0.05 * sr); i++) { const e = Math.exp(-i / sr / 0.0065) * 0.085, both = r.gauss(); for (let k = 0; k < 2; k++) c.ch[k][i] += lid[k].run(floor[k].run((both * 0.55 + r.gauss() * 0.83) * e).hp).lp; }
  const d = Math.round(SHORT * sr); c.ch[0][d] += STRAIGHT; c.ch[1][d] += STRAIGHT;
  return edges(eqAll(c, 'hp', 48, 0.7), 0.00005, 0.05);
}
