/**
 * The voice of the lamp, and what it answers when you press the button. It says nothing one could understand. A sentence is one warm hum of
 * wire and glass (hum) that follows its tune in two or three slow steps, and on top of it the pencil that writes the words on the screen
 * (SPEAK letters a second). Only in 2048 is there a mouth, and it is yours (speech).
 */
import { type Clip, clamp, edges, eq, lerp, midi, mono, overlap, Rng, smooth, stereo, Svf, TAU } from './dsp';
import { air, crinkle, hit, snap, thud } from './matter';
import { scribble } from './paper';
import { strike, wood } from './piano';
import { tail } from './rooms';

/** Letters a second: the same number as SPEAK in src/contracts.ts, which knows too much to come along into a worker. */
const SPEAK = 20;
export const SR = 32000;
/** key = the note around which it speaks. hum: still = it does not move at all; many = so many lamps at once; broken = it trembles and does not get to the end; pencil = how much one hears of the writing. mouth: somebody, not something; size = of the mouth; wall: heard through one; far: down a corridor; at: shouted, syllable by syllable, at these seconds. */
export interface Speech { text: string; lang: string; key: number; still?: boolean; many?: number; broken?: boolean; pencil?: number; mouth?: boolean; size?: number; wall?: boolean; far?: boolean; at?: number[]; /** how high its syllables are (semitones over key), each held where it is */ tune?: number[] }
interface Syllable { t: number; long: number; v: number; loud: number; st: number; last: boolean; /** where its vowel stands in the text */ from: number; to: number }

