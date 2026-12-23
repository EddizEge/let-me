/**
 * 2048: people talk through a red thread with a paper cup at each end. One hears no words, only the tune of them. Yours is the phrase the piano has
 * been looking for since the first evening; your mother's is low and slow and comes to rest; your child's leaps and asks. The lamp needs only one of
 * these: yours.
 */
import { type Clip, clamp, edges, eq, lerp, midi, overlap, Rng, rms, smooth, stereo, TAU } from './dsp';
import { strike, wood } from './piano';
import { tail } from './rooms';
import { section } from './tones';

export const SR = 24000;
export type Who = 'mother' | 'you' | 'kid';
/** [seconds, key, how hard] */
type Tune = Array<[at: number, m: number, v: number]>;
/** you: the phrase; as far as one gets when nobody is there. mother: she answers; she calls; she is happy. kid: asks; is happy; calls. */
export const SAY: Record<Who, Tune[]> = {
  you: [[[0, 66, 0.8], [0.31, 69, 0.62], [0.43, 67, 0.82], [0.77, 64, 0.7], [1.04, 61, 0.6]], [[0, 66, 0.6], [0.52, 69, 0.42]]],
  mother: [[[0, 61, 0.72], [0.33, 57, 0.64], [0.68, 54, 0.6]], [[0, 61, 0.74], [0.24, 57, 0.6], [0.5, 59, 0.7]], [[0, 57, 0.66], [0.2, 59, 0.6], [0.37, 57, 0.56], [0.56, 61, 0.82], [0.98, 57, 0.6]]],
  kid: [[[0, 69, 0.6], [0.15, 76, 0.5], [0.34, 73, 0.8]], [[0, 69, 0.6], [0.13, 76, 0.56], [0.25, 73, 0.64], [0.38, 78, 0.86], [0.66, 76, 0.6]], [[0, 69, 0.66], [0.42, 76, 0.7]]],
};
/** key = octaves away from where it is written, bow = how much of a cello lies under the hammer, size = of the cup. */
const HANDS: Record<Who, { key: number; bow: number; size: number }> = { you: { key: 0, bow: 0, size: 1 }, mother: { key: -1, bow: 0.25, size: 1.15 }, kid: { key: 0, bow: 0, size: 0.85 } }, SOFT = 0.06, RING = 0.16;
const bowed = new Map<number, Float32Array>(), string = (m: number): Float32Array => { let y = bowed.get(m); if (!y) { y = section(m, 'strings', 0.35, m * 7, 0.4).ch[0]; bowed.set(m, y); } return y; };
/** Nobody hums and nobody speaks: all three are the piano of the first evening, each in a place of its own; your mother has three low notes, and a cello under them. */
export function sing(who: Who, tune: Tune, r: Rng): Float32Array {
  const last = tune.length - 1, x = new Float32Array(Math.ceil((tune[last][0] + 1.6) * SR)), low = new Float32Array(x.length), h = HANDS[who];
  tune.forEach(([at, m0, v], q) => {
    const m = m0 + 12 * h.key, long = q < last ? tune[q + 1][0] - at : 0.42, i0 = Math.floor((at + clamp(r.gauss(), -1.5, 1.5) * 0.008 + 0.012) * SR);
    const n = strike({ m, v: v * 0.8, hand: 1, hold: long + (q < last ? 0.04 : 0.25), seed: 5200 + r.int(400) }), k = n.sr / SR, z = n.ch[0]; for (let i = 0; (i + 1) * k < z.length && i0 + i < x.length; i++) { let a = 0; for (let j = 0; j < k; j++) a += z[Math.floor(i * k) + j] ?? 0; x[i0 + i] += a / k; }
    if (!h.bow) return; const y = string(m); let p = 900 * (q + 1), vib = r.next() * TAU;
    for (let i = 0; i < (long + RING * 5) * SR && i0 + i < x.length; i++) { const t = i / SR, j = Math.floor(p); vib += (TAU * 5.3) / SR; low[i0 + i] += v * smooth(0, SOFT, t) * (t < long ? 1 - 0.25 * smooth(0, 0.8, t) : 0.8 * Math.exp(-(t - long) / RING)) * (y[j] + (y[j + 1] - y[j]) * (p - j)); p += 2 ** ((0.14 * Math.sin(vib) * smooth(0.12, 0.4, t)) / 12); }
  });
  x.set(overlap(x, box())); level(x, 0.1); if (h.bow) { level(low, 0.1 * h.bow); for (let i = 0; i < x.length; i++) x[i] += low[i]; }
  return x;
}
/** The body of the piano, at our rate. */
let body: Float32Array | null = null;
const box = (): Float32Array => { if (!body) { const w = wood(48000).ch[0]; body = new Float32Array(w.length >> 1); for (let i = 0; i < body.length; i++) body[i] = w[2 * i] + w[2 * i + 1]; } return body; };
function level(x: Float32Array, to: number): void { let e = 0; for (const v of x) e += v * v; const g = to / Math.sqrt(e / x.length + 1e-12); for (let i = 0; i < x.length; i++) x[i] *= g; }
/** A paper cup at the end of a thread: it has three notes of its own, nothing below them and little above. */
function cup(x: Float32Array, size: number): void { eq(x, SR, 'hp', 300 / size, 0.7); eq(x, SR, 'lp', 2500 / size, 0.7); for (const [f, q, g] of [[430, 2, 4], [960, 3, 5], [1870, 4, 3]]) eq(x, SR, 'peak', f / size, q, g); }
/** The room it is heard in: secs, how much of it, and how bright. */
function inside(c: Clip, r: Rng, secs: number, wet: number, top: number): void {
  const h = tail(c.sr, secs, r, (f) => lerp(secs, secs * 0.45, smooth(400, 4000, f)), (f) => 1 / (1 + (f / top) ** 2) / (1 + (160 / f) ** 2), { rise: (t) => smooth(0.004, 0.03, t) }); let p = 0; for (const v of h.ch[0]) p += v * v;
  for (const e of [0, 1]) { const y = overlap(c.ch[e], h.ch[e]); for (let i = 0; i < y.length; i++) c.ch[e][i] += (y[i] * wet) / Math.sqrt(p); }
}
/** One of them says something into the cup. */
export function talk(who: Who, what: number, seed: number): Clip {
  const r = new Rng(seed * 31 + what), x = sing(who, SAY[who][what], r), c: Clip = { sr: SR, ch: [x, x] }; cup(x, HANDS[who].size); c.ch[1] = x.slice();
  inside(c, r, 0.6, 0.26, 2600); return edges(c, 0.002, 0.3);
}
/** The lamp says what you would have said: the same notes, but every one as long and as loud as the next, as if somebody had learnt them from a list; cold glass that trembles with the mains, and the coil in front of it. */
export function learnt(what: number): Clip {
  const tune = SAY.you[what], sr = 32000, each = 0.25, end = tune.length * each, c = stereo(sr, end + 1.6), x = c.ch[0], w = (TAU * midi(45)) / sr;
  tune.forEach(([, m], q) => { const f = midi(m), i0 = Math.floor(q * each * sr); for (let i = i0; i < x.length; i++) { const t = (i - i0) / sr, long = q < tune.length - 1 ? each - 0.03 : each + 0.35, e = smooth(0, 0.1, t) * Math.exp(-Math.max(0, t - long) / 0.1); if (t > long + 0.7) break; const mains = 1 + 0.55 * Math.sin(w * i); x[i] += 0.32 * e * mains * (Math.sin(TAU * f * t) + 0.1 * Math.sin(TAU * 2 * f * t) + 0.26 * Math.sin(TAU * 2.76 * f * t) + 0.13 * Math.sin(TAU * 5.4 * f * t)); } });
  for (let i = 0; i < x.length; i++) { const t = i / sr, e = 0.3 * smooth(0, 0.02, t) * (1 - smooth(end + 0.35, end + 0.9, t)); let y = 0; for (let k = 1; k < 14; k++) y += (Math.sin(k * w * i + k * k) * (k % 2 ? 1 : 0.7)) / k ** 0.85; x[i] += e * y; }
  c.ch[1].set(x); inside(c, new Rng(5), 0.9, 0.16, 5200); return edges(c, 0.001, 0.4);
}
/** A whole city in the evening: everybody has somebody. First a few windows, then so many that they are one warm murmur. */
export function weave(): Clip {
  const r = new Rng(2048), secs = 9, c = stereo(SR, secs), n = c.ch[0].length, said: Float32Array[] = [];
  for (const who of ['mother', 'you', 'kid'] as const) for (const k of [0, 1, 2]) for (const s of [0, 1]) { const tune = (SAY[who][k] ?? SAY[who][0]).map(([at, m, v]): Tune[0] => [at * (s ? 1.25 : 1), m, v]), x = sing(who, tune, r); cup(x, HANDS[who].size); level(x, 0.1); said.push(x); }
  for (let q = 0; q < 240; q++) {
    // the further away, the later one comes to hear of them, the darker, and the more there are
    const u = (q / 240) ** 0.6, far = clamp(u * 0.9 + r.range(-0.1, 0.25), 0, 1), x = said[r.int(said.length)], rate = [0.75, 1, 1, 1.5][r.int(4)] * r.range(0.994, 1.006), g = 10 ** (-(14 * far + r.range(0, 6)) / 20), pan = clamp(r.gauss() * (0.3 + 0.5 * far), -0.95, 0.95), gl = g * Math.sqrt(1 - pan), gr = g * Math.sqrt(1 + pan), a = 1 - Math.exp((-TAU * 5200 * 0.2 ** far) / SR), i0 = Math.floor((u * 4.6 + r.next() * (0.3 + 3.6 * u)) * SR); let lp = 0;
    for (let i = 0; i < x.length / rate - 1 && i0 + i < n; i++) { const p = i * rate, j = Math.floor(p), y = x[j] + ((x[j + 1] ?? 0) - x[j]) * (p - j); lp += (y - lp) * a; c.ch[0][i0 + i] += lp * gl; c.ch[1][i0 + i] += lp * gr; }
  }
  inside(c, r, 2, 0.3, 2400); return edges(rms(c, 0.1), 0.05, 0.8);
}
