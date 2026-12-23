/**
 * The button. Four times it is the same scrap of paper in the same place, 'Continue' is written on it, and it feels good to press.
 * The fifth time it is a piece of the crowd's cardboard with 'Stop' on it in red: it has to be held, it trembles, it slips, it turns over in the air,
 * and its back is flawless porcelain that jumps away from you and is pressed without you. From then on it always is. Who does all that can be seen: it hangs on the red cord of the lamp.
 */
import { type Beat, type Frame } from '../contracts';
import { type Director, type Why } from '../director';
import { clamp, lerp, mix3, rng, smooth, type Vec3 } from '../math';
import { Ease, inOut, out } from './ease';
import { compose, type Stroke } from './letters';
import { outline, type Ink } from './pen';
import type { Place } from './place';
import { RED, Thread, type Pull, type Spot } from './thread';
import { tooth, Words } from './words';

const NS = 'http://www.w3.org/2000/svg', M = 44; // M: room around the card for its corners and its light
const rgb = (c: Vec3): string => `rgb(${c.map((v) => Math.round(v)).join(' ')})`, hex = (s: string): Vec3 => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)) as Vec3;
const part = <K extends keyof SVGElementTagNameMap>(tag: K, root: Element, set: Record<string, string> = {}): SVGElementTagNameMap[K] => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(set)) e.setAttribute(k, v); root.append(e); return e; };
const hash = (n: number): number => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

type Look = 'go' | 'stop' | 'white';
/** What a card is made of. made: 1 = cut and drawn by hand .. 0 = porcelain; line = the ring, pen = the word (thickness, units), big = the word against the story's letters; torn: which sides (1 = right, 3 = left). */
interface Kind { made: number; card: string; low: string; edge: string; ink: string; ring: string; line: number; pen: number; big: number; torn: number[] }
const KIND: Record<Look, Kind> = {
  go: { made: 0.94, card: '#E9D7B4', low: '#BB9D70', edge: '#F9EDD3', ink: '#40352B', ring: '#4A4038', line: 84, pen: 80, big: 1.14, torn: [1] },
  stop: { made: 1, card: '#D2AC78', low: '#A98250', edge: '#F2DDB8', ink: '#8E1609', ring: '#A51A0B', line: 128, pen: 138, big: 1.5, torn: [1, 3] },
  white: { made: 0, card: '#F5F6F6', low: '#B6C0CC', edge: '#FFFFFF', ink: '#2F3338', ring: '#7F8B96', line: 40, pen: 72, big: 1.14, torn: [] },
};

/** The outline of the scrap: four cuts that are not quite straight, corners not quite square; some sides were torn, there the paler fibres show. */
function scrap(w: number, h: number, made: number, seed: number, rough: number[] = []): { body: string; torn: string } {
  const r = rng(seed), j = (a: number): number => (r() - 0.5) * 2 * a * made, corner: [number, number][] = [[j(6), j(5)], [w + j(6), j(5)], [w + j(5), h + j(4)], [j(6), h + j(4)]];
  if (made < 0.35) { const c = lerp(h * 0.27, h * 0.1, made / 0.35), k = c * 0.44; return { torn: '', body: `M${c} 0H${w - c}C${w - k} 0 ${w} ${k} ${w} ${c}V${h - c}C${w} ${h - k} ${w - k} ${h} ${w - c} ${h}H${c}C${k} ${h} 0 ${h - k} 0 ${h - c}V${c}C0 ${k} ${k} 0 ${c} 0Z` }; }
  const pts: string[] = [], torn: string[] = [], at = (x: number, y: number): string => `${x.toFixed(1)} ${y.toFixed(1)}`;
  for (let s = 0; s < 4; s++) {
    const [ax, ay] = corner[s], [bx, by] = corner[(s + 1) % 4], tear = rough.includes(s), n = tear ? 26 : 4, len = Math.hypot(bx - ax, by - ay), nx = (by - ay) / len, ny = -(bx - ax) / len, side: string[] = [], inner: string[] = []; let sway = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n; sway = tear ? sway * 0.7 + j(2.4) : j(1.1); const o = i ? sway : 0, x = lerp(ax, bx, t) + nx * o, y = lerp(ay, by, t) + ny * o; pts.push(at(x, y));
      if (tear) { const d = 3.2 + r() * 4; side.push(at(x, y)); inner.push(at(x - nx * d, y - ny * d)); }
    }
    if (tear) torn.push(`M${side.join('L')}L${at(bx, by)}L${at(bx - nx * 4, by - ny * 4)}L${inner.reverse().join('L')}Z`);
  }
  return { body: `M${pts.join('L')}Z`, torn: torn.join('') };
}
/** Fibres and specks of cheap card, darker and lighter than the card itself. */
let grain = '';
export function fibres(): string {
  if (grain) return grain;
  const n = 220, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true })!, r = rng(83); // (kept away from the graphics card: it is busy, and reading back would wait for it)
  for (let i = 0; i < 5200; i++) { const v = r(); g.fillStyle = v < 0.5 ? `rgb(70 48 26 / ${(0.03 + r() * 0.07).toFixed(3)})` : `rgb(255 248 230 / ${(0.03 + r() * 0.08).toFixed(3)})`; g.fillRect(r() * n, r() * n, 0.7 + r() * 1.3, 0.7 + r() * 0.8); }
  g.lineCap = 'round'; for (let i = 0; i < 190; i++) { const x = r() * n, y = r() * n, a = r() * 6.28, l = 3 + r() * 11; g.strokeStyle = r() < 0.55 ? `rgb(80 56 30 / ${(0.05 + r() * 0.1).toFixed(3)})` : `rgb(255 250 236 / ${(0.08 + r() * 0.14).toFixed(3)})`; g.lineWidth = 0.5 + r() * 0.5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (r() - 0.5) * 4, y + Math.sin(a) * l * 0.5 + (r() - 0.5) * 4, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  return (grain = c.toDataURL());
}
/** One turn of the pencil around a word. It begins at the upper left, goes over the top, and by hand it runs past its beginning. */
function oval(w: number, h: number, made: number, seed: number, scale: number, /** less = squarer */ k = 0.86): Stroke {
  const r = rng(seed), a = [r(), r(), r()], pts: number[] = [], n = 96, turn = 1 + 0.07 * made; let len = 0;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * turn, th = -2.35 + t * Math.PI * 2, by = made * (0.05 * Math.sin(th * 2 + a[0] * 6) + 0.035 * Math.sin(th * 3 + a[1] * 6) + 0.085 * (t - 0.5)), c = Math.cos(th), s = Math.sin(th);
    const q = (v: number): number => Math.sign(v) * Math.abs(v) ** k; pts.push(((w / 2) * q(c) * (1 + by)) / scale, (-(h / 2) * q(s) * (1 + by * 1.3) + made * c * h * 0.03) / scale);
    if (i) len += Math.hypot(pts[2 * i] - pts[2 * i - 2], pts[2 * i + 1] - pts[2 * i - 1]);
  }
  return { pts, len, dot: false, on: false };
}

