/** The viewer has put the lamp out, and in the dark the morning comes. In it hang the name of the piece and, a little later, who made it; the brighter it gets, the more shade lies behind them. The cord lights the lamp again, and all of it goes. */
import type { Frame } from '../contracts';
import type { Director } from '../director';
import { clamp, smooth } from '../math';
import { Ease } from './ease';
import { tall } from './keep';
import { logo } from './logo';
import type { Place } from './place';
import type { NAMES } from './text';
import { Words } from './words';

/** Seconds after the click: the name, the credits, the sun. */
const NAME = 2.6, MADE = 4.2, SUN = [2.2, 5] as const;
export class Title {
  private readonly box = document.createElement('div'); private readonly veil = document.createElement('div'); private fit = { key: '', size: 0, wide: 0 }; private readonly name: SVGSVGElement; private readonly rows: Words[]; private readonly art = logo(); private readonly there = new Ease(0); private age = -1; private cuts = 0; private was = ''; private shade = '';
  constructor(root: Element) {
    this.box.id = 'title'; root.append(this.box); this.veil.className = 'veil'; this.box.append(this.veil); const ns = 'http://www.w3.org/2000/svg', l = this.art, path = document.createElementNS(ns, 'path'); this.name = document.createElementNS(ns, 'svg');
    this.name.setAttribute('viewBox', `0 0 ${l.w} ${l.h}`); this.name.setAttribute('role', 'img'); this.name.setAttribute('aria-label', 'Let Me'); path.setAttribute('d', l.d); this.name.append(path); this.box.append(this.name); this.rows = [0, 1, 2].map(() => new Words(this.box));
  }
  /** Upright: edge = the front of the table, px. */
  update(f: Frame, d: Director, p: Place, n: (typeof NAMES)['en'], edge: number): void {
    const on = d.ended >= 0; if (on) this.age = d.ended; if (this.cuts !== d.cuts) { this.cuts = d.cuts; this.there.set(0); } if (on) this.there.set(1);
    const o = this.there.to(on ? 1 : 0, 0.4, f.t).at(f.t), show = o > 0.004 && this.age > SUN[0] ? 'visible' : 'hidden'; if (show !== this.was) this.box.style.visibility = this.was = show; if (show === 'hidden') { for (const w of this.rows) w.draw(0, 0, 9); return; }
    const wideTall = p.tall && p.w >= 520, w = p.tall ? Math.min(p.w * 0.5, p.h * (wideTall ? 0.235 : 0.27)) : Math.min(p.w * 0.25, p.h * 0.5), h = (w * this.art.h) / this.art.w, top = edge + Math.max(14, p.h * 0.02), foot = p.h - (p.tall ? Math.max(18, p.h * 0.026) : 92), gap = 0.36, lead = 1.24;
    const key = `${p.w}|${p.h}|${edge.toFixed(0)}|${n.credits[0]}`, room = (v: number): number => v * (wideTall ? 0.8 : p.tall ? 0.9 : 1.3), high = (v: number, wd: number): number => h + room(v) + n.credits.reduce((a, t) => a + (t ? (tall(t, v, wd, p.align) - v) * (lead / 1.3) + v * (1 + gap) : 0), -v * gap);
    if (key !== this.fit.key) { // as large as there is room for
      const wd = (v: number): number => (p.tall ? Math.min(p.w * 0.88, v * (wideTall ? 34 : 27)) : Math.min(p.wide, v * 22)); let size = clamp(p.size * (wideTall ? 0.7 : p.tall ? 0.785 : 0.81), 17, 42); while (size > 13.5 && high(size, wd(size)) > foot - (p.tall ? top : p.h * 0.1)) size *= 0.97; this.fit = { key, size, wide: wd(size) };
    }
    const { size, wide } = this.fit; this.rows.forEach((r, i) => r.write({ text: n.credits[i], size, wide, align: p.align, hand: 1, seed: 40 + i, lead })); const all = high(size, wide);
    let y = p.tall ? top + Math.max(0, foot - top - all) * 0.35 : p.h * 0.48 - all * 0.52, at = MADE; const x = (v: number): number => (p.tall ? (p.w - v) / 2 : p.x);
    // the sun reaches the legs under the table and the wall beside it: shade from below (upright) or from the side, without an edge
    const sun = smooth(SUN[0], SUN[1], this.age), full = p.tall ? 1 - y / p.h + 0.012 : (p.x + wide) / p.w, soft = p.tall ? 0.13 : 0.3, look = `linear-gradient(to ${p.tall ? 'top' : 'right'}, ${[0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1].map((k) => `rgb(10 7 9 / ${((p.tall ? 0.76 : 0.7) * (1 - smooth(0, 1, k))).toFixed(3)}) ${((full + soft * k) * 100).toFixed(1)}%`).join(', ')})`;
    if (look !== this.shade) this.veil.style.background = this.shade = look; this.veil.style.width = p.w + 'px'; this.veil.style.height = p.h + 'px'; this.veil.style.opacity = sun.toFixed(3);
    this.box.style.opacity = o.toFixed(3); this.name.style.cssText = `width: ${w.toFixed(1)}px; height: ${h.toFixed(1)}px; transform: translate(${(x(w) - (p.tall ? 0 : w * 0.02)).toFixed(1)}px, ${y.toFixed(1)}px); opacity: ${smooth(NAME, NAME + 1.1, this.age).toFixed(3)}`; y += h + room(size);
    for (const r of this.rows) { r.put(x(r.w), y).draw(this.age - at, f.t, -1, d.calm); y += r.h + size * gap; at += r.time + 0.3; }
  }
}
