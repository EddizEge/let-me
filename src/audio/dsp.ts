/** Sample-level sound kit: everything heard here is computed once into buffers with these. No DOM, no Web Audio. */
export interface Clip { sr: number; ch: Float32Array[] }

export const TAU = Math.PI * 2;
export const db = (x: number): number => 10 ** (x / 20);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
export const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const midi = (m: number): number => 440 * 2 ** ((m - 69) / 12);

export class Rng {
  private s: number;
  private spare = NaN;
  constructor(seed: number) { this.s = seed | 0; }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) | 0;
    let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  /** Even in octaves. */
  log(a: number, b: number): number { return a * (b / a) ** this.next(); }
  int(n: number): number { return Math.floor(this.next() * n); }
  pick<T>(a: readonly T[]): T { return a[this.int(a.length)]; }
  gauss(): number {
    if (!Number.isNaN(this.spare)) { const g = this.spare; this.spare = NaN; return g; }
    const r = Math.sqrt(-2 * Math.log(1 - this.next())), a = TAU * this.next();
    this.spare = r * Math.sin(a);
    return r * Math.cos(a);
  }
}

export const mono = (sr: number, s: number): Clip => ({ sr, ch: [new Float32Array(Math.ceil(sr * s))] });
export const stereo = (sr: number, s: number): Clip => ({ sr, ch: [new Float32Array(Math.ceil(sr * s)), new Float32Array(Math.ceil(sr * s))] });

/* ---------- levels ---------- */
export function gain(c: Clip, g: number): Clip { for (const a of c.ch) for (let i = 0; i < a.length; i++) a[i] *= g; return c; }
export function peak(c: Clip, v = 0.9): Clip {
  let m = 0;
  for (const a of c.ch) for (let i = 0; i < a.length; i++) { const x = Math.abs(a[i]); if (x > m) m = x; }
  return gain(c, m > 0 ? v / m : 1);
}
export function rms(c: Clip, v = 0.1): Clip {
  let s = 0, n = 0;
  for (const a of c.ch) { for (let i = 0; i < a.length; i++) s += a[i] * a[i]; n += a.length; }
  return gain(c, s > 0 ? v / Math.sqrt(s / n) : 1);
}
/** Loudest 0.4 s, weighted as ears are (LUFS); one channel counts as if it came from both sides. */
export function loudness(c: Clip): number {
  const w = Math.floor(0.4 * c.sr), n = c.ch[0].length, e = new Float64Array(n + 1);
  for (const x of c.ch) { const a = eq(eq(Float32Array.from(x), c.sr, 'high', 1500, 0.707, 4), c.sr, 'hp', 38, 0.5); let s = 0; for (let i = 0; i < n; i++) { s += a[i] * a[i] * (c.ch.length === 1 ? 2 : 1); e[i + 1] += s; } }
  let m = 0; for (let i = 0; i < n; i += 64) m = Math.max(m, e[Math.min(n, i + w)] - e[i]);
  return -0.691 + 10 * Math.log10(m / w + 1e-20);
}
/** Brings a sound to that loudness, so that the score can speak in LUFS. */
export const level = (c: Clip, lufs = -20): Clip => gain(c, db(lufs - loudness(c)));
/** Add src into dst at a sample offset. */
export function mix(dst: Float32Array, src: Float32Array, at = 0, g = 1): void {
  const n = Math.min(src.length, dst.length - at);
  for (let i = Math.max(0, -at); i < n; i++) dst[at + i] += src[i] * g;
}
/** Short cosine fades so one-shots start and end at zero. */
export function edges(c: Clip, inS: number, outS: number): Clip {
  for (const a of c.ch) {
    const i0 = Math.max(1, Math.floor(inS * c.sr)), i1 = Math.max(1, Math.floor(outS * c.sr)), n = a.length;
    for (let i = 0; i < i0 && i < n; i++) a[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / i0);
    for (let i = 0; i < i1 && i < n; i++) a[n - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / i1);
  }
  return c;
}