/** Where cardboard gives way when somebody pulls at it: from the edges towards the middle. */
function creases(w: number, h: number): string {
  const r = rng(17); return [[0.04, 0.1, 0.36, 0.42], [0.98, 0.16, 0.66, 0.4], [0.1, 0.96, 0.4, 0.66], [0.93, 0.92, 0.62, 0.62], [0.5, 0, 0.47, 0.2], [0.55, 1, 0.52, 0.82], [0, 0.55, 0.2, 0.52], [1, 0.6, 0.83, 0.55]].map(([a, b, c, e]) => { let d = `M${(a * w).toFixed(1)} ${(b * h).toFixed(1)}`; for (let i = 1; i <= 4; i++) d += `L${(lerp(a, c, i / 4) * w + (r() - 0.5) * 7).toFixed(1)} ${(lerp(b, e, i / 4) * h + (r() - 0.5) * 6).toFixed(1)}`; return d; }).join('');
}

export interface Names { go: string; stop: string; hold: string; me: string }
/** One card with a word on it. */
export class Card {
  readonly el = document.createElement('div');
  private readonly svg: SVGSVGElement; private readonly round: SVGSVGElement; private readonly paths: Record<'under' | 'body' | 'fibre' | 'flute' | 'torn' | 'shine' | 'rim' | 'dark' | 'light' | 'focus' | 'track' | 'ring', SVGPathElement>;
  private readonly word: Words; private readonly other: Words; private readonly k: Kind; private readonly tie: SVGSVGElement; private tied = false;
  /** Where the cord is tied to it, from the middle of the card (px). */
  readonly knot: Spot = { x: 0, y: 0 };
  private key = ''; private oval: Stroke | null = null; private ink: Ink = { hand: 1, weight: 80, scale: 0.03 }; private drawn = -1; private strained = -1; private label = ''; private old = ''; private changed = -9; private w = 1; private h = 1; private size = 26;

