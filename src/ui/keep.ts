/**
 * The last question: four small cards, cut from the same paper as the first 'Continue'. This time nobody presses for you, and nobody hurries you:
 * they are put down one after another and then they lie still. The one under the pointer rises a little (and the lamp leans towards what it means, Director.aim); the one
 * that is taken gets the pencil round its words, the others turn over and fall off the table. Real buttons: Tab, arrows, 1-4, Space.
 */
import type { Frame } from '../contracts';
import type { Director } from '../director';
import { clamp, lerp } from '../math';
import { breath, Card, fibres } from './button';
import { Ease, out } from './ease';
import { compose } from './letters';
import type { Place } from './place';

interface Box { x: number; y: number; w: number; h: number }
/** Where the question and its cards stand: size of the letters, the words' upper edge for a block of a given height, the middles of the cards. */
export interface Table { size: number; wide: number; /** no room for both sentences above the cards: the question stands alone */ short: boolean; top: (all: number) => number; cards: Box[] }
/** Seconds: they begin to be put down so long before they can be taken; one after another; how long the chosen one stays. */
const EARLY = 1.6, EACH = 0.25, STAY = 3.5, TILT = [-0.9, 0.7, 0.8, -0.6];

/** How high a block of words will be, px. */
export const tall = (text: string, size: number, wide: number, align: 'left' | 'center'): number => size * (1 + 1.3 * (compose(text, (wide * 1000) / size, align, 0).rows.length - 1));
/** edge = upright: the front of the table, px. The cards do not depend on what is being said: nothing moves when the lamp answers. */
export function table(p: Place, question: string[], edge: number): Table {
  const grid = (x: number, y: number, w: number, h: number, g: number, cols = 2): Box[] => [0, 1, 2, 3].map((i) => ({ x: x + w / 2 + (i % cols) * (w + g), y: y + h / 2 + Math.floor(i / cols) * (h + g), w, h })), block = (size: number, wide: number, texts = question): number => texts.reduce((a, t) => a + tall(t, size, wide, p.align), 0) + size * 0.62 * (texts.length - 1);
  if (p.tall) {
    const cols = p.w >= 520 && p.w / p.h > 0.6 ? 4 : 2, size = p.size * 0.9, side = Math.max(16, p.w * 0.045), g = clamp(p.h * 0.0165, 11, 20), foot = Math.max(14, p.h * 0.026), h = clamp(Math.min(p.h * 0.082, cols === 2 ? (p.h - foot - edge - size * 2.5 - g) / 2 : 1e3), 56, 116), w = Math.min((p.w - 2 * side - g * (cols - 1)) / cols, h * 2.9), y = p.h - foot - (cols === 2 ? 2 * h + g : h), low = y - size * (h > 57 ? 0.6 : 0.4), wide = Math.min(p.w - 28, size * (cols === 4 ? 24 : 17));
    return { size, wide, short: low - block(size, wide) < edge + size * 0.7, top: (all) => Math.min(low - all, Math.max(edge + size * 0.7, (edge + low - all) / 2)), cards: grid((p.w - cols * w - g * (cols - 1)) / 2, y, w, h, g, cols) };
  }
  const size = p.size * (p.h < 520 ? 0.92 : 1), wide = p.wide, g = clamp(p.h * 0.021, 13, 26), h = clamp(p.h * 0.11, 60, 156), w = Math.min(Math.max((Math.min(wide * 1.12, p.w * 0.4 - p.x) - g) / 2, h * 2.1), h * 2.75), all = block(size, wide);
  const y = Math.max(size * 1.1, Math.min(p.y, p.h - Math.max(14, p.h * 0.05) - 2 * h - g - size - all)); return { size, wide, short: false, top: () => y, cards: grid(p.x, y + all + size, w, h, g) };
}

