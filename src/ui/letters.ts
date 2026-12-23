/**
 * The alphabet of the piece. No font file: every letter is a skeleton of a few strokes, the way an architect letters a model by
 * hand, and src/ui/pen.ts draws it - with a pencil in 2026, flawless in 2048. The same skeleton all the time; only the hand leaves it.
 *
 * Units: 1000 = the size of the letters, baseline y = 0, up is positive. x-height 490, capitals and figures 690, ascenders 740, descenders -226.
 * The strokes, in the order in which one writes them:
 *   M x y  begin a stroke      L x y  straight      C a b c d x y  curve      D x y  a dot
 *   h x y  a quarter of an ellipse that sets out horizontally and arrives vertically      v x y  the other way round
 */
import { clamp } from '../math';

export interface Stroke { /** x, y in turn */ pts: number[]; len: number; dot: boolean; /** goes on from the stroke before without lifting the pencil */ on: boolean }
export interface Glyph { strokes: Stroke[]; x0: number; x1: number; y0: number; y1: number; /** per level: how far the ink reaches to the left and to the right */ left: number[]; right: number[] }

const S: Record<string, string> = {
  a: 'M404 245v212 496h20 245v212 -6h404 245 M404 490L404 0',
  b: 'M60 740L60 0 M60 245v252 496h444 245v252 -6h60 245',
  c: 'M396 402C358 462 300 496 228 496h20 245v228 -6C302 -6 362 28 400 90',
  d: 'M404 245v212 496h20 245v212 -6h404 245 M404 740L404 0',
  e: 'M24 252L424 252v226 496h20 245v234 -6C308 -6 366 26 402 86',
  f: 'M322 724C300 737 278 742 256 742C178 742 138 694 138 604L138 0 M22 490L292 490',
  g: 'M404 245v212 496h20 245v212 -6h404 245 M404 490L404 -46C404 -164 334 -226 220 -226C146 -226 92 -202 54 -154',
  h: 'M60 740L60 0 M60 318C78 426 142 496 234 496C340 496 398 430 398 318L398 0',
  ı: 'M60 490L60 0',
  j: 'M118 490L118 -92C118 -180 72 -226 -4 -226C-22 -226 -38 -223 -54 -217 M118 666D118 666',
  k: 'M60 740L60 0 M362 490L60 192 M172 302L386 0',
  l: 'M60 740L60 116C60 38 96 -4 156 -4C170 -4 182 -2 194 3',
  m: 'M60 490L60 0 M60 330C76 432 128 496 206 496C294 496 342 436 342 326L342 0 M342 330C358 432 410 496 488 496C576 496 624 436 624 326L624 0',
  n: 'M60 490L60 0 M60 318C78 426 142 496 234 496C340 496 398 430 398 318L398 0',
  o: 'M228 496h20 245v228 -6h436 245v228 496',
  p: 'M60 490L60 -226 M60 245v252 496h444 245v252 -6h60 245',
  q: 'M404 245v212 496h20 245v212 -6h404 245 M404 490L404 -226',
  r: 'M60 490L60 0 M60 300C78 416 142 494 226 494C250 494 270 490 290 481',
  s: 'M344 412C312 468 260 496 194 496C108 496 48 450 48 376C48 292 122 268 198 248C280 226 358 200 358 118C358 42 290 -6 196 -6C116 -6 58 24 24 84',
  t: 'M138 650L138 120C138 38 176 -4 242 -4C262 -4 280 0 296 7 M20 490L284 490',
  u: 'M60 490L60 172C60 60 118 -6 224 -6C316 -6 380 64 398 172 M398 490L398 0',
  v: 'M14 490L204 0L394 490',
  w: 'M12 490L166 0L320 490L474 0L628 490',
  x: 'M26 490L374 0 M374 490L26 0',
  y: 'M14 490L208 4 M402 490L120 -226',
  z: 'M36 490L364 490L24 0L380 0',
  A: 'M268 690L16 0 M268 690L520 0 M100 226L436 226',
  B: 'M70 690L70 0 M70 690L236 690C344 690 406 628 406 532C406 436 344 372 236 372L70 372 M236 372C372 372 448 304 448 188C448 70 372 0 236 0L70 0',
  C: 'M540 574C488 654 412 698 322 698h28 345v322 -8C414 -8 492 38 544 118',
  D: 'M70 690L70 0 M70 690L214 690C410 690 530 560 530 345C530 130 410 0 214 0L70 0',
  E: 'M430 690L70 690L70 0L442 0 M70 362L380 362',
  F: 'M424 690L70 690L70 0 M70 350L370 350',
  G: 'M540 578C488 656 412 698 322 698h28 345v322 -8C426 -8 506 40 554 122L554 316L352 316',
  H: 'M70 690L70 0 M512 690L512 0 M70 360L512 360',
  I: 'M124 690L124 0 M24 690L224 690 M24 0L224 0',
  J: 'M300 690L300 178C300 54 240 -8 150 -8C92 -8 46 18 18 68',
  K: 'M70 690L70 0 M464 690L70 268 M208 416L492 0',
  L: 'M70 690L70 0L420 0',
  M: 'M70 0L70 690L334 150L598 690L598 0',
  N: 'M70 0L70 690L514 0L514 690',
  O: 'M318 698h28 345v318 -8h608 345v318 698',
  P: 'M70 690L70 0 M70 690L240 690C364 690 436 616 436 506C436 396 364 322 240 322L70 322',
  Q: 'M318 698h28 345v318 -8h608 345v318 698 M396 160L596 -58',
  R: 'M70 690L70 0 M70 690L240 690C364 690 436 616 436 508C436 400 364 328 240 328L70 328 M246 328L462 0',
  S: 'M446 590C408 660 342 698 256 698C146 698 66 636 66 534C66 420 158 384 256 356C362 326 470 292 470 172C470 62 376 -8 254 -8C150 -8 72 36 28 122',
  T: 'M16 690L500 690 M258 690L258 0',
  U: 'M66 690L66 238C66 78 146 -8 282 -8C418 -8 498 78 498 238L498 690',
  V: 'M12 690L262 0L512 690',
  W: 'M12 690L206 0L402 690L598 0L792 690',
  X: 'M22 690L474 0 M474 690L22 0',
  Y: 'M12 690L250 322 M488 690L250 322L250 0',
  Z: 'M36 690L464 690L24 0L482 0',
  0: 'M234 698h26 345v234 -8h442 345v234 698',
  1: 'M52 548L206 690L206 0',
  2: 'M44 526C52 636 124 698 222 698C326 698 396 634 396 536C396 400 262 290 36 0L418 0',
  3: 'M48 596C84 662 142 698 212 698C314 698 382 638 382 540C382 440 312 378 196 376 M196 376C326 376 410 310 410 192C410 70 324 -8 204 -8C118 -8 54 34 22 112',
  4: 'M322 690L22 212L444 212 M322 690L322 0',
  5: 'M386 690L112 690L76 372C116 410 164 430 222 430C344 430 424 346 424 216C424 78 332 -8 204 -8C122 -8 60 26 22 96',
  6: 'M344 690C196 606 40 430 40 212 M40 212v234 -8h428 208v234 420h40 212',
  7: 'M28 690L416 690L148 0',
  8: 'M234 380C126 406 62 460 62 544C62 638 132 698 234 698C336 698 406 638 406 544C406 460 342 406 234 380C108 350 30 286 30 184C30 68 112 -8 234 -8C356 -8 438 68 438 184C438 286 360 350 234 380',
  9: 'M428 478v234 698h40 482v234 270h428 478 M428 478C428 260 272 84 124 0',
  '.': 'M40 8D40 8', ',': 'M62 14C66 -26 52 -72 18 -108', ':': 'M40 8D40 8 M40 372D40 372', ';': 'M62 372D62 372 M62 14C66 -26 52 -72 18 -108', '…': 'M40 8D40 8 M200 8D200 8 M360 8D360 8', '·': 'M40 250D40 250',
  '?': 'M30 560C46 648 112 698 198 698C298 698 366 640 366 548C366 408 200 392 200 204 M200 8D200 8', '!': 'M44 690L44 204 M44 8D44 8',
  '¿': 'M370 -78C354 -166 288 -216 202 -216C102 -216 34 -158 34 -66C34 74 200 90 200 278 M200 474D200 474', '¡': 'M44 -208L44 278 M44 474D44 474',
  '’': 'M62 736C66 694 52 650 20 616', '‘': 'M20 616C16 658 30 702 62 736', '“': 'M20 616C16 658 30 702 62 736 M136 616C132 658 146 702 178 736', '”': 'M62 736C66 694 52 650 20 616 M178 736C182 694 168 650 136 616',
  '"': 'M30 720L30 580 M130 720L130 580', '-': 'M30 246L250 246', '–': 'M30 246L450 246', '—': 'M30 246L720 246', '+': 'M30 330L430 330 M230 530L230 130', '=': 'M30 400L430 400 M30 250L430 250',
  '/': 'M320 760L20 -90', '(': 'M196 780C70 620 40 470 40 330C40 190 70 40 196 -120', ')': 'M20 780C146 620 176 470 176 330C176 190 146 40 20 -120',
  '%': 'M480 690L80 0 M140 690C66 690 20 630 20 540C20 450 66 390 140 390C214 390 260 450 260 540C260 630 214 690 140 690 M420 300C346 300 300 240 300 150C300 60 346 0 420 0C494 0 540 60 540 150C540 240 494 300 420 300',
  '&': 'M560 0L176 452C132 504 116 536 116 578C116 650 164 698 236 698C306 698 352 654 352 588C352 506 282 456 190 394C96 330 40 276 40 178C40 62 118 -8 236 -8C380 -8 484 104 510 296',
  '@': 'M520 245v340 420h180 230v340 60h520 245L520 160C520 90 560 60 610 60C690 60 740 140 740 270C740 500 580 660 380 660C160 660 20 490 20 270C20 30 170 -130 400 -130C500 -130 590 -100 650 -50',
  '×': 'M50 480L390 120 M390 480L50 120', '←': 'M430 250L30 250 M190 410L30 250L190 90', '→': 'M30 250L430 250 M270 410L430 250L270 90',
};
/** Marks, drawn round x = 0 for small letters. Capitals lift them by 200. */
const MARK: Record<string, string> = {
  acute: 'M-34 588L54 716', grave: 'M34 588L-54 716', circumflex: 'M-96 598L0 704 M0 704L96 598', dieresis: 'M-92 664D-92 664 M92 664D92 664', dot: 'M0 666D0 666',
  breve: 'M-104 706C-88 632 -52 594 0 594C52 594 88 632 104 706', tilde: 'M-122 606C-100 656 -72 676 -42 676C-4 676 6 622 44 622C74 622 100 642 122 692',
  cedilla: 'M6 -6L-8 -66C48 -62 76 -88 72 -128C68 -170 18 -190 -44 -174',
};
/** Letters with marks: the letter, the mark, where its middle is. */
const MADE: Record<string, [string, string, number]> = {
  i: ['ı', 'dot', 60], í: ['ı', 'acute', 60], î: ['ı', 'circumflex', 60], á: ['a', 'acute', 216], â: ['a', 'circumflex', 216], é: ['e', 'acute', 226], ê: ['e', 'circumflex', 226], ó: ['o', 'acute', 228], ô: ['o', 'circumflex', 228], ú: ['u', 'acute', 229], û: ['u', 'circumflex', 229],
  ö: ['o', 'dieresis', 228], ü: ['u', 'dieresis', 229], ğ: ['g', 'breve', 216], ñ: ['n', 'tilde', 232], ç: ['c', 'cedilla', 230], ş: ['s', 'cedilla', 194],
  İ: ['I', 'dot', 124], Í: ['I', 'acute', 124], Î: ['I', 'circumflex', 124], Á: ['A', 'acute', 268], Â: ['A', 'circumflex', 268], É: ['E', 'acute', 250], Ó: ['O', 'acute', 318], Ú: ['U', 'acute', 282], Û: ['U', 'circumflex', 282], Ö: ['O', 'dieresis', 318], Ü: ['U', 'dieresis', 282],
  Ğ: ['G', 'breve', 318], Ñ: ['N', 'tilde', 292], Ç: ['C', 'cedilla', 324], Ş: ['S', 'cedilla', 254],
};
const SAME: Record<string, string> = { "'": '’', '\u00a0': ' ' };
/** All letters there are (specimen). */
export const ALL = [...Object.keys(S), ...Object.keys(MADE)];