  constructor(root: Element, readonly look: Look, fibre: string, more = '', /** another scrap of the same paper */ private readonly seed = look === 'stop' ? 25 : 11) {
    const k = (this.k = KIND[look]); this.el.className = 'card'; root.append(this.el);
    const s = (this.svg = part('svg', this.el, { 'aria-hidden': 'true' })), defs = part('defs', s), id = (n: string): string => `${n}-${look}${more}`, g = part('linearGradient', defs, { id: id('card'), x1: '0', y1: '0', x2: '0.35', y2: '1' });
    part('stop', g, { offset: '0', 'stop-color': k.card }); part('stop', g, { offset: '1', 'stop-color': rgb(mix3(hex(k.card), hex(k.low), k.made < 0.1 ? 0.8 : 0.55)) });
    const sh = part('linearGradient', defs, { id: id('shine'), x1: '0', y1: '0', x2: '0', y2: '1' }); part('stop', sh, { offset: '0', 'stop-color': '#fff', 'stop-opacity': '.95' }); part('stop', sh, { offset: '.42', 'stop-color': '#fff', 'stop-opacity': '0' });
    part('image', part('pattern', defs, { id: id('fibre'), width: '220', height: '220', patternUnits: 'userSpaceOnUse' }), { width: '220', height: '220', href: fibre });
    const fl = part('pattern', defs, { id: id('flute'), width: '6', height: '6', patternUnits: 'userSpaceOnUse' }); part('rect', fl, { width: '2.4', height: '6', fill: '#5A3C16', opacity: '.13' }); part('rect', fl, { x: '3.2', width: '1.6', height: '6', fill: '#FFEBC4', opacity: '.16' });
    const own = this.el, p = (n: string, set: Record<string, string>, to: Element = s): SVGPathElement => part('path', to, { ...set, 'data-part': n });
    const under = p('under', { fill: rgb(mix3(hex(k.low), [40, 34, 30], k.made < 0.35 ? 0.12 : 0.34)) }), body = p('body', { fill: `url(#${id('card')})` }), flute = p('flute', { fill: look === 'stop' ? `url(#${id('flute')})` : 'none' }), fib = p('fibre', { fill: `url(#${id('fibre')})`, opacity: String(0.9 * smooth(0, 0.5, k.made)) }), torn = p('torn', { fill: look === 'stop' ? '#E9CD9E' : '#FFF6E2' });
    const shine = p('shine', { fill: `url(#${id('shine')})`, opacity: String(1 - smooth(0, 0.3, k.made)) }), rim = p('rim', { fill: 'none', stroke: k.edge, 'stroke-width': k.made < 0.35 ? '1.2' : '0.9', opacity: String(lerp(0.9, 0.35, smooth(0, 0.4, k.made))) });
    const dark = p('dark', { fill: 'none', stroke: '#4A2F10', 'stroke-width': '1.5', opacity: '0' }), light = p('light', { fill: 'none', stroke: '#FFEFD0', 'stroke-width': '1.1', opacity: '0' }), focus = p('focus', { class: 'focus', fill: 'none' });
    this.round = part('svg', own, { 'aria-hidden': 'true' }); const track = p('track', { fill: k.ring, opacity: look === 'stop' ? '.26' : '0' }, this.round), ring = p('ring', { fill: k.ring }, this.round);
    this.paths = { under, body, fibre: fib, flute, torn, shine, rim, dark, light, focus, track, ring }; this.word = new Words(own); this.other = new Words(own); own.style.color = k.ink;
    this.tie = part('svg', own, { 'aria-hidden': 'true' }); Object.assign(this.tie.style, { left: '0', top: '0', display: 'none' });
  }
  /** The cord lies around its corner, or not. */
  bind(on: boolean): void { if (on !== this.tied) { this.tied = on; this.tie.style.display = on ? '' : 'none'; } }
  dress(w: number, h: number, size: number): void {
    const key = `${w.toFixed(1)}|${h.toFixed(1)}|${size.toFixed(1)}`; if (key === this.key) return; this.key = key; Object.assign(this, { w, h, size });
    const k = this.k, P = this.paths, s = scrap(w, h, k.made, this.seed, k.torn), W = w + 2 * M, H = h + 2 * M, move = `translate(${M} ${M})`, grain = tooth(k.made > 0.6 ? k.made : 0);
    for (const e of [this.svg, this.round]) { e.setAttribute('width', String(W)); e.setAttribute('height', String(H)); e.setAttribute('viewBox', `0 0 ${W} ${H}`); e.style.left = e.style.top = -M + 'px'; }
    for (const n of ['mask-image', '-webkit-mask-image']) this.round.style.setProperty(n, grain); for (const n of ['mask-size', '-webkit-mask-size']) this.round.style.setProperty(n, '118px');
    for (const e of [P.body, P.fibre, P.flute, P.shine, P.rim]) { e.setAttribute('d', s.body); e.setAttribute('transform', move); }
    P.under.setAttribute('d', s.body); P.under.setAttribute('transform', `translate(${M} ${M + (k.made < 0.35 ? 3.2 : this.look === 'stop' ? 3.4 : 2.2)})`); P.torn.setAttribute('d', s.torn); P.torn.setAttribute('transform', move);
    const u = h * 0.4, z = clamp(size * 0.12, 2.6, 7), cut = (o: number): string => `M${(w - u * 1.25 + o).toFixed(1)} ${(-z * 0.4).toFixed(1)}Q${(w - u * 0.5 + o * 0.7).toFixed(1)} ${(u * 0.36 - o * 0.6).toFixed(1)} ${(w + z * 0.4).toFixed(1)} ${(u * 0.98 - o * 0.8).toFixed(1)}`, strands = cut(0) + cut(z * 1.75), kx = w - u * 1.25 + z * 0.9; this.knot.x = kx - w / 2; this.knot.y = -h / 2 - z * 0.9;
    this.tie.innerHTML = `<g fill="none" stroke-linecap="round"><path d="${strands}" stroke="#1a0d08" stroke-opacity=".32" stroke-width="${(z * 1.5).toFixed(1)}" transform="translate(${(z * 0.25).toFixed(1)} ${(z * 0.7).toFixed(1)})"/><path d="${strands}" stroke="${RED}" stroke-width="${z.toFixed(1)}"/><path d="${strands}" stroke="#F2856B" stroke-opacity=".6" stroke-width="${(z * 0.3).toFixed(1)}" stroke-dasharray="${(z * 1.7).toFixed(1)} ${(z * 2.3).toFixed(1)}"/><path d="M${kx.toFixed(1)} ${(-z * 0.6).toFixed(1)}q${(z * 2.6).toFixed(1)} ${(z * 0.4).toFixed(1)} ${(z * 2.2).toFixed(1)} ${(z * 3.6).toFixed(1)}" stroke="${RED}" stroke-width="${(z * 0.9).toFixed(1)}"/></g><ellipse cx="${kx.toFixed(1)}" cy="${(-z * 0.7).toFixed(1)}" rx="${(z * 1.5).toFixed(1)}" ry="${(z * 1.15).toFixed(1)}" fill="${RED}" stroke="#7E1A0E" stroke-width="${(z * 0.25).toFixed(1)}"/>`;
    const c = creases(w, h); P.dark.setAttribute('d', c); P.dark.setAttribute('transform', move); P.light.setAttribute('d', c); P.light.setAttribute('transform', `translate(${M + 0.8} ${M + 1.4})`);
    this.ink = { hand: k.made > 0.6 ? k.made : 0, weight: k.line, scale: size / 1000 }; this.oval = oval(w * (k.made > 0.6 ? 0.82 : 0.87), h * 0.76, k.made > 0.6 ? k.made : 0, 5, this.ink.scale); this.drawn = -1; P.track.setAttribute('d', this.look === 'stop' ? this.round1(1, 0.55) : '');
    P.focus.setAttribute('transform', move); P.focus.setAttribute('d', scrap(w + 14, h + 14, Math.max(0.4, k.made) * 0.7, 3).body.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a: string, b: string) => `${(+a - 7).toFixed(1)} ${(+b - 7).toFixed(1)}`));
  }
  private round1(share: number, thin = 1): string { return outline(this.oval!, { x: M + this.w / 2, y: M + this.h / 2, turn: 0, size: 1, lean: 0, seed: 3 }, { ...this.ink, weight: this.ink.weight * thin }, share); }
  /** Two lines instead of one word, a small one above a large one; the pencil goes round both. front: this side is towards us, on the back there is nothing. */
  pair(small: string, large: string, t: number, ring: number, front: boolean, /** the large one in the red of 2038 */ red = false): void {
    const { w, h, k } = this; this.word.el.style.color = red ? KIND.stop.ink : ''; const set = (q: Words, text: string, size: number, y: number): void => { const wide = (compose(text, 1e6, 'center', 0).wide * size) / 1000; q.write({ text, size: size * Math.min(1, (w * 0.77) / wide), wide: 1e4, align: 'center', hand: k.made, weight: k.pen * (size < 17 ? 1.12 : 1), seed: this.seed }).draw(9, t, -1, true); q.put((w - q.w) / 2, y - q.base * 0.66); q.el.style.display = front ? '' : 'none'; };
    const big = Math.min(h * 0.37, (w * 0.77 * 1000) / compose(large, 1e6, 'center', 0).wide); set(this.other, small, Math.max(13, big * 0.78), h * 0.3); set(this.word, large, big, h * 0.67);
    if (Math.abs(ring - this.drawn) > 1e-4) { this.drawn = ring; this.oval = oval(w * 0.93, h * 0.9, k.made * 0.8, this.seed, this.ink.scale, 0.62); this.paths.ring.setAttribute('d', ring > 0.002 ? this.round1(ring) : ''); } this.round.style.display = front ? '' : 'none';
  }
  /** Forget the word that stood here before. */
  fresh(): void { this.label = this.old = ''; this.changed = -9; }
  /** The word on it; another one takes its place within a sixth of a second. ring = how far the pencil has gone round it, strain = how badly the card is pulled at, ink = how much of all that is still there. */
  write(text: string, t: number, ring: number, strain: number, ink: number): void {
    if (text !== this.label) { this.old = this.label; this.label = text; this.changed = this.old ? t : -9; }
    const { w, h, k, size } = this, hand = k.made > 0.6 ? k.made : 0, c = clamp((t - this.changed) / (k.made ? 0.16 : 0.22), 0, 1), set = (q: Words, s: string): void => { q.write({ text: s, size: Math.min(size * k.big, (w * 0.74) / (s.length * 0.5)), wide: 1e4, align: 'center', hand, weight: k.pen, seed: 4 }).draw(9, t, -1, true); q.put((w - q.w) / 2, h / 2 - q.base * 0.69); };
    set(this.word, this.label); this.word.el.style.opacity = String(Math.min(this.old ? smooth(k.made ? 0.3 : 0.5, 1, c) : 1, ink));
    if (this.old && c < 0.6) { set(this.other, this.old); this.other.el.style.opacity = String(k.made ? 1 - c / 0.6 : 1); this.other.el.style.clipPath = k.made ? '' : `inset(-20% -10% -20% ${(c * 200 - 10).toFixed(0)}%)`; } else this.other.el.style.opacity = '0'; // (on porcelain the old word is wiped off first)
    if (Math.abs(ring - this.drawn) > 1e-4) { this.drawn = ring; this.paths.ring.setAttribute('d', ring > 0.002 ? this.round1(ring) : ''); }
    if (Math.abs(strain - this.strained) > 5e-3) { this.strained = strain; this.paths.dark.setAttribute('opacity', (0.5 * strain).toFixed(2)); this.paths.light.setAttribute('opacity', (0.75 * strain).toFixed(2)); }
    this.round.style.opacity = String(ink);
  }
}

