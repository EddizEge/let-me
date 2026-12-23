/**
 * Only when the piece plays itself for a film (?film&auto): a plain pointer that plays the viewer. It works hard, then less, then it lies in the corner for half of
 * the film, and in the end it moves twice more: to the card it keeps, and to the cord. Where it is follows from the story's clock alone, so the film comes out the same twice.
 */
import type { Director } from '../director';
import { clamp, lerp, smooth } from '../math';
import { inOut } from './ease';
import { logo } from './logo';
import type { Place } from './place';
import { tooth, Words } from './words';

/** How the lamp goes on: in three uneven steps, twelve pictures a second (src/scenes/kitchen/lamp.ts). */
const glow = (s: number): number => { const q = Math.floor(s * 12 + 1e-3) / 12; return q < 0 ? 0 : q < 0.09 ? 0.45 : q < 0.2 ? 0.16 : q < 0.33 ? 0.72 : q < STAY ? 1 : q < STAY + 0.09 ? 0.3 : 0; }, STAY = 2.95;
/**
 * The end of the film: the name of the piece in the light of the lamp, below it what to do and where (the last line). It goes on as soon as it can be
 * seen, stands for more than two and a half seconds and goes out with the lamp. light(s) = whoever has a clock of their own says how long it has been on.
 */
export function card(texts: string[], p: Place): HTMLElement & { light(s: number): void } {
  const box = document.createElement('div'), lit = document.createElement('div'), u = Math.min(p.w, p.h * 1.25), l = logo(), ns = 'http://www.w3.org/2000/svg', name = document.createElementNS(ns, 'svg'), path = document.createElementNS(ns, 'path');
  box.style.cssText = 'position: absolute; inset: 0; pointer-events: none'; box.append(lit);
  lit.style.cssText = 'position: absolute; inset: 0; opacity: 0; color: #F6EDDA';
  const w = u * 0.64, h = (w * l.h) / l.w, rows = texts.slice(1).map((t, i) => { const last = i === texts.length - 2, q = new Words(lit), size = Math.min(u * (last ? 0.057 : 0.054), (p.w * 0.86) / (t.length * 0.47)); q.el.style.cssText = 'position: absolute; left: 0; top: 0; overflow: visible; fill: currentColor'; q.write({ text: t, size, wide: 1e5, align: 'center', hand: last ? 0 : 1, weight: 84, track: last ? 14 : 0, seed: 60 + i }).draw(99, 0, -1, true); return q; });
  name.setAttribute('viewBox', `0 0 ${l.w} ${l.h}`); path.setAttribute('d', l.d); name.append(path); lit.append(name);
  let y = p.h * 0.475 - (h + u * 0.1 + rows.reduce((a, r) => a + r.h + u * 0.03, 0)) / 2; name.style.cssText = `position: absolute; left: ${((p.w - w) / 2).toFixed(1)}px; top: ${y.toFixed(1)}px; width: ${w.toFixed(1)}px; height: ${h.toFixed(1)}px; fill: currentColor`; 
  // the lamp hangs above the picture; its cord comes down between the two words
  const cx = (p.w - w) / 2 + (l.mid / l.w) * w, end = y + h * 0.66, cone = document.createElement('div'), cord = document.createElementNS(ns, 'svg'); y += h + u * 0.1;
  cone.style.cssText = `position: absolute; left: ${(cx - u).toFixed(1)}px; top: ${(-u * 0.12).toFixed(1)}px; width: ${(2 * u).toFixed(1)}px; height: ${(p.h * 1.02).toFixed(1)}px; filter: blur(${(u * 0.055).toFixed(1)}px)`; cone.innerHTML = '<div style="position: absolute; inset: 0; clip-path: polygon(43% 0, 57% 0, 96% 100%, 4% 100%); background: linear-gradient(rgb(214 156 88 / .5), rgb(150 104 56 / .36) 40%, rgb(96 64 34 / .2) 75%, rgb(60 40 20 / 0))"></div>';
  cord.style.cssText = 'position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible'; cord.innerHTML = `<path d="M${cx.toFixed(1)} ${(-0.1 * p.h).toFixed(1)}V${end.toFixed(1)}" stroke="#C8321F" stroke-width="${(u * 0.0052).toFixed(2)}"/><circle cx="${cx.toFixed(1)}" cy="${end.toFixed(1)}" r="${(u * 0.0125).toFixed(2)}" fill="#D9A865"/>`; for (const m of ['mask-image', '-webkit-mask-image']) cone.style.setProperty(m, tooth(0.4)); lit.prepend(cone, cord); // (paper grain: a smooth dark gradient falls into bands in a video)
  for (const r of rows) { r.put((p.w - r.w) / 2, y); y += r.h + u * 0.03; }
  let from = -1, own = true; const light = (s: number): void => { lit.style.opacity = String(glow(s)); cord.style.transform = `translateY(${(u * 0.022 * smooth(STAY - 0.3, STAY - 0.02, s)).toFixed(2)}px)`; };
  const tick = (now: number): void => { if (!own || (from >= 0 && !box.isConnected)) return; requestAnimationFrame(tick); if (from < 0 && box.isConnected && getComputedStyle(box).visibility === 'visible') from = now; if (from >= 0) light((now - from) / 1000); }; requestAnimationFrame(tick);
  return Object.assign(box, { light: (s: number) => { own = false; light(s); } });
}