/* ---------- from the skeleton to points ---------- */
const STEP = 17, K = 0.575; // K: a little squarer than an ellipse (0.5523)
function strokes(d: string, dx = 0, dy = 0): Stroke[] {
  const all: Stroke[] = []; let x = 0, y = 0, cur: number[] = [], on = false, dir: [number, number] | null = null;
  const end = (): void => { if (cur.length > 2) all.push({ pts: cur, len: 0, dot: false, on }); };
  const begin = (joined: boolean): void => { end(); cur = [x, y]; on = joined; dir = null; };
  /** A sharp corner ends the stroke and begins the next one there: two round ends make a clean corner. */
  const turn = (ax: number, ay: number): void => { const l = Math.hypot(ax, ay) || 1; if (dir && dir[0] * ax / l + dir[1] * ay / l < 0.86) begin(true); };
  const curve = (a: number, b: number, c: number, e: number, X: number, Y: number): void => {
    turn(a - x || c - x, b - y || e - y);
    const l = Math.hypot(a - x, b - y) + Math.hypot(c - a, e - b) + Math.hypot(X - c, Y - e), n = Math.max(3, Math.round(l / STEP)), x0 = x, y0 = y;
    for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; cur.push(u * u * u * x0 + 3 * u * u * t * a + 3 * u * t * t * c + t * t * t * X, u * u * u * y0 + 3 * u * u * t * b + 3 * u * t * t * e + t * t * t * Y); }
    const q = Math.hypot(X - c, Y - e) || 1; dir = [(X - c) / q, (Y - e) / q]; x = X; y = Y;
  };
  for (const [, op, args] of d.matchAll(/([MLChvD])([^MLChvD]*)/g)) {
    const n = (args.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number).map((v, i) => v + (i % 2 ? dy : dx)), X = n[n.length - 2], Y = n[n.length - 1];
    if (op === 'M') { x = X; y = Y; begin(false); }
    else if (op === 'D') { cur = []; all.push({ pts: [X, Y], len: 30, dot: true, on: false }); }
    else if (op === 'L') { const l = Math.hypot(X - x, Y - y); turn(X - x, Y - y); const m = Math.max(2, Math.round(l / (STEP * 1.6))), x0 = x, y0 = y; for (let i = 1; i <= m; i++) cur.push(x0 + ((X - x0) * i) / m, y0 + ((Y - y0) * i) / m); dir = [(X - x) / l, (Y - y) / l]; x = X; y = Y; }
    else if (op === 'C') curve(n[0], n[1], n[2], n[3], X, Y);
    else if (op === 'h') curve(x + (X - x) * K, y, X, Y + (y - Y) * (1 - K), X, Y);
    else curve(x, y + (Y - y) * K, X + (x - X) * (1 - K), Y, X, Y);
  }
  end();
  for (const s of all) if (!s.dot) { let l = 0; for (let i = 2; i < s.pts.length; i += 2) l += Math.hypot(s.pts[i] - s.pts[i - 2], s.pts[i + 1] - s.pts[i - 1]); s.len = l; }
  return all;
}

