/**
 * How finely the picture is drawn. The name of the graphics card is the first guess, the time pictures really need has the
 * last word: too slow for two thirds of a second, and it goes one step down; a card that was guessed low may climb once it proves itself.
 * Also what happens when the browser takes the graphics away.
 */
import type { Quality } from './contracts';

export type Kind = 'card' | 'middle' | 'chip' | 'soft' | 'unknown'; // a card of its own; fast chips; chips inside a processor; no graphics hardware at all
export function kindOf(name: string): Kind {
  const n = name.replace(/\((?:R|TM)\)/gi, ' ').replace(/\s+/g, ' ');
  if (/swiftshader|llvmpipe|softpipe|basic render|software|\bwarp\b/i.test(n)) return 'soft';
  if (/tegra/i.test(n)) return 'middle';
  if (/nvidia|geforce|quadro/i.test(n)) return 'card';
  if (/radeon|\bamd\b|\bati\b/i.test(n)) {
    if (/\bor similar/i.test(n)) return /hd 3200/i.test(n) ? 'chip' : 'unknown'; // Firefox tells only the family
    if (/\b[6-9]\d0M\b/i.test(n) && !/\bRX\b|\bHD\b|\bR[579]\b/i.test(n)) return 'middle';
    if (/vega \d{1,2} graphics/i.test(n) || /vega (3|6|7|8|9|10|11)\b/i.test(n) || /radeon (r\d )?graphics/i.test(n)) return 'chip';
    return /\b(RX|Pro|FirePro|VII|Vega (56|64|Frontier)|R[79] (2|3|M?\d)\w*|HD [5-8][789]\d0)\b/i.test(n) ? 'card' : 'unknown';
  }
  if (/\barc\b/i.test(n)) return /\barc (pro )?[AB]\d{2,3}M?\b/i.test(n) ? 'card' : 'middle';
  if (/intel|\biris\b|\bu?hd graphics/i.test(n)) return 'chip';
  if (/apple/i.test(n)) return 'middle';
  if (/adreno.*?\b([78]\d\d|X\d)|immortalis|mali-g7\d\d|xclipse/i.test(n)) return 'middle';
  if (/adreno|mali|powervr|videocore|vivante/i.test(n)) return 'chip';
  return 'unknown';
}

/** sharp = share of the screen's own pixels (per side), most = never more than this many million pixels. */
export interface Level { quality: Quality; sharp: number; most: number }
export const LEVELS: Level[] = [
  { quality: 'high', sharp: 1, most: 3.7 }, { quality: 'high', sharp: 0.8, most: 2.4 }, { quality: 'medium', sharp: 0.85, most: 1.7 }, { quality: 'medium', sharp: 0.66, most: 1.1 },
  { quality: 'low', sharp: 0.7, most: 0.9 }, { quality: 'low', sharp: 0.55, most: 0.55 },
];
const FIRST: Record<Kind, number> = { card: 0, middle: 2, chip: 4, soft: 5, unknown: 1 };
/** ms a picture may take on average; pictures looked at, and how many of them may be late; pictures without a complaint before it may climb. */
const LIMIT = 21, WINDOW = 40, LATE = 6, PROOF = 200;
/** A browser that saves the battery shows thirty pictures a second, however light they are. */
const thirty = (ms: number): boolean => Math.abs(ms - 33.4) < 1.7;

const store = (key: string, v?: number): number => { try { if (v !== undefined) sessionStorage.setItem(key, String(v)); return Number(sessionStorage.getItem(key)) || 0; } catch { return 0; } };

export class Governor {
  level: number; readonly kind: Kind; readonly name: string; ms = 0;
  private readonly last: number[] = []; private limit = LIMIT; private slow: number[] = []; private calm = 0; private rest = 60; private top = 0; private readonly fixed: Level | null;
  constructor(gl: WebGL2RenderingContext, wish: Quality | null) {
    const info = gl.getExtension('WEBGL_debug_renderer_info'); this.name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); this.kind = kindOf(this.name);
    this.level = store('letme-hurt') ? LEVELS.length - 1 : FIRST[this.kind]; this.top = store('letme-hurt') ? this.level : 0;
    this.fixed = wish ? { quality: wish, sharp: wish === 'high' ? 1 : wish === 'medium' ? 0.8 : 0.6, most: 16 } : null;
  }
  get now(): Level { return this.fixed ?? LEVELS[this.level]; }
  /** One picture has taken ms. True when the level has changed. quiet = nothing heavy is being prepared right now. */
  tell(ms: number, quiet: boolean): boolean {
    if (this.fixed || ms > 250 || document.hidden) return false;
    if (this.rest > 0 || !quiet) { this.rest--; this.last.length = 0; return false; }
    this.last.push(ms); if (this.last.length < WINDOW) return false;
    // the few latest are somebody else's doing (a compiler, the page painting its words): one of them would cost a strong card a level for good. What most pictures need counts
    const most = this.last.splice(0).sort((a, b) => a - b).slice(0, WINDOW - LATE), mean = this.ms = most.reduce((a, b) => a + b, 0) / most.length;
    if (mean > this.limit) {
      // twice lighter and not a picture sooner: it is not the card. Back to where it began, and thirty a second it is
      if (thirty(mean)) this.slow.push(this.level); else this.slow = [];
      if (this.slow.length > 2) { this.limit = 40; this.level = this.top = this.slow[0]; this.slow = []; this.calm = 0; this.rest = 24; return true; }
      const to = Math.min(LEVELS.length - 1, this.level + (mean > LIMIT * 1.8 ? 2 : 1)); this.calm = 0; if (to === this.level) return false;
      this.level = to; this.top = to; this.rest = 24; return true; // what was too much once is not tried again
    }
    this.calm += WINDOW; if (this.calm < PROOF || mean > 17.4 || this.level <= this.top || this.level === 0) return false;
    this.level--; this.calm = 0; this.rest = 24; return true;
  }
  /** Pixels for a canvas of w x h CSS pixels. */
  size(w: number, h: number): [number, number] {
    const { sharp, most } = this.now, k = Math.min(sharp * Math.min(devicePixelRatio || 1, 2), Math.sqrt((most * 1e6) / Math.max(1, w * h))); return [Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k))];
  }
}

/** The driver was reset or the phone wanted its memory back: load once more, with the lightest picture if somebody was watching. */
export function watchLoss(canvas: HTMLCanvasElement, sorry: () => void): void {
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (document.hidden) { document.addEventListener('visibilitychange', () => { if (!document.hidden) location.reload(); }); return; }
    const before = store('letme-hurt'); store('letme-hurt', before + 1);
    if (!before && store('letme-hurt') === 1) setTimeout(() => location.reload(), 400); else sorry();
  });
}