/** Words nobody leans on. */
const SMALL = /^(a|an|the|in|of|to|is|i|i’m|i’ve|me|you|your|you’re|it|and|on|by|for|bu|da|de|bir|la|el|es|y|que|tu|en|se|te)$/i;
const VOWELS: Record<string, [number, number, number]> = { a: [760, 1250, 2500], e: [520, 1850, 2520], i: [330, 2200, 2900], ı: [420, 1400, 2350], o: [520, 900, 2420], ö: [450, 1450, 2250], u: [350, 800, 2250], ü: [320, 1700, 2150] };
const plain = (c: string): string => ({ á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', â: 'a', î: 'i', û: 'u' })[c] ?? c;

/** Where the syllables are, how high (semitones), how strong. */
function read(o: Speech): Syllable[] {
  let h = 7; for (const c of o.text) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0;
  const r = new Rng(h), text = o.text.toLowerCase(), out: Syllable[] = [];
  for (const phrase of text.matchAll(/[^.?!:,;]+[.?!:,;]*/g)) {
    const here: Syllable[] = [], asks = phrase[0].includes('?');
    for (const word of phrase[0].matchAll(/[^\s.?!:,;]+/g)) {
      const from = (phrase.index ?? 0) + (word.index ?? 0), w = word[0], groups = [...w.matchAll(/[aeıioöuüáéíóúâîû]+/g)], heavy = !SMALL.test(w);
      groups.forEach((g, i) => {
        const mute = o.lang === 'en' && i > 0 && g[0] === 'e' && (g.index ?? 0) === w.length - 1, stressed = o.lang === 'en' ? i === 0 : o.lang === 'tr' ? i === groups.length - 1 : i === Math.max(0, groups.length - 2);
        if (!mute) here.push({ t: (from + (g.index ?? 0)) / SPEAK, long: 0.2, v: 'aeıioöuü'.indexOf(plain(g[0][0])), loud: (heavy ? (stressed ? 1 : 0.7) : 0.6) * r.range(0.88, 1.08), st: 0, last: false, from: from + (g.index ?? 0), to: from + (g.index ?? 0) + g[0].length });
      });
    }
    here.forEach((s, i) => {
      const p = here.length < 2 ? 1 : i / (here.length - 1), last = i === here.length - 1, up = s.loud > 0.85 ? 1 : 0;
      s.st = 1.35 * (1 - 2 * p) + (up ? 2.73 : -0.6) * r.range(0.5, 1.25) + (last ? (asks ? 6 : -2.09) : 0); s.last = last;
    });
    out.push(...here);
  }
  if (o.at) out.forEach((s, i) => { s.t = o.at![i] ?? s.t; s.loud = 1; }); if (o.tune) out.forEach((s, i) => { s.st = o.tune![i] ?? 0; });
  out.forEach((s, i) => { const gap = i + 1 < out.length ? out[i + 1].t - s.t : 1; s.long = Math.min(gap, s.last ? 0.42 : 0.24); });
  return out;
}

/** What a mouth does between two vowels: how much voice, how much hiss and where (Hz), and which way it is shaped. */
type Shape = [voice: number, hiss: number, at: number, f1: number, f2: number, f3: number];
const BETWEEN: Array<[RegExp, Shape]> = [
  [/[ptkcqç]/, [0, 0, 2600, 350, 1500, 2600]], [/[bdg]/, [0.16, 0, 900, 240, 1300, 2400]], [/[mnñ]/, [0.5, 0, 800, 270, 1250, 2300]], [/[lr]/, [0.6, 0.02, 1500, 370, 1250, 2350]], [/[wv]/, [0.42, 0.05, 1500, 310, 780, 2250]], [/[yjğ]/, [0.55, 0.03, 2500, 290, 2150, 2850]],
  [/[szşx]/, [0.04, 0.5, 5200, 330, 1650, 2600]], [/[fh]/, [0.08, 0.22, 1700, 420, 1350, 2500]],
];
/** The mouth from one moment to the next. */
function mouth(text: string, say: Syllable[], hold: number): Array<[t: number, s: Shape]> {
  const out: Array<[number, Shape]> = [], low = text.toLowerCase(), shape = (c: string): Shape | undefined => BETWEEN.find(([re]) => re.test(c))?.[1], put = (t: number, long: number, letters: string): void => { const l = [...letters].filter((c, i) => shape(c) && c !== letters[i - 1]); l.forEach((c, i) => out.push([t + (long * i) / l.length, shape(c)!])); };
  if (say.length) put(0, say[0].t, low.slice(0, say[0].from));
  say.forEach((s, i) => {
    const next = say[i + 1], gap = next ? next.t - s.t : 0.42, between = low.slice(s.to, next ? next.from : low.length), stop = /[.?!:,;]/.test(between), f = VOWELS['aeıioöuü'[Math.max(0, s.v)]], open = next && !stop ? (/[a-zçğşñ]/.test(between) ? clamp(gap * hold, 0.055, 0.32) : gap) : Math.min(0.32, gap * 0.62);
    out.push([s.t, [s.loud, 0.015, f[1], ...f]]); put(s.t + open, next && !stop ? gap - open : Math.min(0.12, gap - open), between);
    if (stop || !next) out.push([s.t + open + (/[a-zçğşñ]/.test(between) ? 0.12 : 0.02), [0, 0, 1500, 450, 1400, 2400]]);
  });
  return out.sort((a, b) => a[0] - b[0]);
}

/** How the lamp sings: the notes over its coil at the beginning, the middle and the end of a sentence, and where a question goes (semitones over its key); how loud the coil is, how much breath there is on the glass, how fast one note gives way to the next (s). */
const TUNES = [[19, 21, 16], [21, 24, 19], [16, 21, 19], [19, 24, 21], [16, 19, 12]], ASKS = 26, COIL = 0.5, WET = 0.5, OVER = 0.2;
/**
 * A lit bulb: a coil that hums on one note, twice the mains, never louder than a room; and the glass round it, which sings with it, two or three
 * slow notes to a sentence, one growing out of the other: up in the middle, down at the end; a question stays up. Where there is no warmth left
 * there is no glass, only the coil, low and soft and always the same.
 */
function hum(o: Speech): Clip {
  const secs = o.text.length / SPEAK, n = Math.ceil(SR * (secs + 1.5)), r = new Rng(o.text.length * 13 + 5), c = stereo(SR, n / SR), crowd = o.many ?? 1, B = 32;
  // words, not syllables: it leans on each of them a little and takes a breath in between
  const words = [...o.text.matchAll(/[^\s]+/g)].map((w) => [(w.index ?? 0) / SPEAK, w[0].length / SPEAK]), leans = (t: number): number => { let e = 0; for (const [at, d] of words) if (t > at - 0.05 && t < at + d + 0.09) e = Math.max(e, smooth(-0.05, 0.05, t - at) * (1 - smooth(d - 0.02, d + 0.09, t - at))); return 0.52 + 0.48 * e; };
  const alive = (t: number): number => { if (o.still) return 1; if (!o.broken) return leans(t); const u = t / secs; return (u < 0.52 ? leans(t) : 0) * (0.7 + 0.3 * Math.sin(TAU * 6.1 * t + 2 * Math.sin(TAU * 1.7 * t))); };
  for (let who = 0; who < crowd; who++) {
    const own = new Rng(who * 71 + 9), apart = who ? own.gauss() * 0.04 : 0, late = who ? own.range(0, 0.12) : 0, pan = who ? own.range(-0.9, 0.9) : 0, g = (COIL * (who ? own.range(0.3, 0.7) : 1)) / Math.sqrt(crowd), gl = g * Math.sqrt(1 - pan), gr = g * Math.sqrt(1 + pan), K = 12, w = midi(o.key + apart) / SR, parts = Array.from({ length: K }, (_, k) => ({ a: (k % 2 && !o.still ? 1 : 0.62) / (k + 1) ** (o.still ? 1.9 : 1.35), p: own.next() * TAU, d: (own.gauss() * 0.35) / SR, beat: own.range(0.2, 0.9), q: own.next() * TAU, now: 0, to: 0 })); let has = 0;
    for (let b = 0; b < n; b += B) {
      const t = b / SR - late, u = clamp(t / secs, 0, 1); has += (alive(t) - has) * 0.08; const env = smooth(0, 0.2, t) * (1 - smooth(secs - 0.05, secs + 0.5, t)) * has, open = o.still ? 0.8 : 0.35 + 0.5 * Math.sin(Math.PI * u);
      parts.forEach((x, k) => { x.to = env * x.a * (k < 3 ? 1 : open) * (0.75 + 0.25 * Math.sin(TAU * x.beat * t + x.q)); });
      for (let i = b; i < Math.min(n, b + B); i++) { let y = 0; for (let k = 0; k < K; k++) { const x = parts[k]; x.now += (x.to - x.now) * 0.03; y += x.now * Math.sin(TAU * (w * (k + 1) + x.d) * i + x.p); } if (o.still) y += 0.8 * parts[0].now * Math.sin(Math.PI * w * i); c.ch[0][i] += y * gl; c.ch[1][i] += y * gr; }
    }
  }
  if (!o.still) {
    const NOTES = TUNES[r.int(TUNES.length)];
    const notes: Array<[t: number, m: number]> = []; for (const p of o.text.matchAll(/[^.?!:]+[.?!:]*/g)) { const a = (p.index ?? 0) / SPEAK, d = p[0].length / SPEAK; if (d > 1) notes.push([a, NOTES[0]], [a + d * 0.4, NOTES[1]], [a + d * 0.72, p[0].includes('?') ? ASKS : NOTES[2]]); else notes.push([a, NOTES[1]], [a + d * 0.5, p[0].includes('?') ? ASKS : NOTES[2]]); }
    notes.forEach(([t0, m], q) => {
      const end = notes[q + 1]?.[0] ?? secs, f = midi(o.key + m), i0 = Math.floor(t0 * SR), len = Math.min(n - i0, Math.ceil((end - t0 + 0.9) * SR)), breath = new Svf().set(f, 24, SR), parts = [[1, 0.5], [1.0035, 0.32], [2.002, 0.13], [3.01, 0.05], [4.03, 0.016]].map(([k, a]) => ({ w: (TAU * f * k) / SR, a, p: r.next() * TAU, flick: 1 })); let has = 0;
      for (let i = 0; i < len; i++) {
        const t = i / SR; if ((i & 63) === 0) { has += (alive(t0 + t) - has) * 0.15; for (const x of parts) x.flick += (1 + 0.35 * r.gauss() * 4 - x.flick) * 0.012; }
        const env = has * smooth(0, OVER, t) * (1 - smooth(end - t0, end - t0 + (q === notes.length - 1 ? 0.85 : OVER * 1.4), t)); if (env === 0 && t > 0.3) break; let y = 0; for (const x of parts) { x.p += x.w; y += x.a * x.flick * Math.sin(x.p); }
        y = env * (y + WET * breath.run(r.gauss()).bp); c.ch[0][i0 + i] += y * 0.5; c.ch[1][i0 + i] += y * 0.5;
      }
    });
  }
  // the pencil: a word is a few strokes, a space is a breath
  if (o.pencil) for (const w of o.text.matchAll(/[^\s]+/g)) scribble(c, r, (w.index ?? 0) / SPEAK + 0.01, w[0].length / SPEAK, 0.42 * o.pencil);
  return edges(roomy(c, r, 0.7, 0.2), 0.002, 0.3);
}
/** The room it is said in: secs = how long it answers, wet = how much of what one hears is answer. */
function roomy(c: Clip, r: Rng, secs: number, wet: number): Clip {
  const h = tail(c.sr, secs, r, (f) => lerp(secs, secs * 0.4, smooth(400, 3200, f)), (f) => 1 / (1 + (f / 1800) ** 2) / (1 + (140 / f) ** 2), { rise: (t) => smooth(0.008, 0.026, t) }); let p = 0; for (const v of h.ch[0]) p += v * v;
  for (const e of [0, 1]) { const y = overlap(c.ch[e], h.ch[e]), k = wet / (1 - wet) / Math.sqrt(p) * 0.9; for (let i = 0; i < y.length; i++) c.ch[e][i] += y[i] * k; }
  return c;
}

/** What makes a somebody of it. Not calculated: tried, some hundred times, until ears took it for a person. Seconds; semitones; Hz. */
const RISE = 0.0067, FALL = 0.017, GLIDE = 0.043, WANDER = 0.35, BUMP = 4.9, DIP = 1, SLIDE = 7, BW = 34, BW2 = 58, TILT = 0.5, SOFT = 3360, SHIMMER = 0.035, JITTER = 0.003, BREATH = 0.155, HISS = 0.39;
/** Somebody. */
export function speech(o: Speech): Clip {
  if (!o.mouth) return hum(o);
  const say = read(o), end = say.length ? say[say.length - 1].t : 0, c = mono(SR, end + 0.95), out = c.ch[0], n = out.length, r = new Rng(say.length * 7 + 5), size = o.size ?? 1, top = o.wall ? 3400 : 6200, B = 32, lips = mouth(o.text, say, o.at ? 0.62 : 0.355), tilt = o.at ? 0.3 : TILT, open = o.at ? 5200 : SOFT;
  const K = 44, amp = new Float32Array(K), dA = new Float32Array(K), late = new Float32Array(K), dL = new Float32Array(K), near = (secs: number): number => 1 - Math.exp(-B / SR / secs), breathes = new Svf(), hisses = new Svf(), now: Shape = [0, 0, 1500, 450, 1400, 2400];
  let i1 = -1, l1 = -1, f = say[0] ? midi(o.key + say[0].st) : 220, wander = 0, slow = 0, ph = 0, breath = 0, hiss = 0;
  for (let b = 0; b < n; b += B) {
    const t = b / SR; while (i1 + 1 < say.length && say[i1 + 1].t <= t) i1++; while (l1 + 1 < lips.length && lips[l1 + 1][0] <= t + 0.01) l1++;
    const s = say[Math.max(0, i1)], u = t - s.t, want = l1 < 0 ? now : lips[l1][1], shake = r.gauss();
    for (let q = 0; q < 6; q++) now[q] += ((q > 2 ? want[q] * size : want[q]) - now[q]) * near(q === 0 ? (want[0] > now[0] ? RISE : s.last && u > 0.1 ? 0.045 : FALL) : q === 1 ? 0.007 : 0.02);
    // the tune of a sentence: it sinks, leaps on what matters, dips where the mouth closes, falls away at the end; and it is never quite still
    wander += (r.gauss() - wander) * 0.03; slow += (r.gauss() * 0.5 - slow) * 0.004;
    f += (midi(o.key + s.st + WANDER * wander + 2 * slow + (o.tune ? 0.6 : s.loud > 0.85 ? BUMP : 0.3) * Math.sin(Math.PI * clamp(u / 0.2, 0, 1)) - DIP * (1 - smooth(0, 0.6, now[0])) - (s.last ? (o.tune ? 0.8 : SLIDE) * smooth(0.08, 0.34, u) : 0)) - f) * near(GLIDE);
    const [e, h, at, F1, F2, F3] = now;
    for (let k = 1; k <= K; k++) {
      const x = f * k; let a = 0, q = 0;
      if (x < top) {
        // the throat and the mouth: five resonances one after the other, each a little late as resonances are (without that it buzzes); who speaks softly has little above them
        let re = 1, im = 0; for (const [at, wide] of [[F1, BW + 0.03 * F1], [F2, BW2 + 0.02 * F2], [F3, 150], [3500 * size, 220], [4500 * size, 300]]) { const d = 1 - (x / at) ** 2, w = (wide * x) / at ** 2, z = d * d + w * w, a2 = (re * d + im * w) / z; im = (im * d - re * w) / z; re = a2; }
        const y = ((e * (1 + SHIMMER * shake) * 0.5) / k ** tilt) / (1 + (x / open) ** 2); a = y * re; q = y * im;
      }
      dA[k - 1] = (a - amp[k - 1]) / B; dL[k - 1] = (q - late[k - 1]) / B;
    }
    breathes.set(clamp(F2, 100, 9000), 1.2, SR); hisses.set(clamp(at, 200, 9000), 0.9, SR);
    const dB = (e * BREATH - breath) / B, dH = (h * HISS - hiss) / B, w = (TAU * f * (1 + JITTER * shake)) / SR;
    for (let i = b; i < Math.min(n, b + B); i++) {
      ph += w; breath += dB; hiss += dH;
      // sin(k x) and cos(k x) one after the other, without asking for a sine each time
      const c1 = 2 * Math.cos(ph); let a0 = 0, a1 = Math.sin(ph), d0 = 1, d1 = c1 / 2, y = 0;
      for (let k = 0; k < K; k++) { y += (amp[k] += dA[k]) * a1 + (late[k] += dL[k]) * d1; const a2 = c1 * a1 - a0; a0 = a1; a1 = a2; const d2 = c1 * d1 - d0; d0 = d1; d1 = d2; if (f * (k + 2) > top) break; }
      const x = r.gauss(); out[i] = y + breathes.run(x).bp * breath * (1 - 0.6 * Math.cos(ph)) + hisses.run(x).bp * hiss;
    }
  }
  if (o.far) { eq(out, SR, 'hp', 260, 0.7); eq(out, SR, 'lp', 3200, 0.6); return edges(roomy({ sr: SR, ch: [out, out.slice()] }, r, 1.1, 0.36), 0.0005, 0.25); }
  if (!o.wall) return edges(c, 0.0005, 0.25);
  // a brick wall lets the chest through, not the lips; and the other room has its own two or three notes
  eq(out, SR, 'lp', 520, 0.6); eq(out, SR, 'lp', 760, 0.6); eq(out, SR, 'hp', 95, 0.7); for (const [f, q, g] of [[148, 5, 4], [231, 6, 3.5], [372, 6, 2.5]]) eq(out, SR, 'peak', f, q, g);
  return edges(roomy({ sr: SR, ch: [out, out.slice()] }, r, 0.5, 0.3), 0.0005, 0.25);
}

/** Every press goes one stair higher than the last one, on one finger more. */
const RUNS = [[57, 61, 64], [57, 61, 64, 69], [59, 64, 66, 69, 73], [57, 61, 64, 69, 73, 76]];
/**
 * What the button answers. Wood, felt and wire, nothing that rings by itself: a sheet draws in its breath, a felt mallet falls, a few notes run up
 * the stairs, faster and faster, and at the top something soft closes. n = how many times one has let it: first three notes, small, close and in
 * the middle; every time a note more, a voice more below, wider, and a larger room that answers. cold: the bare thing, a dry key and the notes as
 * if by ruler, no breath, no room; from 4 on it is only the end of it, duller every time.
 */
export function reward(n: number, cold: boolean): Clip {
  const again = Math.max(0, n - 3), k = Math.min(n, 3), secs = again ? 1.3 : 2.7, sr = 48000, r = new Rng(41 + n), c = stereo(sr, secs), strings = new Float32Array(c.ch[0].length), t0 = cold ? 0.03 : 0.1, run = again ? RUNS[3].slice(3) : RUNS[k], last = run.length - 1;
  const play = (t: number, m: number, v: number, hold: number, seed: number): void => { const s = strike({ m, v, hand: cold ? 0.03 : 0.85, hold, seed: 9100 + seed }), q = s.sr / sr, y = s.ch[0], i0 = Math.floor(t * sr); for (let i = 0; i < y.length / q - 1 && i0 + i < strings.length; i++) { const p = i * q, j = Math.floor(p); strings[i0 + i] += y[j] + ((y[j + 1] ?? 0) - y[j]) * (p - j); } };
  let t = t0; run.forEach((m, i) => { play(t, m, (cold ? 0.56 : [0.5, 0.42, 0.55, 0.47, 0.6, 0.5][i] * r.range(0.92, 1.08)) + (i === last ? 0.14 : 0), i === last ? 2.2 : 1.1 + 0.2 * i, i + k * 10); if (i < last) t += cold ? 0.045 : lerp(0.066, 0.036, i / Math.max(1, last - 1)) * r.range(0.84, 1.2); }); const top = t;
  // below: at first nothing; then the octave, the fifth in it, and the lowest A of the house
  if (k > 0 && !again) play(top - 0.004, 45, 0.36 + 0.07 * k, 2.2, 6 + k * 10); if (k > 1 && !again) play(top + 0.004, 52, 0.42, 2.2, 7 + k * 10); if (k > 2 && !again) play(top + 0.002, 33, 0.62, 2.4, 8 + k * 10);
  const box = wood(sr); for (const e of [0, 1]) { const y = overlap(strings, box.ch[e]); for (let i = 0; i < y.length; i++) c.ch[e][i] += y[i]; }
  let e0 = 0; for (const x of c.ch) for (const v of x) e0 = Math.max(e0, Math.abs(v)); for (const x of c.ch) for (let i = 0; i < x.length; i++) x[i] *= 0.8 / e0;
  const dry = stereo(sr, secs);
  if (cold) { snap(dry, r, 0, 1.4, 2600, 1.1); hit(dry, r, 0.0003, [[1480, 0.005, 0.5], [2730, 0.003, 0.4], [4420, 0.002, 0.25]], 0.9, 0.05); thud(dry, r, 0, 190, 0.35, 9); }
  else { air(dry, r, { at: 0, dur: 0.1, amp: (u) => (0.3 + 0.06 * k) * u ** 1.6 * (1 - smooth(0.9, 1, u)), f: (u) => 700 + 2100 * u, q: 0.8, rough: 0.3 }); crinkle(dry, r, { at: 0.02, dur: 0.075, rate: (u) => 300 + 1400 * u, f: () => 2300, amp: (u) => 0.1 * u, heavy: 2.4, spread: 0.6 }); snap(dry, r, t0, 2.6, 1500, 0.3); }
  // felt on wood, and what closes under it when the last stair is reached: a little box at first, then a chest, then a door
  thud(dry, r, t0, 146, cold ? 0.35 : 0.45, 16); thud(dry, r, top, 118 - 14 * k, 0.45 + 0.17 * k, 24 + 9 * k); hit(dry, r, top, [[187, 0.05, 0.4], [294, 0.035, 0.3], [452, 0.02, 0.15]], 0.55, 1.6, 0, 0.06);
  // wire: the last note once more, far above and hardly there
  if (!again) for (const [d, m, g] of [[0.018, run[last] + 12, 0.028 + 0.009 * k], [0.046, run[last] + 19, 0.01 * k]]) hit(c, r, top + d, [[midi(m), 0.5, 0.6], [midi(m) * 2.01, 0.2, 0.15]], g, 0.5, 0.2, 0.2);
  const wet = tail(sr, 0.8 + 0.55 * k, r, (f) => lerp(1 + 0.55 * k, 0.6 + 0.25 * k, smooth(500, 5000, f)), (f) => 1 / (1 + (f / 3400) ** 2) / (1 + (200 / f) ** 2), { rise: (x) => smooth(0.012, 0.03, x) }); let p = 0; for (const v of wet.ch[0]) p += v * v;
  for (const e of [0, 1]) { for (let i = 0; i < dry.ch[e].length; i++) c.ch[e][i] += dry.ch[e][i]; if (cold) { if (again) eq(c.ch[e], sr, 'lp', 4200 * 0.76 ** again, 0.7); continue; } const y = overlap(c.ch[e], wet.ch[e]), g = (0.2 + 0.09 * k) / Math.sqrt(p); for (let i = 0; i < y.length; i++) c.ch[e][i] += y[i] * g; }
  // as wide as one has let it become
  const wide = cold ? 0.5 : [0.35, 0.7, 1.05, 1.4][k], [a, b] = c.ch; for (let i = 0; i < a.length; i++) { const m = (a[i] + b[i]) / 2, s = ((a[i] - b[i]) / 2) * wide; a[i] = m + s; b[i] = m - s; }
  return edges(c, 0.0001, again ? 0.4 : 0.7);
}
