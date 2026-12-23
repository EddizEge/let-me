/**
 * Words on the screen. In 2026 a pencil writes them, stroke by stroke, as fast as the lamp speaks, a little crooked, and they never lie quite still;
 * in 2031 they are set letter by letter; from 2048 on they are simply there. Drawn as SVG from src/ui/letters.ts and src/ui/pen.ts.
 */
import { clamp, lerp, rng, smooth } from '../math';
import { SPEAK } from '../contracts';
import { compose, type Setting } from './letters';
import { outline, stand, type Ink } from './pen';

const NS = 'http://www.w3.org/2000/svg', BOILS = 4;
export interface Look { text: string; /** px */ size: number; wide: number; align: 'left' | 'center'; /** 1 pencil .. 0 flawless */ hand: number; /** how thick the line is, units (default by hand) */ weight?: number; seed?: number; /** line height */ lead?: number; /** wider letters, units */ track?: number }

/** The tooth of the paper: pencil only takes on its peaks. One tile per strength, made once (src/ui/ui.ts has them made while the page loads), used as a mask. */
const teeth = new Map<number, string>();
export function tooth(strength: number): string {
  const key = Math.round(clamp(strength, 0, 1) * 5); let url = teeth.get(key);
  if (url === undefined) {
    if (!key) url = 'none'; else {
      const n = 200, c = document.createElement('canvas'); c.width = c.height = n;
      const g = c.getContext('2d', { willReadFrequently: true })!, img = g.createImageData(n, n), r = rng(29), field = (m: number): ((x: number, y: number) => number) => { const v = Float32Array.from({ length: m * m }, r); return (x, y) => { const a = (x / n) * m, b = (y / n) * m, i = Math.floor(a), j = Math.floor(b), f = a - i, h = b - j, q = (p: number, o: number): number => v[(p % m) + (o % m) * m]; return lerp(lerp(q(i, j), q(i + 1, j), f), lerp(q(i, j + 1), q(i + 1, j + 1), f), h); }; };
      const fine = field(133), mid = field(58), wide = field(16);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = fine(x, y) * 0.55 + mid(x, y) * 0.33 + wide(x, y) * 0.12, a = lerp(1, 0.4 + 0.6 * smooth(0.27, 0.52, v), key / 5); img.data[(y * n + x) * 4 + 3] = a * 255; }
      g.putImageData(img, 0, 0); url = `url(${c.toDataURL()})`;
    }
    teeth.set(key, url);
  }
  return url;
}

interface Part { letter: number; stroke: number; from: number; to: number }
export class Words {
  readonly el: SVGSVGElement;
  /** Size of the block, px; the first baseline lies at base. */
  w = 0; h = 0; base = 0; rows = 0;
  /** Room around the block inside the svg. */
  get margin(): number { return this.pad; }
  private readonly all: SVGPathElement; private readonly tip: SVGPathElement;
  private key = ''; private look!: Look; private set!: Setting; private ink!: Ink; private parts: Part[] = []; private total = 0; private drawn: string[][] = []; private shown = ''; private pad = 0;
  constructor(root: Element, id = '') {
    this.el = document.createElementNS(NS, 'svg'); if (id) this.el.id = id; this.el.setAttribute('aria-hidden', 'true'); this.el.setAttribute('class', 'words');
    this.all = document.createElementNS(NS, 'path'); this.tip = document.createElementNS(NS, 'path'); this.el.append(this.all, this.tip); root.append(this.el);
  }
  /** How the words arrive: drawn by a pencil, set letter by letter, faded in, or simply there. */
  private get manner(): 'drawn' | 'set' | 'fade' | 'now' { const h = this.look.hand; return h > 0.87 ? 'drawn' : h > 0.58 ? 'set' : h > 0.3 ? 'fade' : 'now'; }
  /** Seconds until all of it can be read. */
  get time(): number { return this.manner === 'fade' ? 0.24 : this.manner === 'now' ? 0 : this.total; }