export class Keeps {
  private readonly cards: { el: HTMLButtonElement; glow: HTMLElement; lies: HTMLElement; shade: HTMLElement; card: Card; rise: Ease; press: Ease; was: string }[];
  /** The card under the pointer or the finger, the one with the keyboard on it, the one that is pressed, the one that was pressed a moment too early. */
  private over = -1; private focus = -1; private down = -1; private early = -1; private byKey = false;
  private boxes: Box[] = []; private seen = false; private key = '';
  constructor(root: Element, private readonly d: Director, begin: () => void) {
    const make = (c: string, to: Element): HTMLElement => { const e = document.createElement('div'); e.className = c; to.append(e); return e; };
    this.cards = [0, 1, 2, 3].map((i) => {
      const el = document.createElement('button'); el.type = 'button'; el.className = 'keep'; el.dataset.own = ''; root.append(el);
      const glow = make('glow', el), lies = make('lies', el), shade = make('shade', lies), card = new Card(lies, 'go', fibres(), `-k${i}`, 31 + i * 9);
      el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') this.over = i; }); el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && this.over === i) this.over = this.down = -1; });
      el.addEventListener('mousedown', (e) => e.preventDefault()); // only the keyboard brings the focus here
      el.addEventListener('pointerdown', (e) => { if (e.button !== 0 || !this.live) return; begin(); this.byKey = false; this.over = this.down = i; });
      // a finger may wander over the cards and think; the one under it when it lifts is the one
      el.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' && this.down >= 0) this.over = this.down = this.at(e.clientX, e.clientY); });
      el.addEventListener('pointerup', (e) => { const n = this.down; this.down = -1; if (e.pointerType !== 'mouse') this.over = -1; begin(); if (n >= 0) this.take(n); }); el.addEventListener('pointercancel', () => { this.over = this.down = -1; });
      el.addEventListener('click', (e) => { if (e.detail === 0) { begin(); this.byKey = true; this.take(i); } }); // keys, screen readers
      el.addEventListener('focus', () => { if (el.matches(':focus-visible')) this.focus = i; }); el.addEventListener('blur', () => { if (this.focus === i) this.focus = -1; });
      return { el, glow, lies, shade, card, rise: new Ease(0), press: new Ease(0), was: '' };
    });
    addEventListener('keydown', (e) => {
      if (!this.live || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; const n = '1234'.indexOf(e.key), on = this.focus, go = (i: number): void => { e.preventDefault(); this.focus = i; this.cards[i].el.focus({ focusVisible: true } as FocusOptions); };
      if (e.key.length === 1 && n >= 0) { begin(); this.byKey = true; this.take(n); } else if (e.key.startsWith('Arrow')) go(on < 0 ? 0 : e.key === 'ArrowLeft' ? on & 2 : e.key === 'ArrowRight' ? on | 1 : e.key === 'ArrowUp' ? on & 1 : on | 2); else if (on < 0 && (e.key === ' ' || e.key === 'Enter') && !(e.target as Element | null)?.closest?.('[data-own]')) go(0);
    });
  }
  /** The cards lie there and nothing has been taken. */
  private get live(): boolean { const d = this.d; return d.now.gesture === 'choose' && d.done < 0 && d.since >= d.now.ready - EARLY + 4 * EACH; }
  private at(x: number, y: number): number { return this.boxes.findIndex((b) => Math.abs(x - b.x) <= b.w / 2 + 4 && Math.abs(y - b.y) <= b.h / 2 + 4); }
  private take(i: number): void { if (!this.live) return; if (this.d.open) this.d.pick(i); else this.early = i; }

  update(f: Frame, p: Place, t: Table | null): void {
    const d = this.d, keeps = d.now.keeps, first = d.now.ready - EARLY, on = !!t && !!keeps && d.since >= first && d.done < STAY + 0.4;
    if (!on && t && keeps && d.done < 0) { const i = Math.floor(d.since - 2); if (i >= 0 && i < 4) { const b = t.cards[i], [small, large] = keeps[i].card[d.lang], c = this.cards[i].card; c.dress(b.w, b.h, b.h * 0.4); c.pair(small, large, f.t, 0, true, keeps[i].id === 'word'); } } // (cut out one by one while nobody waits for them)
    if (!on) { if (this.seen) { this.seen = false; this.over = this.down = this.early = this.focus = -1; for (const c of this.cards) { c.el.style.visibility = c.was = 'hidden'; if (document.activeElement === c.el) c.el.blur(); } } return; }
    this.seen = true; this.boxes = t.cards; const key = `${d.cuts}`; if (key !== this.key) { this.key = key; this.early = -1; for (const c of this.cards) { c.rise.set(0); c.press.set(0); } }
    if (this.early >= 0 && d.open) { d.pick(this.early); this.early = -1; }
    const live = this.live, aim = this.over >= 0 ? this.over : this.focus, done = d.done; if (done < 0) d.aim = live ? aim : -1;
    let turn = 0;
    this.cards.forEach((c, i) => {
      const b = t.cards[i], [small, large] = keeps[i].card[d.lang], age = d.since - first - i * EACH, mine = d.picked === i, step = Math.floor(age * 12 + 0.01), order = mine ? 0 : turn++;
      const rise = c.rise.to((done < 0 && live && aim === i) || (done >= 0 && mine) ? 1 : 0, this.byKey ? 0 : 0.18, f.t).at(f.t), dip = c.press.to((done < 0 && (this.down === i || this.early === i)) || (mine && done >= 0 && done < 0.1) ? 1 : 0, this.byKey ? 0 : this.down === i ? 0.1 : 0.2, f.t).at(f.t);
      let x = 0, y = -6 * rise + 7 * dip, a = lerp(TILT[i] * (b.h < 64 ? 0.6 : 1), 0, rise), s = 1 + 0.03 * rise - 0.04 * dip, lift = 0.7 * rise, seen = age < 0 ? 0 : 1, flip = 0, ring = 0;
      if (d.calm) seen = clamp(age / 0.2, 0, 1); else if (age >= 0 && step < 4 && done < 0) [x, y, a, s, lift] = step < 2 ? [9, -13, a - 5, 1.05, 1] : [-3, 3, a + 2.4, 1.01, 0.35];
      if (done >= 0 && mine) {
        ring = out((done - 0.04) / 0.5); const q = done - STAY; if (q > 0) { const j = Math.floor(q * 12 + 0.01); if (d.calm) seen = 1 - clamp(q / 0.16, 0, 1); else if (j < 1) { y -= 9; a += 3; lift = 0.7; } else if (j < 2) { y -= 28; x += 9; a += 8; lift = 1; seen = 0.55; } else seen = 0; }
      } else if (done >= 0) { // it turns over, there is nothing on its back, and it falls
        const q = Math.floor((done - 0.3 - 0.14 * order) * 24) / 24; if (d.calm) seen = 1 - clamp((done - 0.1) / 0.25, 0, 1); else if (q > 0) { flip = Math.min(1, q / 0.36) * 180; lift = 1; y += -46 * Math.sin(Math.PI * clamp(q / 0.36, 0, 1)) + (q > 0.2 ? 2300 * (q - 0.2) ** 2 : 0); x += (i % 2 ? 1 : -1) * 46 * q; a += (i % 2 ? 1 : -1) * 70 * Math.max(0, q - 0.1); if (b.y + y > p.h + b.h) seen = 0; }
      }
      const glow = mine ? breath(done - 0.02) : 0, show = seen > 0.004 || glow > 0.004 ? 'visible' : 'hidden'; if (show !== c.was) c.el.style.visibility = c.was = show; if (show === 'hidden') return;
      Object.assign(c.el.style, { width: b.w.toFixed(0) + 'px', height: b.h.toFixed(0) + 'px', transform: `translate(${(b.x - b.w / 2).toFixed(1)}px, ${(b.y - b.h / 2).toFixed(1)}px)`, pointerEvents: live ? 'auto' : 'none' }); c.el.tabIndex = live ? 0 : -1; const label = `${small} ${large}`; if (c.el.getAttribute('aria-label') !== label) c.el.setAttribute('aria-label', label);
      c.card.dress(b.w, b.h, b.h * 0.4); c.card.pair(small, large, f.t, ring, flip < 90, keeps[i].id === 'word'); c.lies.style.opacity = seen.toFixed(2); c.glow.style.opacity = glow.toFixed(3); c.glow.style.transform = `scale(${lerp(1.3, 0.9, glow).toFixed(3)})`;
      c.lies.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${a.toFixed(2)}deg) scale(${s.toFixed(4)})${flip ? ` rotateX(${flip.toFixed(1)}deg)` : ''}`;
      const off = lift * 14 + (1 - dip) * 4; c.shade.style.transform = `translate(${(off * 0.35).toFixed(1)}px, ${off.toFixed(1)}px)`; c.shade.style.opacity = flip ? '0' : String(lerp(0.75, 0.42, Math.min(1, lift)) * lerp(1, 0.75, dip));
    });
  }
}
