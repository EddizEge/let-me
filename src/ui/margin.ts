/** What stands at the edges: the sound and the way back in the corners, the languages under the first picture. */
import type { Lang } from '../contracts';
import type { Director } from '../director';
import type { Sound } from '../audio/sound';
import { clamp } from '../math';
import { Ease } from './ease';
import type { Stroke } from './letters';
import { outline } from './pen';
import type { Place } from './place';
import { NAMES } from './text';
import { Words } from './words';

/** A small drawing with the same pencil: points in px, one list per stroke. */
const sketch = (lists: number[][], weight = 1.7, seed = 4): string => lists.map((pts, i) => {
  const p: number[] = [pts[0], -pts[1]]; let len = 0;
  for (let k = 2; k < pts.length; k += 2) { const dx = pts[k] - pts[k - 2], dy = pts[k + 1] - pts[k - 1], l = Math.hypot(dx, dy), n = Math.max(1, Math.round(l / 1.6)); for (let j = 1; j <= n; j++) p.push(pts[k - 2] + (dx * j) / n, -(pts[k - 1] + (dy * j) / n)); len += l; }
  const s: Stroke = { pts: p.map((v) => v * 10), len: len * 10, dot: false, on: false }; return outline(s, { x: 0, y: 0, turn: 0, size: 1, lean: 0, seed: seed + i }, { hand: 0.35, weight: weight * 10, scale: 0.1 });
}).join('');
const arc = (x: number, y: number, r: number, a: number, b: number): number[] => Array.from({ length: 18 }, (_, i) => { const t = a + ((b - a) * i) / 17; return [x + Math.cos(t) * r, y + Math.sin(t) * r]; }).flat();
const svg = (d: string): string => `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="${d}"/></svg>`;

export function corners(root: Element, sound: Sound): { toggle: () => void; relabel: (l: Lang) => void } {
  const horn = [[15, 21, 19.5, 21, 26, 15.5, 26, 32.5, 19.5, 27, 15, 27, 15, 21]], on = sketch([...horn, arc(26, 24, 5.4, -0.75, 0.75), arc(26, 24, 10, -0.8, 0.8)]), off = sketch([...horn, [30, 20.5, 37, 27.5], [37, 20.5, 30, 27.5]]);
  const b = document.createElement('button'); b.type = 'button'; b.className = 'corner'; b.id = 'sound'; b.dataset.own = ''; b.style.cssText = 'left: auto; right: max(8px, env(safe-area-inset-right)); top: max(8px, env(safe-area-inset-top))'; root.append(b);
  const show = (): void => { b.innerHTML = svg(sound.muted ? off : on); b.setAttribute('aria-pressed', String(!sound.muted)); }, toggle = (): void => { sound.mute(!sound.muted); show(); };
  b.addEventListener('click', toggle); show();
  // the way back: only where there is a site around the piece (served somewhere under /play/), and not inside an article's frame
  let a: HTMLAnchorElement | null = null;
  if ((location.pathname.includes('/play/') && window.self === window.top) || /[?&]exit\b/.test(location.search)) {
    const from = document.referrer, own = from.startsWith(location.origin + '/') && new URL(from).pathname !== location.pathname;
    a = document.createElement('a'); a.className = 'corner'; a.id = 'exit'; a.dataset.own = ''; a.href = own ? from : '/'; a.style.cssText = 'left: max(8px, env(safe-area-inset-left)); top: max(8px, env(safe-area-inset-top))'; a.innerHTML = svg(sketch([[16.5, 16.5, 31.5, 31.5], [31.5, 16.5, 16.5, 31.5]], 1.7, 9)); root.append(a);
    a.addEventListener('click', (e) => { if (!own || history.length < 2 || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); history.back(); }); // the page they left is still alive in the browser, scrolled to where it was
  }
  return { toggle, relabel: (l) => { b.setAttribute('aria-label', NAMES[l].sound); a?.setAttribute('aria-label', NAMES[l].back); } };
}

/** Where the languages begin, px from above. */
export const low = (p: Place): number => p.h - (p.tall ? clamp(p.h * 0.075, 52, 66) : 76);
export function languages(root: Element, d: Director, pick: (l: Lang) => void): { update: (on: boolean, t: number, p: Place, above?: boolean) => void } {
  const box = document.createElement('div'); box.id = 'langs'; box.dataset.own = ''; root.append(box);
  const all = (['en', 'tr', 'es'] as const).map((l) => { const b = document.createElement('button'); b.type = 'button'; b.lang = l; b.setAttribute('aria-label', { en: 'English', tr: 'Türkçe', es: 'Español' }[l]); box.append(b); b.addEventListener('click', () => pick(l)); return { l, b, w: new Words(b) }; });
  const seen = new Ease(1); let key = '';
  return { update(on, t, p, above = false) { // above: at the end of the piece a phone needs the room below for those who made it
    const o = seen.to(on ? 1 : 0, 0.3, t).at(t), k = `${o.toFixed(2)}|${d.lang}|${p.w}|${p.h}|${above}`; if (k === key) return; key = k;
    box.style.opacity = o.toFixed(2); box.style.visibility = o > 0.01 ? 'visible' : 'hidden'; const size = clamp(p.size * 0.6, 14, 24);
    for (const { l, b, w } of all) { b.setAttribute('aria-pressed', String(l === d.lang)); w.write({ text: l.toUpperCase(), size, wide: 1e4, align: 'center', hand: 1, track: 40, seed: l.charCodeAt(0) }).draw(9, 0, -1, true); w.put(26 - w.w / 2, 24 - w.base / 2); }
    box.style.transform = `translate(${(p.tall ? p.w / 2 - 78 : p.x - 14).toFixed(0)}px, ${(above ? clamp(p.h * 0.045 - 33, -6, 8) : low(p)).toFixed(0)}px)`; box.style.marginTop = above ? 'env(safe-area-inset-top)' : '';
  } };
}
