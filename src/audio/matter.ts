/** How things sound when they are touched: struck, creased, rubbed, strained. Everything in foley.ts and paper.ts is made of these four. */
import { type Clip, clamp, mono, Rng, Svf, TAU } from './dsp';

export type Mode = [f: number, ring: number, a: number];
export type Curve = (u: number) => number;
const sides = (n: number, pan: number): number[] => (n === 1 ? [1] : [Math.sqrt(1 - clamp(pan, -1, 1)), Math.sqrt(1 + clamp(pan, -1, 1))]);
/** A solid body as a crowd of modes: n of them between lo and hi Hz, each dying within ring seconds (to 1/e). tilt < 0 = darker. */
export const body = (r: Rng, n: number, lo: number, hi: number, ringLo: number, ringHi: number, tilt = 0): Mode[] => Array.from({ length: n }, () => { const f = r.log(lo, hi); return [f, r.log(ringLo, ringHi), (r.range(0.35, 1) * (f / lo) ** tilt) / Math.sqrt(n)]; });
export const bump: Curve = (u) => Math.sin(Math.PI * u) ** 2;

/** Something solid is touched. contact = milliseconds of touch: a soft touch does not wake the high modes. */
export function hit(c: Clip, r: Rng, at: number, modes: Mode[], amp: number, contact = 0.15, pan = 0, wide = 0.2): void {
  const { sr } = c, i0 = Math.floor(at * sr), n = c.ch[0].length;
  for (const [f0, ring, a] of modes) {
    const f = f0 * (1 + r.gauss() * 0.006); if (f > sr * 0.46) continue;
    const g = (amp * a * (1 + r.gauss() * 0.15)) / (1 + (2.2 * (contact / 1000) * f) ** 2), w = (TAU * f) / sr, q = Math.exp(-1 / (ring * sr)), cr = Math.cos(w) * q, ci = Math.sin(w) * q, ph = r.next() * TAU, rise = Math.max(2, (contact / 1000) * sr * 0.6), len = Math.min(n - i0, Math.ceil(ring * 7.5 * sr)), s = sides(c.ch.length, pan + r.gauss() * wide);
    for (let e = 0; e < c.ch.length; e++) {
      const x = c.ch[e]; let re = g * s[e] * Math.cos(ph + e * 0.4), im = g * s[e] * Math.sin(ph + e * 0.4);
      for (let i = 0; i < len; i++) { x[i0 + i] += i < rise ? (im * i) / rise : im; const t = re * cr - im * ci; im = re * ci + im * cr; re = t; }
    }
  }
}
/** The noise of the touch itself, a millisecond or two: without it struck modes sound like little bells. */
export function snap(c: Clip, r: Rng, at: number, ms: number, f: number, amp: number, pan = 0, q = 0.5): void {
  const { sr } = c, i0 = Math.floor(at * sr), k = Math.exp(-1 / ((ms / 1000 / 3) * sr)), len = Math.floor((ms / 1000) * 3 * sr), s = sides(c.ch.length, pan);
  for (let e = 0; e < c.ch.length; e++) { const v = new Svf().set(f, q, sr); let a = amp * s[e]; for (let i = 0; i < len && i0 + i < c.ch[e].length; i++) { c.ch[e][i0 + i] += v.run(r.gauss() * (i < 4 ? i / 4 : 1)).bp * a; a *= k; } }
}
/**
 * Paper giving way: a swarm of tiny breaks, most of them hardly there, a few big ones. rate = breaks a second, f = their pitch, both along
 * the way (u 0..1); heavy = how rare the big ones are. No filter, no tone: that is why it does not sound like noise.
 */