  write(l: Look): this {
    const key = `${l.text}|${l.size.toFixed(1)}|${l.wide.toFixed(0)}|${l.align}|${l.hand.toFixed(2)}|${l.weight ?? ''}|${l.track ?? ''}`; if (key === this.key) return this;
    this.key = key; this.look = l; this.drawn = []; this.shown = '';
    const s = l.size / 1000, lead = (l.lead ?? 1.3) * l.size; this.ink = { hand: l.hand, weight: l.weight ?? lerp(80, 84, l.hand), scale: s };
    const set = (this.set = compose(l.text, l.wide / s, l.align, l.track ?? lerp(4, 0, l.hand))); this.rows = set.rows.length; this.pad = Math.ceil(l.size * 0.4);
    this.w = set.wide * s; this.base = l.size * 0.76; this.h = this.rows ? this.base + lead * (this.rows - 1) + l.size * 0.24 : 0;
    const W = Math.ceil(this.w + 2 * this.pad), H = Math.ceil(this.h + 2 * this.pad); this.el.setAttribute('width', String(W)); this.el.setAttribute('height', String(H)); this.el.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const m = tooth(smooth(0.3, 1, l.hand)); this.el.style.setProperty('mask-image', m); this.el.style.setProperty('-webkit-mask-image', m); this.el.style.setProperty('mask-size', '118px'); this.el.style.setProperty('-webkit-mask-size', '118px');
    // the lamp says it while it is being written: every letter in its own slot of the voice (Director.talk), and within that slot stroke by stroke
    this.parts = []; const drawn = this.manner === 'drawn';
    set.letters.forEach((e, i) => { const from = (i + e.word) / SPEAK, span = (drawn ? 1.25 : 0.4) / SPEAK, all = e.g.strokes.reduce((a, k) => a + (k.dot ? 60 : 60 + k.len ** 0.82), 0); let t = 0; e.g.strokes.forEach((k, j) => { const d = k.dot ? 60 : 60 + k.len ** 0.82; this.parts.push({ letter: i, stroke: j, from: from + (t / all) * span, to: from + ((t + d) / all) * span }); t += d; }); });
    this.total = this.parts.length ? this.parts[this.parts.length - 1].to : 0;
    return this;
  }
  /** Outlines of all strokes, for one of the few drawings between which a hand made line trembles. */
  private strokes(boil: number): string[] {
    return (this.drawn[boil] ??= this.parts.map((p) => outline(this.set.letters[p.letter].g.strokes[p.stroke], this.at(p.letter, boil), this.ink)));
  }
  private at(i: number, boil: number): ReturnType<typeof stand> {
    const l = this.set.letters[i], { size, hand, lead = 1.3, seed = 0 } = this.look, r = l.row, h = (n: number): number => { const v = Math.sin((n + seed) * 91.7 + r * 13.1) * 43758.5; return v - Math.floor(v) - 0.5; };
    const mid = this.w / 2, x = l.x * this.ink.scale - mid, tilt = (h(1) * 0.03 + h(2 + boil) * 0.004) * hand, up = h(7) * 0.1 * size * hand;
    const s = stand(l, i + seed, this.pad, this.pad + this.base + r * lead * size + up + x * tilt, this.ink, boil); s.turn -= tilt; return s;
  }
  /** age = seconds since the words began to appear; clock = the clock of things made by hand; left = seconds since they began to go (-1: they stay). */
  draw(age: number, clock: number, left = -1, still = false): void {
    if (!this.parts.length || age < 0) { this.show('', '', 0); return; }
    const m = this.manner, gone = left < 0 ? 1 : 1 - clamp(left / 0.16, 0, 1), boil = this.look.hand > 0.3 && !still && age > this.total ? Math.floor(clock * 4 + 1e-3) % BOILS : 0;
    if (m === 'fade' || m === 'now' || age >= this.total) { this.show(`all${boil}`, '', (m === 'fade' ? clamp(age / 0.24, 0, 1) : 1) * gone, () => this.strokes(boil).join('')); return; }
    let n = 0; while (n < this.parts.length && this.parts[n].to <= age) n++;
    if (m === 'set') { while (n < this.parts.length && n && this.parts[n].letter === this.parts[n - 1].letter) n++; this.show(`set${n}`, '', gone, () => this.strokes(0).slice(0, n).join('')); return; }
    const p = this.parts[n], l = p && this.set.letters[p.letter];
    this.show(`n${n}`, p && age > p.from ? outline(l.g.strokes[p.stroke], this.at(p.letter, 0), this.ink, (age - p.from) / (p.to - p.from)) : '', gone, () => this.strokes(0).slice(0, n).join(''));
  }
  private tipped = ''; private seen = -1;
  private show(key: string, tip: string, opacity: number, d: () => string = () => ''): void {
    if (key !== this.shown) { this.shown = key; this.all.setAttribute('d', d()); }
    if (tip !== this.tipped) { this.tipped = tip; this.tip.setAttribute('d', tip); }
    const o = Math.round(opacity * 100) / 100; if (o !== this.seen) { this.seen = o; this.el.style.opacity = String(o); this.el.style.visibility = o ? '' : 'hidden'; }
  }
  /** Put the top left corner of the block here (px). */
  put(x: number, y: number, more = ''): this { this.el.style.transform = `translate(${(x - this.pad).toFixed(2)}px, ${(y - this.pad).toFixed(2)}px)${more}`; return this; }
}