/** So long before the card is lost the cord of the lamp comes for it, seconds. */
const CORD = 1.5;
/** How the card turns over, seconds since it began, by what made it turn: up = how high it flies (share of the picture). It is down again before 'Let me.' stands alone, or soon after. */
const FLIGHT: Record<Why, { up: number; rise: [number, number]; flip: [number, number]; land: [number, number] }> = {
  slipped: { up: 0.17, rise: [0, 0.5], flip: [1.35, 2.35], land: [2.35, 3.25] }, thanks: { up: 0.1, rise: [0.3, 0.65], flip: [0.5, 1.2], land: [1.05, 1.5] }, never: { up: 0.12, rise: [0.6, 1.05], flip: [0.95, 1.85], land: [1.7, 2.3] },
};
/** Where the cardboard tears when it slips: this corner stays under the finger, the rest flies (the same line, seen from both sides; % of the card). */
const TEAR = [[122, 34], [97, 41], [92, 52], [84, 50], [79, 64], [72, 68], [70, 82], [64, 90], [66, 140]], line = (p: number[][]): string => p.map(([x, y]) => `${x}% ${y}%`).join(', '), WHOLE = `polygon(${line([[-30, -40], [122, -40], ...TEAR, [-30, 140]])})`, CORNER = `polygon(${line([...TEAR, [122, 140]])})`;
/** The reward: a breath of warm light, there at once, gone within half a second. */
export const breath = (t: number): number => (t < 0 || t > 0.55 ? 0 : t < 0.07 ? t / 0.07 : (1 - (t - 0.07) / 0.48) ** 2);
/** How the card is there in this picture. */
interface Pose { card: Look; label: string; x: number; y: number; turn: number; /** degrees out of the plane: around the upright axis, around the level one */ ry: number; rx: number; /** the cord: how much of its way it has come, how taut it is, since when, its loop still open, around the corner */ cord: { reach: number; taut: number; hum: number; loop: number; tied: boolean } | null; sx: number; sy: number; seen: number; lift: number; dip: number; ring: number; strain: number; glow: number; ink: number; flat: number }

export class Button {
  readonly el = document.createElement('button');
  /** Where the middle of the card is now (px), for the hand. */
  readonly at = { x: 0, y: 0 };
  /** It has jumped away from somebody (n = for the how manieth time). */
  onDodge: (n: number) => void = () => {};
  private readonly light = document.createElement('div'); private readonly lies = document.createElement('div'); private readonly shade = document.createElement('div'); private readonly sheet = document.createElement('div');
  private readonly thread: Thread; private readonly cards: Record<Look, Card>; private readonly bit: Card; private torn = false; private shown: Look | '' = '';
  private readonly press = new Ease(0); private readonly grip = new Ease(0); private readonly far = [new Ease(0), new Ease(0)]; private leapt = -9; private scare: { x: number; y: number } | null = null;
  private key = ''; private box = ''; private was = '';

  constructor(root: Element) {
    this.thread = new Thread(root); this.el.id = 'go'; this.el.type = 'button'; for (const [e, c] of [[this.light, 'glow'], [this.lies, 'lies'], [this.shade, 'shade'], [this.sheet, 'sheet']] as const) e.className = c;
    this.el.append(this.light, this.lies); this.lies.append(this.shade); const f = fibres(); this.cards = { go: new Card(this.lies, 'go', f), stop: new Card(this.lies, 'stop', f), white: new Card(this.lies, 'white', f) }; this.cards.white.el.append(this.sheet);
    this.bit = new Card(this.el, 'stop', f, '-bit'); this.bit.el.classList.add('bit'); this.bit.el.style.clipPath = CORNER; this.bit.el.style.display = 'none'; root.append(this.el);
  }
  /** Somebody grabs at the turned card (a finger that comes down, a key). */
  startle(x: number, y: number): void { this.scare = { x, y }; }