export function crinkle(c: Clip, r: Rng, o: { at: number; dur: number; rate: Curve; f: Curve; amp: Curve; heavy?: number; spread?: number; pan?: Curve; wide?: number; long?: number }): void {
  const { sr } = c, heavy = o.heavy ?? 2.4, spread = o.spread ?? 0.75, wide = o.wide ?? 0.25, n = c.ch[0].length;
  for (let t = 0; t < o.dur; ) {
    const u = t / o.dur, rate = Math.max(6, o.rate(u)); t -= Math.log(1 - r.next()) / rate;
    if (t >= o.dur) break;
    const f = clamp(o.f(u) * 2 ** (spread * r.gauss()), 90, sr * 0.42), a = o.amp(u) * (0.03 + r.next() ** heavy); if (a < 1e-5) continue;
    const i0 = Math.floor((o.at + t) * sr), tau = (r.range(0.7, 2.6) * (o.long ?? 1)) / (Math.PI * f), len = Math.ceil(tau * 6 * sr), s = sides(c.ch.length, (o.pan?.(u) ?? 0) + r.gauss() * wide);
    for (let m = 0; m < 2; m++) {
      const w = (TAU * f * (m ? r.range(1.6, 2.7) : 1)) / sr, q = Math.exp(-(1 + m * 0.8) / (tau * sr)), cr = Math.cos(w) * q, ci = Math.sin(w) * q, ph = r.next() * TAU, g = a * (m ? 0.55 : 1);
      let re = g * Math.cos(ph), im = g * Math.sin(ph);
      for (let i = 0; i < len && i0 + i < n; i++) { const x = i ? im : im * 0.5; for (let e = 0; e < c.ch.length; e++) c.ch[e][i0 + i] += x * s[e]; const p = re * cr - im * ci; im = re * ci + im * cr; re = p; }
    }
  }
}
/**
 * One surface rubbed over another: hiss that lives on the grain. speed(u) 0..1 = how fast the hand is: louder and brighter with it. grain = how
 * coarse: hiss without it is a radio. f = middle of the band at full speed.
 */
export function rub(c: Clip, r: Rng, o: { at: number; dur: number; speed: Curve; amp: number; f: number; q?: number; grain?: number; pan?: number }): void {
  const { sr } = c, i0 = Math.floor(o.at * sr), len = Math.floor(o.dur * sr), s = sides(c.ch.length, o.pan ?? 0), v = new Svf(), w = new Svf().set(o.f * 0.3, 0.7, sr), grain = o.grain ?? 0.6; let g = 0, a = 0, next = 0, tooth = 1, was = 1;
  for (let i = 0; i < len && i0 + i < c.ch[0].length; i++) {
    if ((i & 31) === 0) { a = Math.max(0, o.speed(i / len)); v.set(clamp(o.f * (0.45 + 0.55 * a), 60, sr * 0.45), o.q ?? 0.6, sr); }
    if (i >= next) { was = tooth; tooth = Math.abs(r.gauss()) ** 1.3; next = i + (sr / (500 + 2600 * a)) * r.range(0.5, 1.5); }
    g += (o.amp * a ** 1.4 * (1 - grain + grain * (0.7 * tooth + 0.3 * was)) - g) * 0.25;
    const x = r.gauss() * g, y = v.run(x).bp + 0.35 * w.run(x).bp; for (let e = 0; e < s.length; e++) c.ch[e][i0 + i] += y * s[e];
  }
}
/** Something heavy and soft arrives: a push of low, dull noise and the few deep modes of what it lands on. No click, no tone. */
export function thud(c: Clip, r: Rng, at: number, f: number, amp: number, ms = 22, pan = 0): void {
  const { sr } = c, i0 = Math.floor(at * sr), n = Math.floor((ms / 1000) * 7 * sr), s = sides(c.ch.length, pan), v = new Svf().set(f * 2.6, 0.6, sr), k = [1, 1.62, 2.31].map((m) => [(TAU * f * m * r.range(0.96, 1.04)) / sr, r.next() * TAU, 1 / m]);
  for (let i = 0; i < n && i0 + i < c.ch[0].length; i++) { const t = i / sr, rise = 1 - Math.exp(-t / 0.0022), e = Math.exp(-t / (ms / 1000)); let y = v.run(r.gauss()).lp * 1.5 * Math.exp(-t / (ms / 2600)); for (const [w, p, a] of k) y += a * 0.42 * Math.sin(w * i + p) * e; for (let q = 0; q < s.length; q++) c.ch[q][i0 + i] += y * rise * amp * s[q]; }
}
/** Air moved by something flat: soft noise in a band that follows the movement. rough: how unevenly it streams; perfectly even noise is a radio, not a thing. */
export function air(c: Clip, r: Rng, o: { at: number; dur: number; amp: Curve; f: Curve; q?: number; pan?: Curve; low?: boolean; rough?: number }): void {
  const { sr } = c, i0 = Math.floor(o.at * sr), len = Math.floor(o.dur * sr), q = o.q ?? 0.6, rough = o.rough ?? 0.55, gust = new Float32Array((len >> 5) + 3); { let a = 0, b = 0; for (let i = 0; i < gust.length; i++) { a += (r.gauss() - a) * 0.25; b += (r.gauss() - b) * 0.04; gust[i] = Math.exp(rough * (1.6 * a + 3 * b) - rough * rough * 0.5); } }
  for (let e = 0; e < c.ch.length; e++) {
    const v = new Svf(), x = c.ch[e]; let g = 0, dg = 0;
    for (let i = 0; i < len && i0 + i < x.length; i++) {
      if ((i & 31) === 0) { const u = i / len, u2 = Math.min(1, (i + 32) / len); v.set(clamp(o.f(u), 20, sr * 0.45), q, sr); dg = (o.amp(u2) * gust[i >> 5] * sides(c.ch.length, o.pan?.(u2) ?? 0)[e] - g) / 32; }
      g += dg; const y = v.run(r.gauss()); x[i0 + i] += (o.low ? y.lp : y.bp) * g;
    }
  }
}
/**
 * One thing dragged over another: it sticks, it slips, it sticks. slips = how often it lets go (a second), along the way; order 0..1 = from
 * a rough scrape to a creaking tone. What rings is the body it is done to.
 */