/* ---------- Fourier ---------- */
const twiddles = new Map<number, [Float64Array, Float64Array]>();
export function fft(re: Float64Array, im: Float64Array, inverse = false): void {
  const n = re.length;
  let tw = twiddles.get(n);
  if (!tw) {
    tw = [new Float64Array(n / 2), new Float64Array(n / 2)];
    for (let i = 0; i < n / 2; i++) { tw[0][i] = Math.cos((TAU * i) / n); tw[1][i] = -Math.sin((TAU * i) / n); }
    twiddles.set(n, tw);
  }
  const [c, s] = tw, sg = inverse ? -1 : 1;
  const turned = new Uint32Array(n); // every index with its bits the other way round: half of it is known already
  for (let k = 1; k < n; k++) {
    const m = (turned[k] = (turned[k >> 1] >> 1) | (k & 1 ? n >> 1 : 0));
    if (k < m) { const a = re[k], b = im[k]; re[k] = re[m]; im[k] = im[m]; re[m] = a; im[m] = b; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const h = len >> 1, step = n / len;
    for (let i = 0; i < n; i += len) for (let k = 0, t = 0; k < h; k++, t += step) {
      const a = i + k, b = a + h, wr = c[t], wi = s[t] * sg, xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
      re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
export const pow2 = (n: number): number => { let p = 1; while (p < n) p <<= 1; return p; };

/** Long signal through a room, in blocks; two blocks share one transform. */
export function overlap(x: Float32Array, h: Float32Array): Float32Array {
  const n = pow2(h.length * 2), step = n - h.length, o = new Float32Array(x.length), hr = new Float64Array(n), hi = new Float64Array(n);
  hr.set(h);
  fft(hr, hi);
  for (let at = 0; at < x.length; at += step * 2) {
    const re = new Float64Array(n), im = new Float64Array(n);
    re.set(x.subarray(at, at + step)); im.set(x.subarray(at + step, at + step * 2));
    fft(re, im);
    for (let k = 0; k < n; k++) { const r = re[k], i = im[k]; re[k] = r * hr[k] - i * hi[k]; im[k] = r * hi[k] + i * hr[k]; } // h is real: both blocks stay apart
    fft(re, im, true);
    for (let i = 0; i < n; i++) { if (at + i < o.length) o[at + i] += re[i]; if (at + step + i < o.length) o[at + step + i] += im[i]; }
  }
  return o;
}

/** A bump on a log-frequency axis: centre Hz, half width in octaves. */
export const bell = (f: number, c: number, w: number): number => Math.exp(-0.5 * (Math.log2(f / c) / w) ** 2);

/** Seamless stereo noise with exactly the magnitude curve asked for. coh = how alike the two ears are at f (1 = mono). */
export function spectral(n: number, sr: number, rng: Rng, mag: (f: number) => number, coh: (f: number) => number = (f) => Math.exp(-f / 400)): Clip {
  const lr = new Float64Array(n), li = new Float64Array(n), h = n / 2;
  // Left goes into the real part, right into the imaginary part of one inverse transform.
  for (let k = 1; k < h; k++) {
    const f = (k * sr) / n, m = mag(f);
    if (m < 1e-7) continue;
    const c = clamp(coh(f), -1, 1), a = Math.sqrt((1 + c) / 2) * m, b = Math.sqrt((1 - c) / 2) * m;
    const ar = rng.gauss() * a, ai = rng.gauss() * a, br = rng.gauss() * b, bi = rng.gauss() * b;
    const Lr = ar + br, Li = ai + bi, Rr = ar - br, Ri = ai - bi;
    lr[k] = Lr - Ri; li[k] = Li + Rr;
    lr[n - k] = Lr + Ri; li[n - k] = Rr - Li;
  }
  fft(lr, li, true);
  const o: Clip = { sr, ch: [new Float32Array(n), new Float32Array(n)] };
  for (let i = 0; i < n; i++) { o.ch[0][i] = lr[i]; o.ch[1][i] = li[i]; }
  return rms(o, 1);
}

/* ---------- filters ---------- */
/** Zero-delay state variable filter; stays sane while its cutoff moves. */
export class Svf {
  private a = 0;
  private b = 0;
  private g = 0.1;
  private k = 1;
  lp = 0;
  bp = 0;
  hp = 0;
  set(f: number, q: number, sr: number): this { this.g = Math.tan(Math.PI * clamp(f / sr, 1e-5, 0.49)); this.k = 1 / q; return this; }
  run(x: number): this {
    const { g, k } = this, a1 = 1 / (1 + g * (g + k)), v3 = x - this.b, v1 = a1 * this.a + g * a1 * v3, v2 = this.b + g * a1 * this.a + g * g * a1 * v3;
    this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b;
    this.lp = v2; this.bp = v1 * k; this.hp = x - k * v1 - v2;
    return this;
  }
}
type Shape = 'lp' | 'hp' | 'bp' | 'peak' | 'low' | 'high';
/** Static RBJ biquad over a whole buffer. circular = run the loop twice so its seam is steady. */
export function eq(a: Float32Array, sr: number, type: Shape, f: number, q = 0.707, gDb = 0, circular = false): Float32Array {
  const w = TAU * clamp(f / sr, 1e-5, 0.495), c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = 10 ** (gDb / 40), rA = 2 * Math.sqrt(A) * al;
  let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
  if (type === 'lp') { b0 = b2 = (1 - c) / 2; b1 = 1 - c; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'hp') { b0 = b2 = (1 + c) / 2; b1 = -1 - c; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'peak') { b0 = 1 + al * A; b1 = a1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
  else if (type === 'low') { b0 = A * (A + 1 - (A - 1) * c + rA); b1 = 2 * A * (A - 1 - (A + 1) * c); b2 = A * (A + 1 - (A - 1) * c - rA); a0 = A + 1 + (A - 1) * c + rA; a1 = -2 * (A - 1 + (A + 1) * c); a2 = A + 1 + (A - 1) * c - rA; }
  else { b0 = A * (A + 1 + (A - 1) * c + rA); b1 = -2 * A * (A - 1 + (A + 1) * c); b2 = A * (A + 1 + (A - 1) * c - rA); a0 = A + 1 - (A - 1) * c + rA; a1 = 2 * (A - 1 - (A + 1) * c); a2 = A + 1 - (A - 1) * c - rA; }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let pass = circular ? 0 : 1; pass < 2; pass++) for (let i = 0; i < a.length; i++) {
    const x = a[i]; let y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    if (y < 1e-15 && y > -1e-15) y = 0; // numbers next to zero cost a hundred times more than ordinary ones
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    if (pass) a[i] = y;
  }
  return a;
}
export function eqAll(c: Clip, type: Shape, f: number, q = 0.707, g = 0, circular = false): Clip { for (const a of c.ch) eq(a, c.sr, type, f, q, g, circular); return c; }

/** Tames needles, not bodies: nothing passes top, what lies far below it stays as it was. */
export function soft(c: Clip, top: number): Clip { for (const x of c.ch) for (let i = 0; i < x.length; i++) x[i] = top * Math.tanh(x[i] / top); return c; }
