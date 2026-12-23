/**
 * 'Pull.' once more. The last cord hangs in the light and nobody touches it: after four seconds the small tag of the first picture slides down on it and stays above the
 * bead (below it stands the globe). It goes with the click.
 */
import type { Frame } from '../contracts';
import type { Director } from '../director';
import { clamp, type Vec3 } from '../math';
import { lampAt } from '../scenes/kitchen/lamp';
import { Card, fibres } from './button';
import { out } from './ease';
import { Words } from './words';

/** mm; how far above the bead its middle hangs; seconds after the cord is ready. */
const W = 170, H = 96, UP = 0.085, WAITS = 4, SLIDE = 0.5;
export class Tag {
  private readonly el = document.createElement('div'); private readonly card: Card; private readonly word: Words; private was = '';
  constructor(root: Element) {
    this.el.id = 'tag26'; this.card = new Card(this.el, 'go', fibres(), '-tag', 23); this.card.dress(W, H, 40); this.word = new Words(this.el); root.append(this.el);
    this.word.el.style.color = '#2A221C';
  }
  /** at: where a point of the room is on the screen (px). */
  update(f: Frame, d: Director, text: string, at: (p: Vec3) => [number, number]): void {
    const t = d.since - d.now.ready - WAITS, there = d.now.id === 'end' && t >= 0 && !d.film; if ((there ? '' : 'hidden') !== this.was) this.el.style.visibility = this.was = there ? '' : 'hidden'; if (!there) return;
    const { bead: b, eye } = lampAt(f, 2026), [x, y] = at(b), [, y2] = at([b[0], b[1] - 0.1, b[2]]), [ex, ey] = at(eye), k = Math.abs(y2 - y) / 100, l = Math.hypot(x - ex, y - ey) || 1, s = Math.floor(t * 12 + 1e-3) / 12, k1 = d.calm ? 1 : out(s / SLIDE), hop = d.calm || s < SLIDE ? 0 : 9 * Math.exp(-(s - SLIDE) * 7) * Math.abs(Math.sin((s - SLIDE) * 13));
    const far = Math.min(l, (l - 2 * UP * 1000 * k) * (1 - k1) + (UP * 1000 + hop) * k), ux = (ex - x) / l, uy = (ey - y) / l, lean = (Math.atan2(ux, -uy) * 180) / Math.PI + f.cord.swing[0] * 60 - 4 + (1 - k1) * 9;
    this.word.write({ text, size: 60, wide: 1e4, align: 'center', hand: 1, weight: 96, seed: 7 }).draw(9, f.t, -1, d.calm); this.word.put((W - this.word.w) / 2, H / 2 + 3 - this.word.base * 0.62);
    this.el.style.opacity = String(clamp(d.calm ? t / 0.3 : s / 0.17 + 0.3, 0, 1)); this.el.style.transform = `translate(${(x + ux * far).toFixed(2)}px, ${(y + uy * far).toFixed(2)}px) rotate(${lean.toFixed(2)}deg) scale(${k.toFixed(4)}) translate(${-W / 2}px, ${-H / 2}px)`;
  }
}
