/** Small helpers for things that move on the screen. All of it runs on the clock of the picture (f.t), so a film comes out the same twice. */
import { clamp } from '../math';

/** Strong ease-out: there at once, then settles. */
export const out = (k: number): number => 1 - (1 - clamp(k, 0, 1)) ** 4;
/** For things that travel from one place to another. */
export const inOut = (k: number): number => { const x = clamp(k, 0, 1); return x < 0.5 ? 8 * x ** 4 : 1 - 8 * (1 - x) ** 4; };

/** A value on its way to another one. It may be sent somewhere else at any moment and goes on from where it is. */
export class Ease {
  private a: number; private b: number; private t0 = -1e9; private d = 1;
  constructor(public v: number) { this.a = this.b = v; }
  to(b: number, seconds: number, t: number): this { if (b !== this.b) { this.a = this.at(t); this.b = b; this.t0 = t; this.d = Math.max(seconds, 1e-4); } return this; }
  at(t: number): number { return (this.v = t - this.t0 >= this.d ? this.b : this.a + (this.b - this.a) * out((t - this.t0) / this.d)); }
  set(v: number): void { this.v = this.a = this.b = v; }
}
