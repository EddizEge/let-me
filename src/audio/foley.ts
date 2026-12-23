/** Things of brass, wood, felt, string and porcelain. Every take is made by touching a small physical body; the seed is the take. */
import { type Clip, clamp, db, edges, eqAll, lerp, mono, peak, Rng, rms, smooth, soft, spectral, stereo, TAU } from './dsp';
import { air, body, bump, crinkle, hit, type Mode, rub, snap, thud } from './matter';

/** The kitchen table, and what a light wooden thing answers. */
export const TABLE: Mode[] = [[118, 0.03, 1], [176, 0.026, 0.9], [243, 0.02, 0.8], [331, 0.016, 0.6], [462, 0.012, 0.5], [640, 0.008, 0.35], [910, 0.006, 0.25]];
/** The switch itself and its little chain. */
const SPRING: Mode[] = [[402, 0.07, 0.6], [655, 0.06, 0.5], [1130, 0.05, 0.4], [1790, 0.035, 0.3]], BEADS = body(new Rng(47), 9, 3100, 8200, 0.0012, 0.004, -0.15), BRASS = body(new Rng(41), 18, 2200, 6800, 0.0013, 0.0039, -0.1), CHAIN = body(new Rng(43), 6, 1800, 5200, 0.03, 0.12);
const shape = new Rng(17), SNAP = body(shape, 16, 2500, 11500, 0.0008, 0.004), HOUSING = body(shape, 26, 720, 6200, 0.0013, 0.0058, -0.22), ROSE = body(shape, 12, 170, 820, 0.006, 0.017, -0.35);
const SHADE: Mode[] = [[412, 0.16, 0.5], [655, 0.2, 0.7], [1013, 0.24, 0.6], [1477, 0.21, 0.55], [1968, 0.15, 0.4], [2741, 0.12, 0.3], [3520, 0.08, 0.2], [4630, 0.06, 0.12]];
const KEY = body(shape, 12, 900, 5200, 0.0012, 0.005), PANEL = body(shape, 10, 150, 880, 0.01, 0.026, -0.4), CARTON = body(shape, 9, 90, 420, 0.014, 0.035, -0.3);
const GLAZE: Mode[] = [[1240, 0.005, 0.5], [2350, 0.011, 0.9], [3120, 0.015, 1], [4480, 0.01, 0.8], [6230, 0.007, 0.6], [8140, 0.0045, 0.4]];
const S = 48000;
/** A steady tone that breathes w times along the loop. */
function hum(x: Float32Array, f: number, a: number, p: number, w: number, d: number, q: number): void {
  const n = x.length, cr = Math.cos(TAU * f), ci = Math.sin(TAU * f); let re = Math.cos(p), im = Math.sin(p);
  for (let i = 0; i < n; i += 64) { const g = a * (1 + d * Math.sin((TAU * w * i) / n + q)); for (let j = i; j < i + 64 && j < n; j++) { x[j] += g * im; const t = re * cr - im * ci; im = re * ci + im * cr; re = t; } }
}
export type Recipes = Record<string, (seed: number) => Clip>;
export const FOLEY: Recipes = {
  /** The pull switch under the lamp, both times the same take: a small pawl climbs over its edge, a contact falls; brass, thin and close, and a trace of the chain. */
  click(seed) {
    const r = new Rng(seed), c = stereo(S, 0.5);
    for (const [t, g] of [[0.002, 0.55], [0.047, 1], [0.0535, 0.2]]) { snap(c, r, t, 1.2, 3900, 0.36 * g); hit(c, r, t, BRASS, g, 0.05); thud(c, r, t, 205, 0.16 * g, 6); }
    soft(peak(eqAll(c, 'hp', 95, 0.7), 1), 0.34);
    // the socket is a small drum of brass, the spring in it swings on, and the beads of the chain dance on the shade until they hang still
    thud(c, r, 0.047, 158, 0.3, 15); hit(c, r, 0.0475, SPRING, 0.09, 0.4, 0, 0.1); hit(c, r, 0.048, CHAIN, 0.014, 0.1, 0, 0.45);
    for (let i = 0, t = 0.085; i < 9; i++) { hit(c, r, t, BEADS, 0.055 * 0.78 ** i * r.range(0.5, 1), 0.06, 0.1, 0.25); if (i % 3 === 0) hit(c, r, t, SHADE, 0.02 * 0.8 ** i, 0.3, 0, 0.3); t += r.range(0.024, 0.052) * (1 + 0.08 * i); }
    return edges(c, 0.0002, 0.2);
  },
  /** The cord is let go: it runs up through its eye, the spring lies down, the bead ticks against the cord. */
  back(seed) {
    const r = new Rng(seed), c = stereo(S, 0.7);
    for (let i = 0, t = 0.004; i < 9; i++) { hit(c, r, t, HOUSING, 0.13 * db(-i * 1.6) * r.range(0.6, 1), 0.12); t += r.range(0.005, 0.01) * (1 + i * 0.14); }
    snap(c, r, 0.083, 0.8, 2600, 0.12); hit(c, r, 0.083, HOUSING, 0.34, 0.09); hit(c, r, 0.0835, ROSE, 0.34, 0.7); hit(c, r, 0.084, SHADE, 0.03, 0.12, 0, 0.5);
    return edges(eqAll(c, 'hp', 140, 0.7), 0.0002, 0.2);
  },
  /** The cord takes the weight of a hand: the beads of the chain slip through their eye of brass, the cotton is stretched. seed 0..2: the first bit, the middle, the last before it gives. */
  tense(seed) {
    const r = new Rng(seed + 11), dur = [0.5, 0.42, 0.34][seed % 3], c = mono(S, dur + 0.2);
    // the beads run through their eye of brass, never evenly, no two alike: it holds, lets three go, holds
    for (let t = 0.012; t < dur * 0.95; ) { const k = r.range(0.86, 1.16), way = (0.25 + 0.75 * r.next() ** 1.6) * Math.sin(Math.PI * clamp(0.12 + 0.85 * (t / dur), 0, 1)); hit(c, r, t, BEADS.map(([f, d, a]) => [f * k, d * 0.8, a]), 0.3 * way, 0.09); hit(c, r, t + 0.0004, BRASS.map(([f, d, a]) => [f * k, d, a]), 0.12 * way, 0.14); t += r.next() < 0.2 ? r.range(0.06, 0.11) : r.range(0.016, 0.04); }
    // and the cotton it hangs on, stretched: fibres, one by one
    crinkle(c, r, { at: 0.01, dur, rate: (u) => 60 + 240 * u, f: () => 1900, amp: (u) => 0.055 * Math.sin(Math.PI * Math.min(1, 1.1 * u)), heavy: 2.2, spread: 0.8, long: 1.4 });
    return edges(eqAll(c, 'hp', 170, 0.7), 0.004, 0.1);
  },
  /** The wire of a bulb that has just gone out: it shrinks, and twice one hears it. */
  filament(seed) { const r = new Rng(seed + 350), c = mono(S, 0.5); for (const [t, g, f] of [[0.02, 1, 5230], [0.19, 0.5, 6480]]) { hit(c, r, t, [[f, 0.006, 0.5], [f * 1.47, 0.004, 0.3], [f * 0.52, 0.003, 0.3]], 0.5 * g, 0.03); crinkle(c, r, { at: t, dur: 0.05, rate: () => 160, f: () => 6200, amp: (u) => 0.16 * g * (1 - u), heavy: 1.6, spread: 0.4 }); } return edges(c, 0.0002, 0.1); },
  /** A child draws its breath, because now it is its turn. */
  gasp(seed) { const r = new Rng(seed + 370), c = mono(S, 0.5); air(c, r, { at: 0, dur: 0.34, amp: (u) => 0.4 * smooth(0, 0.55, u) * (1 - smooth(0.86, 1, u)), f: (u) => 1500 + 1500 * u, q: 1.6, rough: 0.12 }); air(c, r, { at: 0, dur: 0.34, amp: (u) => 0.22 * smooth(0, 0.6, u) * (1 - smooth(0.86, 1, u)), f: (u) => 3600 + 900 * u, q: 2.2, rough: 0.12 }); return edges(c, 0.01, 0.1); },
  /** A stove that gets cold: iron, once. */
  iron(seed) { const r = new Rng(seed + 90), c = mono(S, 0.4), k = r.range(0.85, 1.2); hit(c, r, 0.001, [[1130 * k, 0.045, 0.6], [2260 * k, 0.03, 0.42], [3710 * k, 0.018, 0.25], [410 * k, 0.03, 0.5]], 0.6, 0.18); thud(c, r, 0.001, 230, 0.2, 9); return edges(c, 0.0002, 0.1); },
  /** A cardboard box pushed over the floor boards: it sticks, gives, sticks; hollow. */
  slide(seed) {
    const r = new Rng(seed + 140), dur = r.range(0.45, 0.7), c = mono(S, dur + 0.3), push = (u: number): number => Math.sin(Math.PI * u) ** 0.6 * (0.55 + 0.45 * Math.abs(Math.sin(TAU * (1.3 * u + 0.2 * seed))));
    rub(c, r, { at: 0.01, dur, speed: push, amp: 0.5, f: 520, q: 0.7, grain: 0.95 }); rub(c, r, { at: 0.01, dur, speed: push, amp: 0.16, f: 1900, q: 0.6, grain: 0.9 }); hit(c, r, 0.012, [[142, 0.05, 0.8], [231, 0.035, 0.6], [388, 0.02, 0.4]], 0.35, 1.2); hit(c, r, dur, [[131, 0.05, 0.8], [244, 0.035, 0.6], [402, 0.02, 0.4]], 0.5, 1);
    return edges(c, 0.004, 0.12);
  },
  /** Wind over an open field, one long breath of it. */
  wind(seed) { const r = new Rng(seed + 170), c = stereo(S, 6.4); for (const [f, a, q] of [[310, 1, 0.8], [760, 0.35, 1.1]] as const) air(c, r, { at: 0, dur: 6.3, amp: (u) => 0.4 * a * Math.sin(Math.PI * u ** 0.75) * (0.65 + 0.35 * Math.sin(TAU * 2.3 * u + f)), f: (u) => f * (0.8 + 0.5 * Math.sin(Math.PI * u) + 0.18 * Math.sin(TAU * 1.7 * u + f)), q, rough: 0.4 }); return edges(c, 0.3, 0.8); },
  /** A lit bulb: twice the mains, and what a loose wire makes of it. */
  buzz(seed) {
    const r = new Rng(seed), sr = 24000, n = sr * 4, c: Clip = { sr, ch: [new Float32Array(n)] }, x = c.ch[0];
    for (let k = 1; k < 34; k++) { const f = 100 * k, a = (k % 2 ? 1 : 0.7) * Math.exp(-k / 9) * (k < 3 ? 0.35 * k : 1) * r.range(0.4, 1), w = r.int(3) + 1, d = r.range(0.05, 0.25), p = r.next() * TAU, q = r.next() * TAU; hum(x, f / sr, a, p, w, d, q); }
    return rms(c, 0.1);
  },
  /** The paper cup is put down. */
  cup(seed) { const r = new Rng(seed), c = stereo(S, 0.34); thud(c, r, 0.004, 260, 0.2, 9); crinkle(c, r, { at: 0.002, dur: 0.05, rate: () => 3200, f: () => 3300, amp: (u) => 0.08 * (1 - u), heavy: 1.5, spread: 0.5 }); thud(c, r, 0.075, 290, 0.06, 8); crinkle(c, r, { at: 0.074, dur: 0.04, rate: () => 2600, f: () => 3600, amp: (u) => 0.03 * (1 - u), heavy: 1.5, spread: 0.5 }); return edges(eqAll(c, 'hp', 120, 0.7), 0.0005, 0.08); },
  /** One of fifty doors, far away and light: a handle, a leaf, a frame. */
  door(seed) {
    const r = new Rng(seed + 400), c = mono(S, 0.6), t = r.range(0.09, 0.17), f = r.range(68, 104);
    snap(c, r, 0.002, 1, 2100, 0.05); hit(c, r, 0.002, KEY, 0.07, 0.2); air(c, r, { at: 0.01, dur: t + 0.05, amp: (u) => 0.03 * bump(u), f: () => 520 });
    thud(c, r, t, f, r.range(0.5, 0.8), 34); hit(c, r, t, PANEL, 0.12, 1.8); snap(c, r, t + 0.004, 2.5, 900, 0.06); snap(c, r, t + 0.021, 1, 1900, 0.035); hit(c, r, t + 0.021, KEY, 0.05, 0.2);
    return edges(eqAll(c, 'hp', 55, 0.7), 0.0003, 0.1);
  },
  /** A lamp is switched off by nobody. */
  off(seed) { const r = new Rng(seed + 900), c = mono(S, 0.16); snap(c, r, 0.001, 0.6, 3400, 0.05); hit(c, r, 0.0085, SNAP, 0.3, 0.04); snap(c, r, 0.0085, 0.7, 3000, 0.13); hit(c, r, 0.0086, KEY, 0.12, 0.12); thud(c, r, 0.0088, 420, 0.05, 5); return edges(eqAll(c, 'hp', 260, 0.7), 0.0002, 0.04); },
  /** A cardboard box is put on somebody's knees. */
  box(seed) { const r = new Rng(seed + 950), c = mono(S, 0.5), f = r.range(88, 128); thud(c, r, 0.012, f, 0.5, 26); thud(c, r, 0.014, f * 2.7, 0.16, 11); crinkle(c, r, { at: 0.01, dur: 0.1, rate: (u) => 1800 * (1 - u) + 40, f: () => 2100, amp: (u) => 0.05 * (1 - u), heavy: 1.6, spread: 0.6 }); rub(c, r, { at: 0.06, dur: 0.16, speed: bump, amp: 0.045, f: 1300, grain: 0.6 }); return edges(eqAll(c, 'hp', 55, 0.7), 0.001, 0.1); },
  /** A fingernail on porcelain: tiny, dry, a little ugly. */
  nail(seed) { const r = new Rng(seed + 70), c = stereo(S, 0.2), k = r.range(0.9, 1.12), g = GLAZE.map(([f, t, a]): Mode => [f * k, t, a]); hit(c, r, 0.001, g, 0.5, 0.07, 0, 0.1); snap(c, r, 0.001, 0.5, 4200, 0.12); hit(c, r, 0.0052, g, 0.16, 0.12); for (let i = 0; i < 3; i++) snap(c, r, 0.011 + i * 0.0021, 0.4, 5600, 0.035); return edges(eqAll(c, 'hp', 420, 0.7), 0.0002, 0.05); },
  /** A six-sided pencil rolls over the wood, side after side, slower, and rocks on the last one. */
  roll(seed) {
    const r = new Rng(seed), c = stereo(S, 1), stick = body(r, 14, 1900, 7200, 0.001, 0.0038, -0.2); let t = 0.004;
    for (const [wait, g] of [[0.058, 0.45], [0.062, 0.6], [0.07, 0.55], [0.082, 0.5], [0.1, 0.42], [0.036, 0.26], [0.026, 0.13], [0.018, 0.06], [0, 0.03]]) { hit(c, r, t, stick, 0.3 * g * r.range(0.8, 1.15), 0.08, 0.1); snap(c, r, t, 0.6, 3300, 0.03 * g); thud(c, r, t, 330, 0.035 * g, 6); t += wait * r.range(0.94, 1.06); }
    rub(c, r, { at: 0.002, dur: 0.46, speed: (u) => 0.7 * (1 - u) + 0.05, amp: 0.03, f: 1500, q: 0.7, grain: 0.5 });
    return edges(eqAll(c, 'hp', 170, 0.7), 0.0003, 0.2);
  },

  /* ---------- the room of 2026, heard for the first time when it is lit; loops ---------- */
  /** The refrigerator: a motor a little slower than the mains, so that the two hums sway against each other. */
  fridge(seed) {
    const r = new Rng(seed), sr = 16000, T = 10, n = sr * T, c: Clip = { sr, ch: [new Float32Array(n), new Float32Array(n)] }, tin = [[163, 0.2], [242, 0.16], [418, 0.2], [733, 0.25]];
    for (let k = 1; k < 26; k++) for (const base of [50, 49.3]) {
      const f = Math.round(base * k * T) / T; let a = (k === 2 ? 1 : 0.8) * k ** -1.05 * r.range(0.35, 1) * (base === 50 ? (k % 2 ? 0.25 : 1) : 0.7) * (f < 80 ? 0.6 : 1); for (const [m, w] of tin) a *= 1 + 1.6 * Math.exp(-0.5 * (Math.log2(f / m) / w) ** 2);
      const p = r.next() * TAU, w = 1 + r.int(4), d = r.range(0.05, 0.3), q = r.next() * TAU, side = r.gauss() * 0.3;
      for (let e = 0; e < 2; e++) hum(c.ch[e], f / sr, a * (1 + (e ? side : -side)), p + (e ? r.range(-0.5, 0.5) : 0), w, d, q);
    }
    rms(c, 0.1);
    const hiss = spectral(131072, sr, r, (f) => (1 / (1 + (f / 900) ** 1.5)) * smooth(90, 400, f)); // refrigerant, short loop of its own under the hum
    for (let e = 0; e < 2; e++) for (let i = 0; i < n; i++) { const j = i % 131072, u = i >= n - 4000 ? (n - i) / 4000 : i < 4000 ? i / 4000 : 1; c.ch[e][i] += hiss.ch[e][j] * 0.011 * Math.sin((Math.PI / 2) * u); }
    return c;
  },
  /** Air, and whatever listens to it: the faint breath under everything that was ever recorded in a room. It goes as the years become perfect. */
  hiss(seed) { return rms(spectral(262144, 24000, new Rng(seed + 3), (f) => smooth(30, 120, f) / Math.sqrt(1 + (f / 900) ** 2), (f) => Math.exp(-f / 700)), 0.1); },
  /** It switches itself off: the motor runs down, the compressor rocks on its springs. Then one notices how quiet it is. */
  stop(seed) {
    const r = new Rng(seed), c = mono(24000, 1.1), x = c.ch[0], sr = 24000; let p = 0;
    for (let i = 0; i < sr * 0.5; i++) { const t = i / sr, f = 98.6 * (1 - 0.2 * smooth(0, 0.3, t)); p += (TAU * f) / sr; x[i] += (0.2 * Math.sin(p) + 0.13 * Math.sin(2 * p + 1) + 0.08 * Math.sin(3 * p + 2) + 0.05 * Math.sin(5 * p)) * (1 - smooth(0.02, 0.26, t)); }
    for (let i = 0; i < 7; i++) hit(c, r, 0.3 + i * 0.088, CARTON, 0.42 * Math.exp(-i * 0.55) * (i & 1 ? 0.7 : 1), 2.2);
    hit(c, r, 0.02, KEY, 0.12, 0.15);
    return edges(c, 0.002, 0.2);
  },
  /** A town that is still awake, some streets away. */
  street(seed) {
    const r = new Rng(seed), sr = 16000, n = 262144, c = spectral(n, sr, r, (f) => (1 / (1 + (f / 210) ** 2.1)) * smooth(28, 80, f) + 0.05 * Math.exp(-((Math.log2(f / 800) / 1.5) ** 2)), (f) => Math.exp(-f / 260)), a = [1, 2, 3, 5].map((k) => [k, r.next() * TAU, r.range(0.12, 0.3)]);
    for (let e = 0; e < 2; e++) for (let i = 0; i < n; i++) { let g = 1; for (const [k, p, d] of a) g += d * Math.sin((TAU * k * i) / n + p + e * 0.7); c.ch[e][i] *= Math.max(0.15, g); }
    return rms(c, 0.1);
  },
  /** One car, a few streets off. */
  car(seed) {
    const r = new Rng(seed), c = stereo(24000, 8), near = (u: number): number => 1 / (1 + ((u - 0.52) / 0.13) ** 2);
    air(c, r, { at: 0, dur: 8, amp: (u) => 0.1 * near(u) * bump(u) ** 0.5, f: (u) => 240 + 260 * near(u), q: 0.5, low: true, pan: (u) => lerp(-0.75, 0.75, smooth(0.25, 0.8, u)) });
    air(c, r, { at: 0, dur: 8, amp: (u) => 0.02 * near(u) ** 1.6, f: () => 950, q: 0.6, pan: (u) => lerp(-0.75, 0.75, smooth(0.25, 0.8, u)) });
    return edges(c, 0.5, 1);
  },
};