  /** pile: where the card flies to in the end (px, and how large it is there). pointer: where the mouse or the finger is. lamp: where the cord comes from. */
  update(f: Frame, d: Director, p: Place, n: Names, o: { byKey: boolean; calm: boolean; pile: { x: number; y: number; w: number; h: number }; pointer: { x: number; y: number } | null; lamp: Spot }): void {
    const b = d.now, { w, h } = p.button, key = `${d.beat}|${d.cuts}`; if (key !== this.key) { this.key = key; this.press.set(0); this.grip.set(0); for (const e of this.far) e.set(0); this.leapt = -9; this.late = -1; this.yank.set(0); this.scare = null; for (const c of Object.values(this.cards)) c.fresh(); }
    const q: Pose = { card: 'go', label: n.go, x: 0, y: 0, turn: 0, ry: 0, rx: 0, cord: null, sx: 1, sy: 1, seen: 0, lift: 0, dip: 0, ring: 0, strain: 0, glow: 0, ink: 1, flat: 0 };
    if (b.gesture === 'click' && (d.open || d.done >= 0)) this.offer(q, f, d, o); else if (b.gesture === 'stop' && (d.open || d.done >= 0)) { if (d.done >= 0) this.pressed(q, d, p, o); else if (d.turn >= 0) this.over(q, f, d, p, n, o); else this.held(q, f, d, n, o); } else if (b.asks && b.alone) this.asked(q, f, d, b, n, o); else if (b.alone) this.alone(q, d, b, b.alone, o);
    const X = p.button.x + this.far[0].at(f.t), Y = p.button.y + this.far[1].at(f.t); this.at.x = X; this.at.y = Y;

    const box = `${w.toFixed(0)}x${h.toFixed(0)}`; if (box !== this.box) { this.box = box; this.el.style.width = w + 'px'; this.el.style.height = h + 'px'; }
    this.el.style.transform = `translate(${(X - w / 2).toFixed(1)}px, ${(Y - h / 2).toFixed(1)}px)`; const there = q.seen > 0.004 || q.glow > 0.004 ? 'visible' : 'hidden'; if (there !== this.was) this.el.style.visibility = this.was = there;
    const live = (d.open && d.done < 0 && b.gesture !== 'choose' && b.gesture !== 'lamp') || d.asked >= 0; this.el.setAttribute('aria-label', q.label); this.el.tabIndex = live ? 0 : -1; this.el.style.pointerEvents = live ? 'auto' : 'none'; if (b.gesture === 'stop') this.el.setAttribute('aria-pressed', String(d.holding)); else this.el.removeAttribute('aria-pressed');
    this.scrap(d, p, n, o.calm); if (there === 'hidden') { this.thread.draw(null, 0); return; }
    const card = this.cards[q.card]; if (this.shown !== q.card) { this.shown = q.card; for (const [l, c] of Object.entries(this.cards)) c.el.style.display = l === q.card ? '' : 'none'; this.shade.style.borderRadius = (q.card === 'white' ? h * 0.27 : 3) + 'px'; }
    card.dress(w, h, p.size); card.write(q.label, f.t, q.ring, q.strain, q.ink);
    this.lies.style.opacity = q.seen.toFixed(2); this.lies.style.transform = `translate(${q.x.toFixed(2)}px, ${q.y.toFixed(2)}px) rotate(${q.turn.toFixed(2)}deg) scale(${q.sx.toFixed(4)}, ${q.sy.toFixed(4)})${q.ry || q.rx ? ` rotateY(${q.ry.toFixed(1)}deg) rotateX(${q.rx.toFixed(1)}deg)` : ''}`;
    card.bind(!!q.cord?.tied); this.thread.draw(q.cord ? { ...q.cord, from: o.lamp, to: this.knot(card, q, X, Y), wide: clamp(p.size * 0.12, 2.6, 7), right: b.id === 'planet' } satisfies Pull : null, f.t);
    const away = q.lift * 16 + (1 - q.dip) * 5; this.shade.style.transform = `translate(${(away * 0.35).toFixed(1)}px, ${away.toFixed(1)}px)`; this.shade.style.opacity = String(lerp(0.75, 0.4, Math.min(1, q.lift)) * lerp(1, 0.75, q.dip));
    this.sheet.style.opacity = q.flat.toFixed(3); this.light.style.opacity = q.glow.toFixed(3); this.light.style.transform = `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px) scale(${lerp(1.35, 0.8, q.glow).toFixed(3)})`; this.light.dataset.cold = b.id === 'room' ? 'moon' : q.card === 'white' ? 'yes' : '';
  }

  /** Where the corner with the cord is on the screen: the same turns as in the style above. */
  private knot(card: Card, q: Pose, X: number, Y: number): Spot {
    const rad = Math.PI / 180, { x, y } = card.knot, y1 = y * Math.cos(q.rx * rad), z1 = y * Math.sin(q.rx * rad), x2 = x * Math.cos(q.ry * rad) + z1 * Math.sin(q.ry * rad), z2 = -x * Math.sin(q.ry * rad) + z1 * Math.cos(q.ry * rad), a = x2 * q.sx, b = y1 * q.sy, c = Math.cos(q.turn * rad), s = Math.sin(q.turn * rad), near = 760 / (760 - z2);
    return { x: X + (q.x + a * c - b * s) * near, y: Y + (q.y + a * s + b * c) * near };
  }

  /** 'Continue'. Set down in two jerks; under the finger it goes down with a thud, the pencil closes the ring, and it gives light. */
  private offer(q: Pose, f: Frame, d: Director, o: { byKey: boolean; calm: boolean }): void {
    const age = d.since - d.now.ready, done = d.done, step = Math.floor(age * 12 + 0.01); q.turn = -1.1; q.seen = 1;
    if (o.calm) q.seen = clamp(age / 0.2, 0, 1); else if (step < 4 && done < 0) { [q.x, q.y, q.turn, q.sx, q.lift] = step < 2 ? [11, -15, -6.5, 1.05, 1] : [-4, 3, 2.4, 1.01, 0.35]; q.sy = q.sx; }
    const down = (d.down && d.holding) || (done >= 0 && done < 0.1); this.press.to(down ? 1 : 0, o.byKey ? 0 : down ? 0.1 : 0.2, f.t); const dip = (q.dip = this.press.at(f.t)); q.sx *= 1 - 0.035 * dip; q.sy *= 1 - 0.035 * dip; q.y += 4 * dip; q.ring = done >= 0 ? 1 : dip;
    // nobody comes: after a while it hops, once, and again
    if (done < 0 && !d.down && age > 2.4 && !o.calm) { const t = (age - 2.4) % 2.6, j = Math.floor(t * 12 + 0.01), hop = [5, 8, 5, 1][j] ?? 0; q.y -= hop; q.turn += hop * 0.22; q.lift = hop / 10; q.glow = 0.4 * Math.sin(Math.PI * clamp(t / 0.7, 0, 1)); }
    if (done >= 0) { q.glow = breath(done); const t = done - 0.3; if (t > 0) { const j = Math.floor(t * 12 + 0.01); if (o.calm) q.seen = 1 - clamp(t / 0.16, 0, 1); else if (j < 1) { q.y -= 9; q.turn += 3; q.lift = 0.6; } else if (j < 2) { q.y -= 30; q.x += 10; q.turn += 8; q.lift = 1; q.seen = 0.55; } else q.seen = 0; } }
  }