export function creak(c: Clip, r: Rng, o: { at: number; dur: number; slips: Curve; amp: Curve; modes: Mode[]; order?: number; contact?: number; pan?: number }): void {
  const { sr } = c, n = c.ch[0].length, order = o.order ?? 0.7, s = sides(c.ch.length, o.pan ?? 0), ring = o.modes.reduce((a, m) => Math.max(a, m[1]), 0);
  // two dozen takes of one slip are enough: nobody can tell which one comes back
  const takes = Array.from({ length: 24 }, () => { const x = mono(sr, ring * 6 + 0.002); hit(x, r, 0, o.modes, 1, o.contact ?? 0.25); return x.ch[0]; });
  let u = 0;
  for (let t = 0; t < o.dur; u = t / o.dur) {
    const a = o.amp(u) * r.range(0.55, 1), i0 = Math.floor((o.at + t) * sr);
    if (a > 1e-4 && i0 < n) { const x = takes[r.int(24)], len = Math.min(x.length, n - i0); for (let e = 0; e < s.length; e++) { const y = c.ch[e], g = a * s[e]; for (let i = 0; i < len; i++) y[i0 + i] += g * x[i]; } }
    t += (1 / Math.max(1, o.slips(u))) * (1 + (1 - order) * r.gauss() * 0.6 + (order > 0 ? r.gauss() * 0.05 : 0));
  }
}
/** What stands under everything small in here: a wooden table answers in a few low, short modes. Adds the answer to the clip itself. */
export function onto(c: Clip, modes: Mode[], g: number): Clip {
  const { sr } = c, n = c.ch[0].length, dry = new Float32Array(n);
  for (const a of c.ch) for (let i = 0; i < n; i++) dry[i] += a[i] / c.ch.length;
  for (const [f, ring, a] of modes) {
    const w = (TAU * f) / sr, q = Math.exp(-1 / (ring * sr)), a1 = 2 * q * Math.cos(w), a2 = -q * q, b = g * a * Math.sin(w) * 2 * (1 - q) * Math.sqrt(ring * f); let y1 = 0, y2 = 0;
    for (let i = 0; i < n; i++) { const y = b * dry[i] + a1 * y1 + a2 * y2; y2 = y1; y1 = Math.abs(y) < 1e-14 ? 0 : y; for (const x of c.ch) x[i] += y; }
  }
  return c;
}