type Spot = [number, number];
/** The last cord of the film: the pointer sets out and touches the bead, seconds of the beat 'end' (it is pulled at 4.4, Director). */
export const END = { go: 2.6, touch: 4.2 };

export class Film {
  private readonly arrow: SVGSVGElement;
  constructor(root: Element) {
    this.arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.arrow.id = 'pointer'; this.arrow.setAttribute('viewBox', '0 0 24 32'); this.arrow.innerHTML = '<path d="M2 1.500V24L7.600 18.700L11.300 27.400L15.100 25.800L11.500 17.300H19.200Z" fill="#fff" stroke="#111" stroke-width="1.500" stroke-linejoin="round"/>'; root.append(this.arrow);
  }
  /** go: where the button is just now; keep: the card that will be taken in the end. */
  update(d: Director, p: Place, bead: { x: number; y: number }, go: { x: number; y: number }, keep: { x: number; y: number; w: number; h: number } | null): void {
    const b = p.button, on: Spot = [b.x + b.w * 0.1, b.y + b.h * 0.12], by: Spot = [b.x + b.w * 0.36, Math.min(b.y + b.h * 0.78, p.h - 44)], past: Spot = [b.x + b.w * 0.72, b.y - b.h * 0.5], corner: Spot = [p.w * 0.9, p.h * 0.93], cord: Spot = [bead.x + 1, bead.y - 2];
    const s = d.since, o = d.done, r = d.now.ready, way = (x: number, a: number, z: number, from: Spot, to: Spot): Spot => { const k = inOut((x - a) / (z - a)); return [lerp(from[0], to[0], k), lerp(from[1], to[1], k) - Math.sin(Math.PI * k) * 0.06 * Math.hypot(to[0] - from[0], to[1] - from[1])]; };
    const card: Spot = keep ? [keep.x + keep.w * 0.24, keep.y + keep.h * 0.16] : corner; let at: Spot;
    switch (d.now.id) {
      case 'lamp': at = d.ended >= 0 ? way(d.ended, 0.4, 1.6, cord, corner) : o < 0 ? cord : way(o, 0.7, 2.3, cord, by); break;
      case 'work': case 'kid': case 'mother': case 'three': at = o < 0 ? way(s, r - 0.75, r + 0.15, by, on) : way(o, 0.6, 1.5, on, by); break;
      case 'shout': { // it holds, it is shaken off, it tries once more, and gives up
        const u = d.turn, up: Spot = [go.x + b.w * 0.1, go.y + b.h * 0.12]; at = o >= 0 ? way(o, 0.8, 2.6, past, corner) : u < 0 ? way(s, r - 0.6, r + 0.9, by, on) : u < 1.2 ? on : d.left > 1.6 ? way(u, 3.3, 4.1, on, [lerp(on[0], up[0], 0.5), lerp(on[1], up[1], 0.5)]) : past; break; }
      case 'call': { const a = d.now.alone![0], q = d.now.asks![0].from; at = s < a + 0.5 ? way(s, q + 0.3, a - 0.15, corner, on) : way(s, a + 0.5, a + 1.7, on, corner); break; } // it reaches for 'Answer' once, and comes too late
      case 'keep': at = way(s, r - 0.7, r + 0.8, corner, card); break;
      case 'end': at = way(s, END.go, END.touch, card, cord); break;
      default: at = corner;
    }
    const down = d.holding || (d.beat === 0 && o < 0 && d.ended < 0.2) || (d.now.id === 'keep' && o >= 0 && o < 0.25) || (d.now.id === 'end' && s > END.touch);
    this.arrow.style.transform = `translate(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px) scale(${(down ? 0.9 : 1) * clamp(p.size / 25, 0.9, 2)})`;
  }
}