  /** 'Stop'. Thrown out of the crowd. The longer it is held the more it trembles; it looks for a way out from under the finger, and in the end the cardboard gives. */
  private held(q: Pose, f: Frame, d: Director, n: Names, o: { byKey: boolean; calm: boolean; lamp: Spot }): void {
    const age = d.since - d.now.ready, step = Math.floor(age * 12 + 0.01), slip = d.now.resist!.slip, s = d.held2, k = clamp(s / slip, 0, 1), on = d.holding; q.card = 'stop'; q.label = d.brief ? n.hold : n.stop; q.seen = 1; q.sx = q.sy = 1.12; q.turn = -2.2; q.ring = d.ring;
    if (o.calm) q.seen = clamp(age / 0.2, 0, 1); else if (step < 4) { [q.x, q.y, q.turn, q.sx, q.lift] = [[-70, 170, -46, 0.85, 1], [-26, 34, -17, 1.2, 1], [7, -8, 6, 1.15, 0.6], [-3, 3, -4, 1.12, 0.15]][step]; q.sy = q.sx; } else if (!on) { const j = Math.floor(f.t * 6); q.turn += (hash(j) - 0.5) * 1.1; q.y += (hash(j + 40) - 0.5) * 0.9; }
    this.press.to(on ? 1 : 0, o.byKey ? 0 : on ? 0.1 : 0.2, f.t); q.dip = this.press.at(f.t); q.sx *= 1 - 0.03 * q.dip; q.sy *= 1 - 0.03 * q.dip; q.y += 4 * q.dip;
    const g = this.grip.to(on ? 1 : 0, on ? 0.12 : 0.3, f.t).at(f.t); if (o.calm || g < 0.01) return;
    const tick = Math.floor(f.t * 30), j = (i: number): number => (hash(tick * 1.37 + i * 19.1) - 0.5) * g, amp = lerp(0.8, 6.5, k ** 1.3); q.x += j(1) * amp; q.y += j(2) * amp; q.turn += j(3) * lerp(0.4, 4, k);
    // it slides to one side, is held, tries the other: more and more often, further and further
    const ph = 0.9 * s + (1.5 * s * s) / slip, cell = Math.floor(ph), u = out((ph - cell) * 2.4), way = (c: number): [number, number] => { const a = hash(c * 3.1) * 6.283, r = lerp(3, 14, k) * lerp(0.65, 1, hash(c * 7.7)); return [Math.cos(a) * r, Math.sin(a) * r * 0.75]; }, a = way(cell - 1), b = way(cell); q.x += lerp(a[0], b[0], u) * g; q.y += lerp(a[1], b[1], u) * g; q.turn += lerp(a[0], b[0], u) * 0.22 * g;
    q.strain = (0.4 * smooth(slip - 2.6, slip - 1, s) + 0.6 * smooth(slip - 0.95, slip - 0.1, s)) * g; q.sx *= 1 + 0.085 * q.strain; q.sy *= 1 - 0.05 * q.strain; q.turn -= 4 * q.strain;
    // then the red cord comes down from the lamp, lies around the corner, and pulls: it on the one side, the finger on the other
    const c = s - slip + CORD, pull = smooth(0.55, 0.75, c) * g; if (c > 0) { q.cord = { reach: out(c / 0.5) * smooth(0, 0.6, g), taut: pull, hum: Math.max(0, c - 0.75), loop: 1 - smooth(0.5, 0.58, c), tied: c > 0.55 && g > 0.6 }; const l = Math.hypot(o.lamp.x - this.at.x, o.lamp.y - this.at.y) || 1, far = (6 + 12 * smooth(0.75, CORD, c)) * pull; q.x += ((o.lamp.x - this.at.x) / l) * far; q.y += ((o.lamp.y - this.at.y) / l) * far - 3 * pull; q.turn -= 5 * pull; }
  }