const LOW = -240, LEVEL = 35, LEVELS = 32, cache = new Map<string, Glyph>();
export function glyph(ch: string): Glyph {
  ch = SAME[ch] ?? ch; let g = cache.get(ch); if (g) return g;
  const made = MADE[ch], list = made ? [...strokes(S[made[0]]), ...strokes(MARK[made[1]], made[2], made[1] !== 'cedilla' && made[0] !== 'ı' && made[0] === made[0].toUpperCase() ? 200 : 0)] : strokes(S[ch] ?? S['?']);
  const left = Array<number>(LEVELS).fill(1e9), right = Array<number>(LEVELS).fill(-1e9); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  // spacing looks at the letter itself; what sits on top of it or hangs below only must not touch
  for (const s of list) for (let i = 0; i < s.pts.length; i += 2) {
    const x = s.pts[i], y = s.pts[i + 1], r = s.dot ? 40 : 30; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    for (let k = Math.max(0, Math.floor((y - r - LOW) / LEVEL)); k <= Math.min(LEVELS - 1, Math.floor((y + r - LOW) / LEVEL)); k++) { left[k] = Math.min(left[k], x); right[k] = Math.max(right[k], x); }
  }
  g = { strokes: list, x0, x1, y0, y1, left, right }; cache.set(ch, g); return g;
}

