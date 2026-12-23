/** Places, as impulse responses for convolvers. */
import { type Clip, clamp, edges, eqAll, fft, gain, lerp, midi, pow2, Rng, rms, smooth, stereo, TAU } from './dsp';

/** So that a room answers as loudly as it is spoken to. */
function even(c: Clip): Clip { let e = 0; for (const x of c.ch) for (let i = 0; i < x.length; i++) e += x[i] * x[i]; return gain(c, 1 / Math.sqrt(e / c.ch.length + 1e-20)); }

/** Diffuse sound that dies at its own speed in every pitch: dying(f) = seconds to -60 dB, loud(f) = colour at the start. */
export function tail(sr: number, secs: number, rng: Rng, dying: (f: number) => number, loud: (f: number) => number, o: { wide?: (f: number) => number; rise?: (t: number) => number } = {}): Clip {
  const N = 1024, hop = N / 2, c = stereo(sr, secs), n = c.ch[0].length, win = Float64Array.from({ length: N }, (_, i) => Math.sin((Math.PI * (i + 0.5)) / N)), wide = o.wide ?? ((f: number) => 1 - Math.exp(-f / 300)), rise = o.rise ?? (() => 1);
  const f = Array.from({ length: N / 2 }, (_, k) => (k * sr) / N), k60 = f.map((x) => -6.908 / dying(Math.max(x, 20))), g = f.map((x) => (x < 20 ? 0 : loud(x))), w = f.map((x) => clamp(wide(x), 0, 1));
  for (let at = -hop; at < n; at += hop) {
    const t = Math.max(0, (at + hop) / sr), re = new Float64Array(N), im = new Float64Array(N), a = rise(t);
    for (let k = 1; k < N / 2; k++) {
      const m = g[k] * Math.exp(k60[k] * t) * a; if (m < 1e-7) continue;
      const mid = Math.sqrt(1 - w[k] / 2) * m, side = Math.sqrt(w[k] / 2) * m, mr = rng.gauss() * mid, mi = rng.gauss() * mid, sr2 = rng.gauss() * side, si = rng.gauss() * side, Lr = mr + sr2, Li = mi + si, Rr = mr - sr2, Ri = mi - si;
      re[k] = Lr - Ri; im[k] = Li + Rr; re[N - k] = Lr + Ri; im[N - k] = Rr - Li;
    }
    fft(re, im, true);
    for (let i = 0; i < N; i++) { const j = at + i; if (j >= 0 && j < n) { c.ch[0][j] += re[i] * win[i]; c.ch[1][j] += im[i] * win[i]; } }
  }
  return c;
}

/** The kitchen: four walls, a tiled one among them, cupboards, a cloth; its first echoes, then half a second of blur. */
export function kitchen(sr: number): Clip {
  const r = new Rng(303), c = tail(sr, 0.75, r, (f) => lerp(0.46, 0.2, smooth(500, 9000, f)) * (f < 160 ? 0.8 : 1), (f) => 0.9 / (1 + (f / 5200) ** 2) / (1 + (120 / f) ** 2), { rise: (t) => smooth(0.004, 0.022, t) });
  rms(c, 0.02);
  // a shoe box 4.4 x 5.8 x 2.7 m: straight geometry for the first reflections
  const W = [4.4, 2.7, 5.8], src = [1.2, 1.0, 1.1], ear = [2.7, 1.35, 3.1], v = 343;
  for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) for (let z = -2; z <= 2; z++) {
    const many = Math.abs(x) + Math.abs(y) + Math.abs(z); if (!many || many > 3) continue;
    const p = [x, y, z].map((n, i) => (n & 1 ? (n + 1) * W[i] - src[i] : n * W[i] + src[i]) - ear[i]), d = Math.hypot(...p), g = (0.74 ** many / d) * 0.62;
    for (let e = 0; e < 2; e++) {
      const side = p[0] / d, t = (d + (e ? -0.09 : 0.09) * side) / v - 0.0045, i = Math.floor(t * sr), k = g * (1 + (e ? 0.5 : -0.5) * side), soft = 2 + many * 2; // every wall also dulls
      for (let j = 0; j < soft * 2; j++) if (i + j >= 0) c.ch[e][i + j] += (k * Math.sin((Math.PI * (j + 0.5)) / (soft * 2)) ** 2) / soft;
    }
  }
  eqAll(c, 'hp', 90, 0.6);
  return even(edges(c, 0.0001, 0.2));
}

/**
 * A place that is as large as one likes: slow first bloom, a tail that stays warm and loses its glitter first. No echo, no metal, no
 * grain: the sound of nothing being in the way.
 */
export function vast(sr: number, secs: number): Clip {
  const c = tail(sr, secs, new Rng(909), (f) => lerp(9, 1.7, smooth(300, 9000, f)) * lerp(0.75, 1, smooth(60, 260, f)), (f) => 1 / (1 + (f / 3600) ** 1.6) / (1 + (130 / f) ** 2.4), { rise: (t) => 0.25 + 0.75 * smooth(0, 0.16, t) });
  return even(edges(c, 0.02, secs * 0.35));
}

/** The other strings while the pedal is down. All the D strings stay silent: that note is not in the piece until the end. */
export function strings(sr: number, secs: number): Clip {
  const n = pow2(5 * sr), re = new Float64Array(n), im = new Float64Array(n), r = new Rng(88);
  const add = (f: number, s: number, l: number, R: number, pl: number, pr: number): void => {
    const c0 = (f * n) / sr, reach = 700, sb = (s * n) / (TAU * sr);
    for (let k = Math.max(1, Math.ceil(c0 - reach)); k < Math.min(n / 2, c0 + reach); k++) {
      // the spectrum of a tone that starts at once and dies away; left in the real, right in the imaginary half
      const x = k - c0, q = 1 / (sb * sb + x * x), a = sb * q, b = -x * q, fade = 1 - ((k - c0) / reach) ** 2, Lr = l * fade * (a * Math.cos(pl) - b * Math.sin(pl)), Li = l * fade * (a * Math.sin(pl) + b * Math.cos(pl)), Rr = R * fade * (a * Math.cos(pr) - b * Math.sin(pr)), Ri = R * fade * (a * Math.sin(pr) + b * Math.cos(pr));
      re[k] += Lr - Ri; im[k] += Li + Rr; re[n - k] += Lr + Ri; im[n - k] += Rr - Li;
    }
  };
  for (let m = 31; m < 84; m++) {
    if (m % 12 === 2) continue;
    const f0 = midi(m) * 2 ** ((r.gauss() * 0.03) / 12), pan = clamp((m - 58) / 40, -0.7, 0.7);
    for (let k = 1; k < 9; k++) {
      const f = f0 * k * Math.sqrt(1 + 3e-4 * k * k); if (f > 3600) break;
      const g = (r.range(0.5, 1) / k ** 0.55 / (1 + (f / 1500) ** 2)) * Math.min(1, f / 110), p = r.next() * TAU, w = clamp(pan + r.gauss() * 0.25, -0.9, 0.9);
      add(f, 1.5 + (f / 1300) ** 1.4 + r.next() * 0.8, g * Math.sqrt(1 - w), g * Math.sqrt(1 + w), p, p + r.range(-1.2, 1.2));
    }
  }
  fft(re, im, true);
  const len = Math.floor(secs * sr), c: Clip = { sr, ch: [new Float32Array(len), new Float32Array(len)] };
  for (let i = 0; i < len; i++) { c.ch[0][i] = re[i]; c.ch[1][i] = im[i]; }
  return even(edges(c, 0.004, secs / 2));
}