  /** Out of the hand, into the air, over. Its back is flawless. It comes down, 'Let me.' stands alone, and nobody gets hold of it any more. */
  private over(q: Pose, f: Frame, d: Director, p: Place, n: Names, o: { calm: boolean; pointer: { x: number; y: number } | null; lamp: Spot }): void {
    const t = d.turn, F = FLIGHT[d.why], k = (a: [number, number]): number => (t - a[0]) / (a[1] - a[0]), up = out(k(F.rise)) - inOut(k(F.land)), flip = o.calm ? clamp(t / 0.6, 0, 1) : inOut(k(F.flip)), back = flip >= 0.5; q.card = back ? 'white' : 'stop'; q.label = back ? n.go : n.stop; q.seen = o.calm ? Math.abs(1 - 2 * flip) : 1;
    const big = lerp(1.12, 1, smooth(0.2, 0.8, flip)) * (p.tall ? 1 - 0.3 * clamp(up, 0, 1) : 1 + 0.09 * up); /* (upright the two in front stand right behind it: it flies away from us and over the kid's head, and all hands stay in sight) */ q.sx = q.sy = big; q.lift = Math.max(0, up) * 2; q.ring = back ? 0 : d.ring;
    if (!o.calm) {
      q.y = -(p.tall ? 0.345 : F.up) * p.h * up + Math.sin(t * 2.1) * 3 * up; q.x = clamp((o.lamp.x - p.button.x) * 0.1, -90, 90) * up; q.ry = (back ? flip - 1 : flip) * 180; q.rx = Math.sin(Math.PI * clamp(flip, 0, 1)) * 14;
      if (d.why === 'slipped') { const w = Math.exp(-t * 2.6); q.turn = lerp(-6, 0, smooth(0, 1.4, t)) + 26 * w * Math.sin(t * 11); q.x += 34 * w * Math.sin(t * 7.3); q.strain = 1 - smooth(0, 0.5, t); } else q.turn = lerp(-2.2, 0, smooth(0, 0.8, t));
      this.chase(f, d, p, t > F.land[1] - 0.05, o.pointer);
    }
    // the cord comes for it, holds it up, lets it down until it hangs slack. Then it is drawn tight: the line becomes straight, and it clicks
    const came = d.why === 'slipped' ? 1 : F.rise[0] - 0.08, k1 = d.why === 'slipped' ? 1 : t / came, tight = smooth(0.95, 0.05, d.left), leap = 1 - smooth(0.2, 0.7, f.t - this.leapt);
    q.cord = { reach: o.calm ? 1 : out(k1), taut: o.calm ? tight : Math.max(d.why === 'slipped' ? 1 - inOut(k(F.land)) : smooth(came, F.rise[0] + 0.1, t) * (1 - inOut(k(F.land))), tight, leap), hum: d.why === 'slipped' ? t : Math.max(0, t - F.rise[0]), loop: 1 - smooth(0.9, 1, k1), tied: k1 >= 0.97 };
    q.dip = d.left > 0.09 ? 0.5 * smooth(0.95, 0.12, d.left) : lerp(1, 0.5, clamp(d.left / 0.09, 0, 1)); q.turn += 1.1 * smooth(0.95, 0.3, d.left) * smooth(0, 0.12, d.left); q.sx *= 1 - 0.03 * q.dip; q.sy *= 1 - 0.03 * q.dip; q.y += 3.4 * q.dip;
  }
  /** A torn corner is all that stays under the finger; it hangs there for a moment and falls. */
  private scrap(d: Director, p: Place, n: Names, calm: boolean): void {
    const t = d.turn, torn = d.now.gesture === 'stop' && d.done < 0 && t >= 0 && d.why === 'slipped' && !calm, seen = torn && t < 1.5, e = this.bit.el; if (torn !== this.torn) { this.torn = torn; this.cards.stop.el.style.clipPath = torn ? WHOLE : ''; }
    if ((e.style.display === '') !== seen) e.style.display = seen ? '' : 'none'; if (!seen) return;
    this.bit.dress(p.button.w, p.button.h, p.size); this.bit.write(n.stop, 0, d.ring, 0, 1); const q = Math.max(0, t - 0.34), j = t < 0.34 ? (hash(Math.floor(t * 30)) - 0.5) * 3 * (1 - t / 0.34) : 0;
    e.style.transform = `translate(${(6 + j + 46 * q).toFixed(1)}px, ${(5 + 8 * q + 1050 * q * q).toFixed(1)}px) rotate(${(4 + j + 150 * q).toFixed(1)}deg) scale(1.1)`;
  }
  /** Whoever wants to catch it comes too late: it glides aside, three times at most, always on the screen. Then it sits down in its place. */
  private chase(f: Frame, d: Director, p: Place, free: boolean, pointer: { x: number; y: number } | null): void {
    const { w, h, x: hx, y: hy } = p.button, [fx, fy] = this.far, grab = this.scare; this.scare = null;
    if (d.left < 0.55) { fx.to(0, 0.4, f.t); fy.to(0, 0.4, f.t); return; }
    if (!free || d.dodges >= 3 || f.t - this.leapt < 0.3) return;
    const m = grab ?? pointer, cx = hx + fx.at(f.t), cy = hy + fy.at(f.t); if (!m) return; const dist = (x: number, y: number): number => Math.hypot(Math.max(Math.abs(m.x - x) - w / 2, 0), Math.max(Math.abs(m.y - y) - h / 2, 0)); if (dist(cx, cy) > 90) return;
    let best = -1e9, to = [cx, cy]; const reach = clamp(p.w * 0.2, 170, 330), dx = cx - m.x, dy = cy - m.y, l = Math.hypot(dx, dy) || 1;
    for (let i = 0; i < 24; i++) for (const r of [0.7, 1, 1.5, 2.1]) { // of all places around it: away from the pointer, on the screen, not too far from home
      const a = (i / 24) * Math.PI * 2, x = cx + Math.cos(a) * reach * r, y = cy + Math.sin(a) * reach * r * 0.8; if (x < w / 2 + 14 || x > p.w - w / 2 - 14 || y < p.h * (p.tall ? 0.42 : 0.52) || y > p.h - h / 2 - 16) continue;
      const v = 2.7 * Math.min(dist(x, y), 135) - 0.1 * Math.hypot(x - hx, y - hy) - 0.05 * Math.hypot(x - cx, y - cy) - (Math.min(dist(lerp(cx, x, 0.3), lerp(cy, y, 0.3)), dist(lerp(cx, x, 0.6), lerp(cy, y, 0.6))) < 3 ? 40 : 0) + 26 * ((Math.cos(a) * dx + Math.sin(a) * dy) / l); if (v > best) { best = v; to = [x, y]; }
    }
    this.leapt = f.t; fx.to(to[0] - hx, 0.42, f.t); fy.to(to[1] - hy, 0.42, f.t); d.dodges++; this.onDodge(d.dodges);
  }

  /** It has pressed itself. Then it folds, there is nothing on it any more, and it is the last to lie down on the others: they are one clean sheet. */
  private pressed(q: Pose, d: Director, p: Place, o: { calm: boolean; pile: { x: number; y: number; w: number; h: number } }): void {
    const done = d.done, { w, h } = p.button, t = done - 1.2; q.card = 'white'; if (done < 1.05) q.cord = { reach: 1 - inOut((done - 0.45) / 0.6), taut: 1 - 0.75 * smooth(0.3, 0.6, done), hum: done, loop: smooth(0.45, 0.55, done), tied: done < 0.45 }; q.seen = 1; q.dip = 1 - smooth(0.12, 0.34, done); q.sx = q.sy = 1 - 0.03 * q.dip; q.y = 3.4 * q.dip; q.ring = smooth(0, 0.1, done); q.glow = breath(done); if (t <= 0) return;
    const fold = inOut(t / 0.42), fly = inOut((t - 0.46) / 1.5), away = Math.sin(Math.PI * fly); q.ink = 1 - clamp(t / 0.14, 0, 1); q.flat = smooth(0.12, 0.5, t); q.lift = Math.min(1, t * 4) * (1 - fly);
    if (o.calm) q.seen = 1 - clamp(t / 0.3, 0, 1); else { q.x = (o.pile.x - p.button.x) * fly - away * p.w * 0.02; q.y += (o.pile.y - p.button.y) * fly - away * p.h * 0.06; q.turn = away * 5; q.sx = lerp(q.sx, o.pile.w / w, fly); q.sy = lerp(q.sy, o.pile.h / h, fly); q.rx = fold * 62 * (1 - fly); q.seen = 1 - smooth(2.05, 2.3, t); }
    if (t > 2.3) q.seen = 0; this.sheet.style.background = `linear-gradient(175deg, ${rgb(mix3([250, 249, 245], [210, 213, 217], fly))}, ${rgb(mix3([233, 231, 225], [199, 203, 208], fly))})`; this.sheet.style.borderRadius = lerp(h * 0.27, 2, q.flat).toFixed(1) + 'px';
  }

