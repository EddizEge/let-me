/** The very first thing on the screen is drawn by index.html itself, before any of this has loaded: window patch, lamp, cord, tag. Here it is kept in step with the real camera and the finger, and handed over to the real picture. */
import { HOME, type Cam, type Frame } from '../contracts';
import { clamp, sub } from '../math';

/** Resolves when the browser has shown what is on the page now (in a hidden tab: a little later). */
export const painted = (): Promise<void> => new Promise((go) => { requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 250); });
// Setting up the model keeps the browser busy for seconds. It may only begin once that first drawing is really on the screen: src/main.ts imports this file, so it waits here.
await painted();

type Draw = (word: string, pull: number, swing: number, cam: { eye: number[]; pitch: number; fov: number; shift: number[] }, lit: number) => void;
export class First {
  /** The real picture has taken over. */
  gone = false;
  private el = document.getElementById('first'); private since = 0; private key = '';
  constructor(root: Element) { if (this.el && this.el.parentElement !== root) root.prepend(this.el); if (!this.el) this.gone = true; }
  /** lit = the lamp, 0..1. */
  draw(cam: Cam, w: number, h: number, word: string, s: { pull: number; swing: [number, number] }, lit: number): void {
    const key = [w, h, word, s.pull.toFixed(3), s.swing[0].toFixed(4), lit].join(); if (key === this.key) return; this.key = key;
    (window as { __first?: Draw }).__first?.(word, s.pull, s.swing[0], { eye: sub(cam.eye, HOME), pitch: Math.atan2(-cam.fwd[1], -cam.fwd[2]), fov: cam.fov, shift: cam.shift }, lit);
  }
  /** Called with every real picture: the drawing goes in a little more than half a second. */
  leave(f: Frame): void {
    if (this.gone && !this.el) return; this.gone = true; this.since += f.dt; const k = f.beat ? 1 : clamp(this.since / 0.7, 0, 1);
    if (k >= 1) this.drop(); else if (this.el) this.el.style.opacity = String(1 - k * k * (3 - 2 * k));
  }
  drop(): void { this.gone = true; this.el?.remove(); this.el = null; }
}