/* ---------- spacing: the white between two letters is the same everywhere ---------- */
/** Between two stems (centre to centre); how much of an open side counts; the least distance of ink to ink; what a space adds. */
const WHITE = 204, OPEN = 300, LEAST = 106, SPACE = 236;
const MARKS = new Set([...'.,:;…’‘“”"·!']), pairs = new Map<string, number>();
/** From the origin of a to the origin of b. */
export function advance(a: string, b: string): number {
  a = SAME[a] ?? a; b = SAME[b] ?? b; const key = a + b; let v = pairs.get(key); if (v !== undefined) return v;
  const p = glyph(a), q = glyph(b), lo = Math.max(0, Math.floor((Math.max(p.y0, q.y0, -20) - LOW) / LEVEL)), hi = Math.min(LEVELS - 1, Math.floor((Math.min(p.y1, q.y1, 700) - LOW) / LEVEL));
  const light = MARKS.has(a) || MARKS.has(b), white = light ? WHITE * 0.7 : WHITE;
  // d = distance between the outermost points; find the one that leaves the same white on average
  let d = white;
  if (hi >= lo) {
    let near = -400, far = 500;
    for (let n = 0; n < 24; n++) {
      d = (near + far) / 2; let sum = 0;
      for (let k = lo; k <= hi; k++) { const l = p.right[k] < -1e8 ? OPEN : p.x1 - p.right[k], r = q.left[k] > 1e8 ? OPEN : q.left[k] - q.x0; sum += clamp(d + l + r, 0, OPEN); }
      if (sum / (hi - lo + 1) < white) near = d; else far = d;
    }
    d = Math.max(d, light ? -60 : -110);
  }
  // nothing touches, marks and tails included
  for (let k = 0; k < LEVELS; k++) for (let m = Math.max(0, k - 1); m <= Math.min(LEVELS - 1, k + 1); m++) if (p.right[k] > -1e8 && q.left[m] < 1e8) d = Math.max(d, LEAST - (p.x1 - p.right[k]) - (q.left[m] - q.x0));
  if (a === '.' && b >= '0') d += b > '9' ? 64 : 20; // inside an address the dot has to be seen
  v = p.x1 + d - q.x0; pairs.set(key, v); return v;
}