  /** The viewer has reached for the n-th word of 2048 (bus 'late'). */
  tooLate(n: number): void { this.late = n; this.since = -1; }
  private late = -1; private since = -1; private readonly yank = new Ease(0);
  /**
   * 2048: a word lies on it, and it looks as if you could press it. The cord of the lamp is quicker, every time: it pulls the card away from under the finger and presses it. The last word is
   * 'Stop'; it is wiped off, 'Continue' stands there, and that is what gets pressed.
   */
  private asked(q: Pose, f: Frame, d: Director, b: Beat, n: Names, o: { calm: boolean; lamp: Spot }): void {
    const s = d.since, i = b.asks!.findIndex((a, j) => s >= a.from && s < b.alone![j] + 0.66); if (i < 0) return;
    const a = b.asks![i], age = s - a.from, left = b.alone![i] - s, late = this.late === i, word = a.text[d.lang], fast = late ? f.t - (this.since < 0 ? (this.since = f.t) : this.since) : -1, c = Math.max(0.85 - left, late ? fast * 4.4 : -1), /* the cord is there within a tenth of a second, and only then the card moves */ go = inOut((-left - 0.32) / 0.32), up = o.calm ? 0 : go; q.card = 'white'; q.label = word === n.stop && (fast > 0.05 || left < 0.6) ? n.go : word;
    const dx = o.lamp.x - this.at.x, dy = o.lamp.y - this.at.y, l = Math.hypot(dx, dy) || 1, pull = smooth(0.45, 0.62, c) * (1 - smooth(0.12, 0.34, -left)), far = 30 * this.yank.to(late && fast > 0.07 && left > -0.3 ? 1 : 0, fast > 0.07 && left > -0.3 ? 0.13 : 0.3, f.t).at(f.t) + 6 * pull + 74 * up;
    q.seen = Math.min(clamp(age / 0.18, 0, 1), 1 - smooth(0.35, 1, go)); const come = o.calm ? 1 : out(age / 0.3); q.lift = Math.max(1 - come, up); q.x = (dx / l) * far; q.y = (dy / l) * far - 16 * (1 - come); q.turn = -4 * this.yank.v - 9 * up;
    if (left > 0.85 && !late && age > 0.5 && !o.calm) { const w = 0.5 - 0.5 * Math.cos((age - 0.5) * 4.2); q.sx = q.sy = 1 + 0.014 * w; q.lift = 0.25 * w; q.glow = 0.2 * w; } // press me
    q.dip = left > 0 ? smooth(0.1, 0.01, left) : 1 - smooth(0.12, 0.26, -left); q.sx *= 1 - 0.035 * q.dip; q.sy *= 1 - 0.035 * q.dip; q.y += 3.4 * q.dip; q.ring = clamp(1 - left / 0.07, 0, 1); if (left <= 0) q.glow = 0.8 * breath(-left);
    if (c > 0) q.cord = { reach: out(c / 0.4), taut: Math.max(pull, up > 0.02 ? 0.85 : 0), hum: left < 0 ? -left : Math.max(0, c - 0.62), loop: 1 - smooth(0.36, 0.44, c), tied: c > 0.42 };
  }

  /**
   * 2048 and later: the cord lets it down, is drawn tight, and it clicks; then it takes it up again. Nobody was asked, and it gets quicker. Presses that follow each other closely are the
   * same card: it stays, and the cord jerks.
   */
  private alone(q: Pose, d: Director, b: Beat, times: number[], o: { calm: boolean; lamp: Spot }): void {
    const room = b.id === 'room'; q.glow = (room ? 0.5 : 0.9) * breath(d.pressed); const s = d.since, CLOSE = 1.6, gap = (i: number): number => (i > 0 && i < times.length ? times[i] - times[i - 1] : 9);
    let a = 0; for (let i = 1; i < times.length; i++) if (gap(i) > CLOSE && s > times[i] - 0.75) a = i; let z = a; while (gap(z + 1) <= CLOSE) z++;
    const from = times[a] - Math.min(0.55, times[a]), to = times[z] + 0.62; if (s < from || s > Math.min(to, b.ready)) return;
    let n = a; while (n < z && s >= times[n] + 0.5 * gap(n + 1)) n++; const t = s - times[n], before = n > a ? Math.min(0.3, gap(n) * 0.5) : 0.2, after = n < z ? Math.min(0.3, gap(n + 1) * 0.5) : 0.3; // the press this moment belongs to
    const come = out((s - from) / Math.min(0.24, times[a] - from)), go = inOut((s - times[z] - 0.3) / 0.32), up = o.calm ? 0 : 1 - come + go, dx = o.lamp.x - this.at.x, dy = o.lamp.y - this.at.y, l = Math.hypot(dx, dy) || 1, far = 74 * up;
    q.card = 'white'; q.seen = Math.min(smooth(0, 0.5, come), 1 - smooth(0.35, 1, go)); q.x = (dx / l) * far; q.y = (dy / l) * far; q.turn = -9 * up; q.lift = up;
    const tight = t < 0 ? smooth(-before, -0.02, t) : 1 - smooth(after * 0.35, after, t); q.dip = t < 0 ? clamp(1 + t / Math.min(0.09, before * 0.5), 0, 1) : 1 - smooth(after * 0.3, after * 0.8, t); q.sx = q.sy = 1 - 0.035 * q.dip; q.y += 3.4 * q.dip; q.ring = t < -0.07 ? (n > a ? 1 : 0) : clamp(1 + t / 0.07, 0, 1);
    const strain = room ? smooth(0, times.length - 2, n) : 0; if (room && !o.calm) { q.x += (dx / l) * 9 * strain * tight; q.y += (dy / l) * 9 * strain * tight; q.turn -= 3 * strain * tight; } // 2076: closer and closer together, and the cord no longer goes slack between them
    q.cord = { reach: 1, taut: Math.max(tight, up > 0.02 ? 0.85 : 0, 0.96 * strain), hum: t < 0 ? 9 : t, loop: 0, tied: true };
  }
}
