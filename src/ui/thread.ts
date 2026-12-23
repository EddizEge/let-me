/**
 * The red cord of the lamp, when it comes for the button: out of the lamp in the picture, around a corner of the card, taut. Slack it hangs in a bow; taut it is
 * a straight line that hums for a moment. So one sees from afar who takes the card away, and who presses it from then on.
 */
import { clamp, lerp } from '../math';

const NS = 'http://www.w3.org/2000/svg'; export const RED = '#D2331D';
export interface Spot { x: number; y: number }
export interface Pull {
  /** Where it comes from and where it is tied, px. */ from: Spot; to: Spot;
  /** How much of its way it has come, 0..1. */ reach: number; /** 0 slack .. 1 taut */ taut: number;
  /** Seconds since it was last pulled taut: it hums. */ hum: number; /** 1 = the end is an open loop */ loop: number; /** thickness, px */ wide: number; /** It hangs through to the right, whatever gravity says (over the planet there is none). */ right?: boolean;
}

export class Thread {
  readonly el: SVGSVGElement; private readonly paths: SVGPathElement[]; private was = '';
  constructor(root: Element) {
    this.el = document.createElementNS(NS, 'svg'); this.el.id = 'thread'; this.el.setAttribute('aria-hidden', 'true');
    this.paths = [['#050308', '0.26'], [RED, '1'], ['#F2856B', '0.6']].map(([stroke, opacity]) => { const p = document.createElementNS(NS, 'path'); for (const [k, v] of Object.entries({ fill: 'none', stroke, opacity, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) p.setAttribute(k, v); this.el.append(p); return p; }); root.append(this.el);
  }
  draw(p: Pull | null, t: number): void {
    const d = p && p.reach > 0.01 ? this.path(p, t) : ''; if (d === this.was) return; this.was = d; this.el.style.visibility = d ? 'visible' : 'hidden'; if (!p || !d) return;
    this.paths.forEach((e, i) => { e.setAttribute('d', d); e.setAttribute('stroke-width', (p.wide * [1.9, 1, 0.3][i]).toFixed(2)); e.setAttribute('transform', i === 0 ? `translate(${(p.wide * 0.6).toFixed(1)} ${(p.wide * 1.5).toFixed(1)})` : i === 2 ? `translate(${(-p.wide * 0.2).toFixed(1)} ${(-p.wide * 0.2).toFixed(1)})` : ''); });
    this.paths[2].setAttribute('stroke-dasharray', `${(p.wide * 1.7).toFixed(1)} ${(p.wide * 2.3).toFixed(1)}`); // two strands, twisted
  }
  private path({ from: a, to: b, reach, taut, hum, loop, wide, right }: Pull, t: number): string {
    const e: Spot = { x: lerp(a.x, b.x, reach), y: lerp(a.y, b.y, reach) }, dx = e.x - a.x, dy = e.y - a.y, len = Math.hypot(dx, dy) || 1, s = dx < 0 || right ? 1 : -1, nx = (s * dy) / len, ny = (-s * dx) / len; // the way it hangs through
    const bow = (1 - taut) * clamp(len * 0.17, 16, 130), fly = (1 - reach) * Math.min(len * 0.16, 60) + loop * 5, shake = 7 * Math.exp(-hum * 8) * Math.cos(hum * 70), n = 26, pts: Spot[] = [];
    for (let i = 0; i <= n; i++) { const u = i / n, o = bow * 4 * u * (1 - u) + fly * Math.sin(u * 8.5 - t * 15) * u * (1 - u * 0.55) + shake * Math.sin(Math.PI * u); pts.push({ x: lerp(a.x, e.x, u) + nx * o, y: lerp(a.y, e.y, u) + ny * o }); }
    const f = (q: Spot): string => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`, last = pts[n], r = wide * 5.4 * loop; let d = `M${f(pts[0])}`;
    for (let i = 1; i < n; i++) d += `Q${f(pts[i])} ${f({ x: (pts[i].x + pts[i + 1].x) / 2, y: (pts[i].y + pts[i + 1].y) / 2 })}`;
    return `${d}L${f(last)}${r > 1 ? `a${(r * 1.25).toFixed(1)} ${r.toFixed(1)} 24 1 1 -0.6 0.5` : ''}`;
  }
}