/* ---------- lines ---------- */
export interface Letter { ch: string; g: Glyph; x: number; row: number; word: number }
export interface Setting { letters: Letter[]; /** width of every row, ink to ink */ rows: number[]; wide: number }
/** Little words that would rather stand with what follows them than at the end of a line. */
const WEAK = new Set('a an the of in i to and do you your my she he who for at bir ve her de da bu el la los las de del en un una y te lo se que al tu su por no me así cómo qué dentro cada sin yıllar elli hep canı años don’t can’t'.split(' '));
/** With these a new thought begins: a row may well end before them. */
const FRESH = new Set(['years', 'yıllar', 'años']);

function widths(word: string): { x: number[]; w: number; x0: number } {
  const x: number[] = [0], c = [...word]; for (let i = 1; i < c.length; i++) x.push(x[i - 1] + advance(c[i - 1], c[i]));
  const x0 = glyph(c[0]).x0; return { x, x0, w: x[x.length - 1] + glyph(c[c.length - 1]).x1 - x0 };
}
/** A space, too, looks at its neighbours. */
const space = (a: string, b: string): number => { const x = a.at(-1)!; return SPACE + Math.max(150, advance(x, b[0]) - glyph(x).x1 + glyph(b[0]).x0); };
const measure = (t: string, track: number): number => { const w = t.split(' ').filter(Boolean); return w.reduce((s, v, i) => { const m = widths(v); return s + m.w + track * (m.x.length - 1) + (i ? space(w[i - 1], v) : 0); }, 0); };
/** Breaks a text into rows that are as even as possible and puts every letter into its place. wide = the most a row may take (units); lines = keep to so many. */
export function compose(text: string, wide: number, align: 'left' | 'center' = 'left', track = 0): Setting {
  const out: Setting = { letters: [], rows: [], wide: 0 }; let word = 0;
  const parts = text.split('\n').flatMap((t) => (measure(t, track) > wide ? t.replace(/([.?!]) /g, '$1\n').split('\n') : [t])); // what needs a second row gets it where a new sentence begins
  for (const part of parts) {
    const words = part.split(' ').filter(Boolean), m = words.map(widths), n = words.length; if (!n) continue;
    const gap = words.map((v, i) => (i ? space(words[i - 1], v) : 0)), w = (i: number, j: number): number => { let s = 0; for (let k = i; k <= j; k++) s += m[k].w + track * (m[k].x.length - 1) + (k > i ? gap[k] : 0); return s; };
    let least = 1; for (let i = 0, j = 0; j < n; j++) if (j > i && w(i, j) > wide) { least++; i = j; }
    let mean = w(0, n - 1) / least, best = Infinity, breaks: number[] = [];
    const search = (i: number, left: number, cost: number, b: number[]): void => {
      if (cost > best + 0.4) return;
      if (left === 1) { const l = w(i, n - 1); if (l > wide && i < n - 1) return; const c = cost + ((l - mean) / mean) ** 2 + (i === n - 1 && n > 2 && words[i].length < 9 ? 0.25 : 0); if (c < best) { best = c; breaks = b; } return; }
      for (let j = i; j <= n - left; j++) { const l = w(i, j); if (l > wide && j > i) break; const e = words[j], weak = WEAK.has(e.toLowerCase()) ? 0.24 : /[,:]$/.test(e) ? -0.08 : FRESH.has(words[j + 1]) ? -0.12 : 0; search(j + 1, left - 1, cost + ((l - mean) / mean) ** 2 + weak, [...b, j + 1]); }
    };
    search(0, least, 0, []);
    if (breaks.some((j) => WEAK.has(words[j - 1].toLowerCase()))) { best += 0.1; mean = w(0, n - 1) / (least + 1); search(0, least + 1, 0.1, []); } // rather one row more than a row that ends in the middle of a thought
    const from = [0, ...breaks], to = [...breaks, n];
    for (const [r, i] of from.entries()) {
      let x = 0; const row = out.rows.length;
      for (let k = i; k < to[r]; k++) { if (k > i) x += gap[k]; [...words[k]].forEach((ch, c) => out.letters.push({ ch, g: glyph(ch), x: x - m[k].x0 + m[k].x[c] + track * c, row, word: word + k })); x += m[k].w + track * (m[k].x.length - 1); }
      out.rows.push(x);
    }
    word += n;
  }
  out.wide = Math.max(...out.rows, 0);
  if (align === 'center') for (const l of out.letters) l.x += (out.wide - out.rows[l.row]) / 2;
  return out;
}
