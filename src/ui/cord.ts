/**
 * The cord of the lamp in the viewer's hand: a spring while it is held, a pendulum once it is let go. In the beginning it is
 * light and the first touch is enough; in 2076 it takes two seconds, and it says so with every step it gives. Room metres; the lamp itself is
 * drawn by the scene kitchen from state (Frame.cord).
 */
import { clamp } from '../math';

/** Seconds of holding that put the last lamp on. */
export const WEIGHT = 2;
/** It gives quickly at first and less and less later: 0.3, 0.6 and 0.85 are passed every half second, and then it clicks. */
const give = (s: number): number => 1 - (1 - clamp(s / WEIGHT, 0, 1)) ** 1.5;

export class Cord {
  readonly state: { pull: number; swing: [number, number] } = { pull: 0, swing: [0, 0] };
  /** How it is held just now. */
  hold: 'no' | 'light' | 'heavy' = 'no';
  time = 0;
  private v = 0; private readonly sv: [number, number] = [0, 0]; private pulse = 0; private side = 1; private hand = 0;
  /** 2076: nobody is to have it. 0..1 = how near a hand is; the cord draws back from it, pull goes down to -3. */
  flee = 0;
  /** No swinging (reduced motion). */
  calm = false;

  grab(heavy: boolean): void { this.hold = heavy ? 'heavy' : 'light'; this.time = 0; this.hand = 0; }
  /** The finger has moved sideways since it took the cord (metres). */
  drag(x: number): void { this.hand = 0.16 * Math.tanh(x / 0.3); }
  /** Let go. A touch that was only a tap leaves a trace: the filament glows for two pictures. */
  drop(): void {
    if (this.hold === 'no') return;
    if (this.hold === 'heavy' && this.time < 0.42) { this.pulse = 1 / 6; this.state.pull = Math.max(this.state.pull, 0.34); }
    this.hold = 'no'; this.kick(0.32 + 0.3 * this.state.pull);
  }
  /** Push it (metres a second), to one side and then to the other. */
  kick(v: number): void { this.side = -this.side; this.sv[0] += v * this.side; this.sv[1] += v * 0.35; }
  /** Nobody has touched it for a while: it stirs by itself, and light runs over it. */
  nudge(): void { this.kick(0.26); this.glint = 0; }
  /** Seconds since then. */
  glint = 9;
  /** Moving air: something passes by. */
  wind(x: number, y: number): void { this.sv[0] = clamp(this.sv[0] + x, -0.5, 0.5); this.sv[1] = clamp(this.sv[1] + y, -0.3, 0.3); }
  still(): void { this.hold = 'no'; this.v = this.state.pull = this.pulse = this.hand = 0; this.state.swing[0] = this.state.swing[1] = this.sv[0] = this.sv[1] = 0; }

  /** Returns true in the moment the full weight has been carried. */
  update(dt: number): boolean {
    const s = this.state; let full = false;
    if (this.hold !== 'no') { const before = this.time; this.time += dt; full = this.hold === 'heavy' && before < WEIGHT && this.time >= WEIGHT; }
    this.pulse = Math.max(0, this.pulse - dt); this.glint += dt;
    const goal = this.hold === 'heavy' ? Math.max(give(this.time), 0.1 * clamp(this.time / 0.06, 0, 1)) : this.hold === 'light' ? 1 : this.pulse > 0 ? 0.34 : 0;
    // back it goes in a fifth of a second, with one small hop
    const n = Math.max(1, Math.ceil(dt / 0.006)), h = dt / n, stiff = this.hold === 'light' ? 26 : 17, damp = this.hold === 'no' ? 0.55 : 1;
    const shy = this.hold === 'no' && (this.flee > 0 || s.pull < -1e-3), quick = -3 * this.flee < s.pull ? 13 : 4.2; // away at once, back when nobody is looking
    for (let i = 0; i < n; i++) {
      if (shy) { this.v += (quick * quick * (-3 * this.flee - s.pull) - 2 * quick * this.v) * h; s.pull += this.v * h; } else if (this.hold === 'heavy' || this.pulse > 0) { this.v = 0; s.pull += (goal - s.pull) * (1 - Math.exp(-h * 40)); } else { this.v += (stiff * stiff * (goal - s.pull) - 2 * damp * stiff * this.v) * h; s.pull += this.v * h; }
      for (let k = 0; k < 2; k++) {
        const w = this.hold === 'no' ? 5.2 : 14, z = this.hold === 'no' ? 0.24 : 0.9, to = k || this.hold === 'no' ? 0 : this.hand;
        this.sv[k] += (w * w * (to - s.swing[k]) - 2 * z * w * this.sv[k]) * h; s.swing[k] += this.sv[k] * h;
      }
    }
    if (s.pull < 0 && !shy) { s.pull = 0; if (this.v < 0) this.v *= -0.35; }
    s.pull = Math.min(1, s.pull);
    if (this.calm) s.swing[0] = s.swing[1] = this.sv[0] = this.sv[1] = 0;
    if (this.hold === 'no' && Math.abs(s.swing[0]) + Math.abs(s.swing[1]) < 2e-4 && Math.abs(this.sv[0]) + Math.abs(this.sv[1]) < 2e-3) s.swing[0] = s.swing[1] = this.sv[0] = this.sv[1] = 0; // perfectly still
    if (this.hold === 'no' && !this.flee && Math.abs(s.pull) < 1e-3 && Math.abs(this.v) < 0.02) s.pull = this.v = 0;
    return full;
  }
}
