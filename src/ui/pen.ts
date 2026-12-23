/**
 * The pencil: turns the skeletons of src/ui/letters.ts into outlines for SVG. hand = 1: pressure that comes and goes, letters
 * that lean a little and never stand quite on the line. hand = 0: one even line. In between it straightens out.
 */
import { clamp, lerp } from '../math';
import type { Letter, Stroke } from './letters';

const hash = (n: number): number => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
/** Smooth noise, -1..1. */
const wave = (x: number, seed: number): number => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f), a = hash(i + seed * 57.31), b = hash(i + 1 + seed * 57.31); return (a + (b - a) * u) * 2 - 1; };
const r1 = (v: number): number => Math.round(v * 10) / 10;

export interface Ink { /** 1 pencil .. 0 flawless */ hand: number; /** width of the line, units */ weight: number; /** px per unit */ scale: number }
/** Where a letter stands in the picture (px): the middle it turns around, its angle, its size. */
export interface Stand { x: number; y: number; turn: number; size: number; lean: number; seed: number }

/** How this letter was set down by hand. boil = which of its few drawings. */
export function stand(l: Letter, i: number, x: number, y: number, ink: Ink, boil: number): Stand {
  const s = i * 3.7 + l.word * 1.3 + l.ch.charCodeAt(0) * 0.11, b = s + 100 + boil * 31.7, h = ink.hand, k = 0.22 * h;
  return {
    x: x + (l.x + (hash(s) - 0.5) * 20 * h + (hash(b) - 0.5) * 12 * k) * ink.scale, y: y - ((hash(s + 1) - 0.5) * 30 * h + (hash(b + 1) - 0.5) * 20 * k) * ink.scale,
    turn: ((hash(s + 2) - 0.5) * 0.075 + (hash(b + 2) - 0.5) * 0.05 * 0.4) * h, size: 1 + (hash(s + 3) - 0.5) * 0.07 * h, lean: 0.045 * h, seed: s + boil * 7.1,
  };
}

/** The outline of one stroke, drawn up to the share of its length (1 = all of it). */
export function outline(s: Stroke, at: Stand, ink: Ink, share = 1): string {
  const { scale, hand, weight } = ink, c = Math.cos(at.turn), n = Math.sin(at.turn), k = scale * at.size;
  /** From the skeleton to the picture: leaning, turned round the foot of the letter. */
  const put = (x: number, y: number): [number, number] => { const u = x + y * at.lean, v = y; return [at.x + (u * c + v * n) * k, at.y - (v * c - u * n) * k]; };
  if (s.dot) {
    const [x, y] = put(s.pts[0], s.pts[1]), r = weight * lerp(0.72, 0.76, hand) * scale * (1 + 0.16 * hand * wave(1.5, at.seed)) * Math.min(1, 0.4 + share), e = hand * 0.3; // a dot is a tiny turn of the pencil
    let d = ''; for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, q = r * (1 + e * 0.5 * wave(i * 0.7, at.seed + 3)); d += `${i ? 'L' : 'M'}${r1(x + Math.cos(a) * q * (1 + e * 0.4))} ${r1(y + Math.sin(a) * q)}`; }
    return hand > 0.05 ? d + 'Z' : `M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0Z`;
  }
  const p = s.pts, m = p.length / 2, end = clamp(share, 0, 1) * s.len, X: number[] = [], Y: number[] = [], L: number[] = [];
  let len = 0; const every = clamp(Math.round(1.2 / (17 * k)), 1, 4); // small letters need fewer corners
  for (let i = 0, j = 0; ; j = i, i = Math.min(i + every, m - 1)) {
    let x = p[2 * i], y = p[2 * i + 1]; const step = i ? Math.hypot(x - p[2 * j], y - p[2 * j + 1]) : 0; let last = i === m - 1;
    if (len + step >= end && i) { const t = step ? (end - len) / step : 1; x = p[2 * j] + (x - p[2 * j]) * t; y = p[2 * j + 1] + (y - p[2 * j + 1]) * t; len = end; last = true; } else len += step;
    // the line itself is never quite straight; it sways slowly, a whole letter long
    const w = hand * 11, q = put(x + w * wave(len / 260, at.seed + 5), y + w * wave(len / 260 + 40, at.seed + 9));
    X.push(q[0]); Y.push(q[1]); L.push(len); if (last) break;
  }
  const N = X.length; if (N < 2) return '';
  /** Half the width: firm where the pencil is set down and where it stops, lighter on the way. */
  const half = (i: number): number => {
    const a = L[i], b = s.len - a, press = 0.2 * Math.exp(-a / 45) + 0.1 * Math.exp(-b / 40) - 0.07 + 0.1 * wave(a / 130, at.seed + 21);
    const dx = X[Math.min(i + 1, N - 1)] - X[Math.max(i - 1, 0)], dy = Y[Math.min(i + 1, N - 1)] - Y[Math.max(i - 1, 0)], down = Math.abs(dy) / (Math.hypot(dx, dy) || 1);
    return 0.5 * weight * scale * (1 + hand * (press + 0.07 * (down - 0.5)));
  };
  const l: string[] = [], r: string[] = []; let first = '', tip = '';
  for (let i = 0; i < N; i++) {
    const dx = X[Math.min(i + 1, N - 1)] - X[Math.max(i - 1, 0)], dy = Y[Math.min(i + 1, N - 1)] - Y[Math.max(i - 1, 0)], q = Math.hypot(dx, dy) || 1, h = half(i), nx = (-dy / q) * h, ny = (dx / q) * h;
    l.push(`${r1(X[i] + nx)} ${r1(Y[i] + ny)}`); r.push(`${r1(X[i] - nx)} ${r1(Y[i] - ny)}`);
    if (i === 0) first = `A${r1(h)} ${r1(h)} 0 0 0 ${l[0]}`; if (i === N - 1) tip = `A${r1(h)} ${r1(h)} 0 0 0 ${r[i]}`;
  }
  return `M${l.join('L')}${tip}L${r.reverse().join('L')}${first}Z`;
}
